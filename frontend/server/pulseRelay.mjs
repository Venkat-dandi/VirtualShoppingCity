import {randomBytes} from "node:crypto";
import {makeSports, stepSports} from "../src/pulseSports.js";
import {makeRace, stepRace} from "../src/pulseRace.js";

const kinds = ["hockey", "hockey", "hoops", "hoops", "race"];
const palette = [0,1,2,3,4,5];
const offlineMs = 5000, expiryMs = 90000, stepMs = 1000 / 60;
const clean = name => typeof name === "string" && name.replace(/[\x00-\x1f]/g,"").trim().slice(0,18) || "Player";
const clamp = (v, min=-1, max=1) => Number.isFinite(v) ? Math.min(max,Math.max(min,v)) : 0;
const serial = (v, old=0) => Number.isSafeInteger(v) && v > old ? v : old;

// Never copy client game state or handle a shot/reset edge twice.
function controls(input, old) {
  const next = {
    x:clamp(input.x), z:clamp(input.z), assist:input.assist === true,
    fire:serial(input.fire, old.fire), reset:serial(input.reset, old.reset),
    aim:clamp(input.aim), power:clamp(input.power,0,1)
  };
  if (Number.isFinite(input.tx) && Number.isFinite(input.tz)) {
    next.tx = clamp(input.tx,-10,10);
    next.tz = clamp(input.tz,-10,10);
  }
  return next;
}

// Step only on demand. Extra polls (including spectators) never accelerate play.
// Only account for elapsed time up to the first disconnect, then freeze until
// everyone has returned. Release held steering when a device stops sending input.
function advance(room, time) {
  const {game, seats, kind} = room;
  if (!game || game.done) return;
  const until = Math.min(time, ...seats.map(s => s.last + offlineMs));
  const step = kind === "race" ? stepRace : stepSports;
  while (room.tick + stepMs <= until && !game.done) {
    room.tick += stepMs;
    const inputs = seats.map(s => room.tick - s.inputTime < 350 ? s.input :
      {x:0, z:0, fire:s.input.fire, reset:s.input.reset});
    step(game, inputs, 1/60);
  }
  if (until < time) room.tick = time;
}

export function createPulseRelay({now=Date.now}={}) {
  const stations = kinds.map(() => null);
  const retries = new Map();
  function release(room) {
    for (const index of room.indices) stations[index] = null;
  }
  return function request(body) {
    const time = now();
    const {action, station, requestId} = body;
    const connected = s => time - s.last <= offlineMs;
    for (const r of new Set(stations)) {
      if (!r) continue;
      if (r.seats.some(s => time - s.last > expiryMs)) release(r);
      else advance(r, time);
    }
    for (const [id, entry] of retries) {
      if (entry.time + expiryMs > time) break;
      retries.delete(id);
    }
    // A lost reply must not double-add a seat, toggle readiness twice or restart.
    // Keep a bounded history, and return a fresh snapshot on a matching retry.
    const key = action !== "poll" && typeof requestId === "string" && requestId.length <= 96 && requestId;
    const signature = key && JSON.stringify(body);
    const prior = key && retries.get(key);
    const conflict = prior && prior.signature !== signature;
    let token = prior && !conflict ? prior.token : typeof body.token === "string" ? body.token : null;
    let room = stations.find(r => r?.seats.some(s => s.token === token));
    const seat = room?.seats.find(s => s.token === token);
    function reply(error) {
      if (key && !prior) {
        if (retries.size >= 1024) retries.delete(retries.keys().next().value);
        retries.set(key, {signature, time, token:room ? token : null, error});
      }
      const snapshots = new Map();
      for (const r of new Set(stations)) {
        if (!r) continue;
        const {station, kind, mode, seats, game, round} = r;
        snapshots.set(r, {
          station, kind, mode, open:r.open, round, names:seats.map(s=>s.name), colors:seats.map(s=>s.color),
          game:structuredClone(game), paused:!!game && !game.done && !seats.every(connected)
        });
      }
      const index = room?.seats.findIndex(s=>s.token === token);
      return {
        error, token:room ? token : null,
        room:room ? {...snapshots.get(room), seat:index, seq:room.seats[index].seq, code:room.code,
          ready:room.seats.map(s=>s.ready), connected:room.seats.map(connected)} : null,
        stations:stations.map(r => snapshots.get(r) || null)
      };
    }
    if (conflict) return reply("Use a new request ID.");
    if (token && !room) return reply("Room closed. Check in again.");
    if (seat) seat.last = time;
    if (prior) return reply(prior.error);
    if (action === "poll") {
      if (room?.game && !room.game.done && room.round === body.round && body.input &&
          Number.isSafeInteger(body.seq) && body.seq > seat.seq) {
        seat.seq = body.seq;
        seat.inputTime = time;
        seat.input = controls(body.input, seat.input);
      }
      return reply();
    }
    if (["join","create","reserve"].includes(action)) {
      if (room) return reply("Leave your current game first.");
      if (action === "join") {
        const code = typeof body.code === "string" && body.code.trim().toUpperCase();
        const target = stations.find(r=>r?.mode === "friends" && r.code === code);
        if (!target || target.game || target.seats.length >= (target.kind === "race" ? 6 : 2))
          return reply("Check your code. Room unavailable or already playing.");
        room = target;
      } else {
        if (!Number.isInteger(station) || !kinds[station]) return reply("Choose a station.");
        const kind = kinds[station];
        const friends = action === "create";
        if (!friends && !["practice","cpu","solo"].includes(body.mode)) return reply("Choose a game mode.");
        const indices = friends && kind === "hoops" ? [2,3] : [station];
        if (indices.some(i=>stations[i])) return reply("Equipment in use. Try another station.");
        let code = null;
        if (friends) {
          do code = randomBytes(4).toString("hex").toUpperCase();
          while (stations.some(r=>r?.code === code));
        }
        room = {open:kind==="race" && body.open===true,station:indices[0], indices, kind, mode:friends ? "friends" : body.mode,
          code, seats:[], game:null, round:0};
        for (const i of indices) stations[i] = room;
      }
      token = randomBytes(24).toString("hex");
      const free = palette.filter(c=>!room.seats.some(s=>s.color===c));
      room.seats.push({token, name:clean(body.name), color:free.includes(body.color) ? body.color : free[0],
        last:time, ready:!room.seats.length, seq:0});
      return reply();
    }
    if (!room) return reply("Check in first.");
    const host = seat === room.seats[0];
    if (action === "leave") {
      if (host || room.game) release(room);
      else room.seats.splice(room.seats.indexOf(seat),1);
      room = null;
      return reply();
    }
    if (room.mode !== "friends") return reply("Not a friends match.");
    if (!room.game && action === "ready") {
      seat.ready = !seat.ready;
      return reply();
    }
    if (!room.game && action === "color" && room.kind === "race") {
      if (!palette.includes(body.color) || room.seats.some(s=>s !== seat && s.color === body.color))
        return reply("Pick a free car.");
      seat.color = body.color;
      return reply();
    }
    if ((action === "start" && !room.game) || (action === "rematch" && room.game?.done)) {
      if (!host) return reply("Only the host can start.");
      if (room.seats.length < 2 || !room.seats.every(s=>s.ready && connected(s))) return reply("Waiting for friends.");
      room.game = room.kind === "race" ? makeRace(room.mode, room.seats.map(s=>s.color),room.open) : makeSports(room.kind, room.mode);
      room.round++;
      room.tick = time;
      for (const s of room.seats) {
        s.input = controls({}, {});
        s.inputTime = time;
        s.seq = 0;
      }
      return reply();
    }
    return reply("Action unavailable.");
  };
}
