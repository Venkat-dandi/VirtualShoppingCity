// Follow the visual traffic simulation, including vehicles slowing to give way.
// Two persistent voices keep the node count independent of the size of the city.
const radius = 24;
const idlePitch = {bus:54, car:83, bike:126};

function passingVehicle(ctx, output, noise, offset) {
  const motor = ctx.createOscillator(), tires = ctx.createBufferSource();
  const tread = ctx.createBiquadFilter(), rolling = ctx.createGain();
  const level = ctx.createGain(), stereo = ctx.createStereoPanner();
  level.gain.value = 0;
  motor.type = "triangle";
  tread.type = "bandpass";
  tread.Q.value = .68;
  tires.buffer = noise;
  tires.loop = true;
  tires.connect(tread).connect(rolling).connect(level);
  motor.connect(level).connect(stereo).connect(output);
  motor.start();
  tires.start(ctx.currentTime, offset);

  return {
    vehicle:null,
    update(listener, now) {
      const v = this.vehicle;
      if (!v) {
        level.gain.setTargetAtTime(0, now, .08);
        return;
      }
      const dx = v.x-listener.x, dz = v.z-listener.z;
      const distance = Math.hypot(dx,dz);
      const pan = (dx*Math.cos(listener.yaw)-dz*Math.sin(listener.yaw))/Math.max(distance,3);
      const pace = v.pace * (1-.4*v.turn);
      // Small pitch fall as the motor moves past, independent of camera rotation.
      const approach = -(v.dx*dx+v.dz*dz)/Math.max(distance,2);
      const pitch = idlePitch[v.kind]*(1+.54*pace)*(1+.055*pace*approach);
      const near = Math.max(0,1-distance/radius);
      const gain = near*near*(.003+.013*pace)*(v.kind==="bus" ? 1.22 : 1);
      level.gain.setTargetAtTime(gain, now, .105);
      stereo.pan.setTargetAtTime(pan, now, .085);
      motor.frequency.setTargetAtTime(pitch, now, .09);
      tread.frequency.setTargetAtTime(350+near*720+pace*320, now, .1);
      rolling.gain.setTargetAtTime(2.1*pace, now, .09);
      return pan;
    },
    dispose() {
      motor.stop();
      tires.stop();
      stereo.disconnect();
    }
  };
}

// A short two-tone horn or a pair of softly decaying bell partials.
function signal(ctx, output, kind, pan, volume) {
  const now = ctx.currentTime, bell = kind==="bike";
  const stereo = ctx.createStereoPanner();
  stereo.pan.value = pan;
  stereo.connect(output);
  const notes = bell ? [1280,2170] : kind==="bus" ? [294,370] : [392,493];
  let playing = notes.length;
  notes.forEach((frequency,i)=>{
    const tone = ctx.createOscillator(), envelope = ctx.createGain();
    const end = now+(bell ? .44 : .21);
    tone.type = bell ? "sine" : "triangle";
    tone.frequency.value = frequency;
    const peak = volume*(i ? .54 : 1);
    envelope.gain.setValueAtTime(0,now);
    envelope.gain.linearRampToValueAtTime(peak,now+.015);
    if (!bell) envelope.gain.setValueAtTime(peak,now+.105);
    envelope.gain.exponentialRampToValueAtTime(.00001,end);
    tone.connect(envelope).connect(stereo);
    tone.onended = ()=>{
      tone.disconnect();
      envelope.disconnect();
      if (!--playing) stereo.disconnect();
    };
    tone.start(now);
    tone.stop(end);
  });
}

export function createTrafficSound(ctx, output, buffer) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(output);
  const voices = [0,.47].map(offset=>passingVehicle(ctx,bus,buffer,offset));
  let nextSignal = ctx.currentTime+7+Math.random()*9;
  return {
    update(listener) {
      const {road,night,x,z,transit} = listener;
      const now = ctx.currentTime;
      bus.gain.setTargetAtTime(road*(1-night*.38),now,.12);
      let first=null, second=null, closest=radius**2, runnerUp=closest;
      if (road && transit) for (const v of transit) {
        const d = (v.x-x)**2+(v.z-z)**2;
        if (d<closest) {
          second=first; runnerUp=closest;
          first=v; closest=d;
        } else if (d<runnerUp) {
          second=v; runnerUp=d;
        }
      }
      // Keep the same sound attached when two vehicles trade distance rank.
      if ((first && voices[1].vehicle===first) || (second && voices[0].vehicle===second)) voices.reverse();
      voices[0].vehicle=first;
      voices[1].vehicle=second;
      const pan = voices[0].update(listener,now);
      voices[1].update(listener,now);
      if (first && now>=nextSignal && closest<14**2 && closest>3**2) {
        signal(ctx,bus,first.kind,pan,.014*(1-Math.sqrt(closest)/radius));
        nextSignal = now+23+Math.random()*22+night*20;
      }
    },
    dispose() {
      bus.disconnect();
      for (const voice of voices) voice.dispose();
    }
  };
}
