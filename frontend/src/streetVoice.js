function iceServers() {
  const raw = import.meta.env?.VITE_VOICE_ICE_SERVERS;
  if (!raw) return [{urls:'stun:stun.cloudflare.com:3478'}];
  try {
    const servers = JSON.parse(raw);
    if (Array.isArray(servers) && servers.every(server => server && server.urls)) return servers;
  } catch { /* Report the configuration problem in the voice panel. */ }
  throw new Error("The host's voice ICE server configuration is invalid.");
}

function micError(error) {
  if (error.name === "NotAllowedError") return "Microphone access was denied. Allow it in your browser's site settings and try again.";
  if (error.name === "NotFoundError") return "No microphone was found. Connect one and try again.";
  if (error.name === "NotReadableError") return "Your microphone is unavailable. Check the selected device and try again.";
  return error.message || "Voice could not start.";
}

export function createStreetVoice(post, onState) {
  let stream = null, servers = [], pending = false, muted = false, error = "";
  let generation = 0, disposed = false, advertised = false;
  let updates = Promise.resolve();
  const peers = new Map();
  function emit() {
    if (disposed) return;
    const entries = [...peers.values()];
    onState({active:Boolean(stream), pending, muted, error,
      connecting:entries.some(p => p.pc.connectionState !== "connected"),
      count:entries.filter(p => p.pc.connectionState === "connected").length,
      playbackBlocked:entries.some(p => p.blocked)});
  }
  async function send(path, body) {
    const result = await post(path, body);
    if (!result.ok) throw new Error("The street could not deliver the voice update.");
  }
  function advertise(enabled) {
    // Preserve leave/rejoin order, even if the first request is still in flight.
    const next = updates.then(() => {
      if (!disposed) return send("voice", {enabled});
    });
    updates = next.catch(()=>{});
    return next;
  }
  function remove(id) {
    const peer = peers.get(id);
    if (!peer) return;
    peers.delete(id);
    clearTimeout(peer.connectionTimer);
    clearTimeout(peer.batchTimer);
    peer.abort.abort();
    peer.pc.onicecandidate = peer.pc.oniceconnectionstatechange = null;
    peer.pc.onconnectionstatechange = peer.pc.ontrack = null;
    peer.pc.close();
    peer.audio.pause();
    peer.audio.srcObject = null;
    emit();
  }
  function release() {
    generation++;
    const old = stream;
    stream = null;
    pending = muted = false;
    for (const track of old?.getTracks() ?? []) {
      track.onended = null;
      track.stop();
    }
    for (const id of peers.keys()) remove(id);
  }
  function stop(reason = "") {
    if (disposed) return;
    error = typeof reason === "string" ? reason : "";
    release();
    if (advertised) {
      advertised = false;
      const token = generation;
      advertise(false).catch(() => {
        if (generation === token && !disposed) {
          error = "Mic stopped. Leave and rejoin the street if voice status stays out of sync.";
          emit();
        }
      });
    }
    emit();
  }
  async function start(initiallyMuted=false) {
    if (disposed || pending || stream) return;
    const token = ++generation;
    pending = true;
    error = "";
    emit();
    try {
      if (!globalThis.isSecureContext) throw new Error("Voice needs HTTPS or localhost. Open the city's HTTPS link to use your mic.");
      if (!navigator.mediaDevices?.getUserMedia || !globalThis.RTCPeerConnection) {
        throw new Error("This browser does not support street voice chat.");
      }
      servers = iceServers();
      const device = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true, noiseSuppression:true}, video:false});
      if (generation !== token) { device.getTracks().forEach(track => track.stop()); return; }
      stream = device;
      muted=initiallyMuted;
      for (const track of device.getAudioTracks()) {
        track.enabled=!muted;
        track.onended = () => stop("Microphone disconnected. Choose a microphone and join voice again.");
      }
      advertised = true;
      await advertise(true);
      if (generation !== token) return;
      pending = false;
      emit();
    } catch (cause) {
      if (generation === token) stop(micError(cause));
    }
  }
  async function play(peer) {
    try { await peer.audio.play(); peer.blocked = false; }
    catch (cause) {
      if (cause.name === "AbortError") return;
      peer.blocked = true;
    }
    if (!peer.abort.signal.aborted) emit();
  }
  function enqueue(peer, action) {
    peer.work = peer.work.then(async () => {
      if (!peer.abort.signal.aborted) await action();
    }).catch(() => {
      if (!peer.abort.signal.aborted) scheduleRecovery(peer, 1000);
    });
  }

  function scheduleRecovery(peer, delay) {
    clearTimeout(peer.connectionTimer);
    peer.connectionTimer = setTimeout(() => {
      if (peer.abort.signal.aborted) return;
      if (peer.attempts >= 2) {
        error = "The direct voice connection failed after two retries. Both players can leave and rejoin voice to try again.";
        remove(peer.id);
        return;
      }
      peer.attempts++;
      scheduleRecovery(peer, 20000);
      enqueue(peer, async () => {
        if (peer.initiator) await describe(peer, true);
        else await send("signal", {to:peer.id, restart:true});
      });
      emit();
    }, delay);
  }

  function flushCandidates(peer) {
    if (!peer.ready || !peer.outgoing.length || peer.abort.signal.aborted) return;
    enqueue(peer, async () => {
      while (peer.ready && peer.outgoing.length && !peer.abort.signal.aborted) {
        const batch = peer.outgoing.slice(0, 12);
        await send("signal", {to:peer.id, candidates:batch});
        peer.outgoing.splice(0, batch.length);
      }
    });
  }

  async function describe(peer, offer) {
    const pc = peer.pc;
    peer.ready = false;
    peer.outgoing.length = 0;
    const description = offer ? await pc.createOffer({iceRestart:peer.attempts > 0 || Boolean(pc.remoteDescription)}) : await pc.createAnswer();
    await pc.setLocalDescription(description);
    if (peer.abort.signal.aborted) return;
    await send("signal", {to:peer.id, description:pc.localDescription.toJSON()});
    peer.ready = true;
    flushCandidates(peer);
  }

  function createPeer(id, initiator) {
    const audio = new Audio();
    audio.autoplay = true;
    const pc = new RTCPeerConnection({iceServers:servers});
    const peer = {id, initiator, pc, audio, abort:new AbortController(), blocked:false,
      attempts:0, work:Promise.resolve(), outgoing:[], ready:false};
    peers.set(id, peer);
    pc.ontrack = ({track,streams}) => {
      if (track.kind !== "audio") return;
      audio.srcObject = streams[0] ?? new MediaStream([track]);
      void play(peer);
    };
    pc.onicecandidate = ({candidate}) => {
      if (!candidate?.candidate) return;
      peer.outgoing.push(candidate.toJSON());
      clearTimeout(peer.batchTimer);
      peer.batchTimer = setTimeout(() => flushCandidates(peer), 40);
    };
    function checkConnection() {
      if (pc.iceConnectionState === "failed" || pc.connectionState === "failed") scheduleRecovery(peer, 1000);
      else if (pc.connectionState === "disconnected" || pc.iceConnectionState === "disconnected") scheduleRecovery(peer, 4000);
      else if (pc.connectionState === "connected" && ["connected","completed"].includes(pc.iceConnectionState)) {
        clearTimeout(peer.connectionTimer);
        peer.attempts = 0;
      }
      emit();
    }
    pc.onconnectionstatechange = pc.oniceconnectionstatechange = checkConnection;
    scheduleRecovery(peer, 20000);
    for (const track of stream.getAudioTracks()) pc.addTrack(track, stream);
    emit();
    return peer;
  }

  function signal({from, description, candidates, restart}) {
    if (!stream || disposed) return;
    const peer = peers.get(from) ?? (description?.type === "offer" && createPeer(from, false));
    if (!peer) return;
    enqueue(peer, async () => {
      const pc = peer.pc;
      if (description?.type === "offer" && !peer.initiator) {
        await pc.setRemoteDescription(description);
        await describe(peer, false);
      } else if (description?.type === "answer" && pc.signalingState === "have-local-offer") {
        await pc.setRemoteDescription(description);
      } else if (restart && peer.initiator) {
        await describe(peer, true);
      } else if (candidates && pc.remoteDescription) {
        for (const candidate of candidates) {
          // A delayed batch from the previous ICE generation can arrive after a restart.
          if (candidate.usernameFragment && !pc.remoteDescription.sdp.split(/\r?\n/).includes("a=ice-ufrag:" + candidate.usernameFragment)) continue;
          await pc.addIceCandidate(candidate);
        }
      }
    });
  }

  return {
    start, stop, remove, signal,
    mute() {
      if (!stream) return;
      muted = !muted;
      for (const track of stream.getAudioTracks()) track.enabled = !muted;
      emit();
    },
    roster(ids) {
      if (!stream || disposed) return;
      for (const id of ids) {
        if (peers.has(id)) continue;
        const peer = createPeer(id, true);
        enqueue(peer, () => describe(peer, true));
      }
    },
    resumeAudio() {
      for (const peer of peers.values()) if (peer.blocked) void play(peer);
    },
    dispose() { disposed = true; release(); }
  };
}
