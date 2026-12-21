import {createChallenges} from "./challengeRelay.mjs";
import {createTagRelay} from "./tagRelay.mjs";
import {createBowlRelay} from "./bowlRelay.mjs";
import {createPulseRelay} from "./pulseRelay.mjs";
import {createCinemaSession} from "../src/cinemaSession.js";
import { randomBytes, randomUUID } from "node:crypto";
import { createCourtRelay } from "./courtRelay.mjs";
import { createDeliveryRelay } from "./deliveryRelay.mjs";
import { createVehicleRelay } from "./vehicleRelay.mjs";
import {newHunt,submitFind} from "../src/shoppingHunt.js";
import {createRoofRace} from "./roofRace.mjs";
import {dapDistance,dapDurationMs,dapPlayers} from "../src/dap.js";
import { networkInterfaces } from "node:os";
import { knockdownMs, punchCooldownMs, punchDistance, recoveryGraceMs } from "../src/knockdown.js";

const prefix = "/api/multiplayer/";
const MAX_PLAYERS = 24;
const MAX_BODY = 4096;
const limits = new Map([
  ["cinema-host",{count:5,window:60000}],
  ["cinema",{count:24,window:5000}],
  ["dap",{count:6,window:5000}],
  ["tag",{count:40,window:1000}],
  ["vehicle",{count:32,window:1000}],
  ["hunt",{count:14,window:5000}],
  ["delivery", {count:12, window:5000}],
  ["court",{count:12,window:5000}],
  ["pose", {count:20, window:1000}],
  ["chat", {count:5, window:5000}],
  ["voice", {count:12, window:5000}],
  ["signal", {count:8*MAX_PLAYERS, window:5000}]
]);

function voiceSignal({description, candidates, restart}) {
  if ([description, candidates, restart].filter(value => value !== undefined).length !== 1) return null;
  if (restart === true) return {restart:true};
  if (["offer","answer"].includes(description?.type) && typeof description.sdp === "string" && description.sdp.trim())
    return {description:{type:description.type, sdp:description.sdp}};
  if (!Array.isArray(candidates) || !candidates.length || candidates.length > 12) return null;
  const batch = [];
  for (const item of candidates) {
    if (!item || typeof item.candidate !== "string" || item.candidate.length > 2048) return null;
    const {candidate, sdpMid, sdpMLineIndex, usernameFragment} = item;
    if (sdpMid != null && (typeof sdpMid !== "string" || sdpMid.length > 256)) return null;
    if (sdpMLineIndex != null && (!Number.isInteger(sdpMLineIndex) || sdpMLineIndex < 0 || sdpMLineIndex > 65535)) return null;
    if (usernameFragment != null && (typeof usernameFragment !== "string" || usernameFragment.length > 256)) return null;
    if (candidate && sdpMid == null && sdpMLineIndex == null) return null;
    batch.push({candidate, sdpMid, sdpMLineIndex, usernameFragment});
  }
  return {candidates:batch};
}

function cleanText(value, max) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && !/[\u0000-\u001f\u007f-\u009f]/u.test(text) && [...text].length <= max ? text : null;
}

function readPose(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { x, y, z, yaw, speed, action = null, actionSeq = 0, outfit = null } = body;
  if (![x, y, z, yaw, speed].every(Number.isFinite) ||
      [x, y, z].some(n => Math.abs(n) > 1000) || speed < 0 || speed > 30 ||
      ![null, "jump", "wave", "dance", "punch", "sit"].includes(action) ||
      !Number.isSafeInteger(actionSeq) || actionSeq < 0) return null;
  if (outfit !== null && (!["S","M","L"].includes(outfit?.size) ||
      !["Clay","Indigo","Moss"].includes(outfit?.color))) return null;
  if (body.appearance !== undefined && !["boy", "girl"].includes(body.appearance)) return null;
  return { x, y, z, yaw: yaw % (2 * Math.PI), speed, action, actionSeq,
    ...(body.appearance !== undefined && {appearance: body.appearance}),
    outfit: outfit && {size: outfit.size, color: outfit.color} };
}

function sameOrigin(req) {
  if (req.headers["sec-fetch-site"] === "cross-site") return false;
  if (!req.headers.origin) return true;
  try {
    const origin = new URL(req.headers.origin);
    return ["http:", "https:"].includes(origin.protocol) && origin.host === (req.headers[":authority"] ?? req.headers.host);
  } catch { return false; }
}

function readJson(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    req.on("error", reject);
    req.on("data", chunk => {
      if (bytes > maxBytes) return;
      bytes += chunk.length;
      if (bytes <= maxBytes) chunks.push(chunk);
      else reject(Object.assign(new Error("Request too large."), {status: 413}));
    });
    req.on("end", () => {
      if (bytes > maxBytes) return;
      try {
        const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
        resolve(data);
      } catch { reject(new Error("Expected a JSON object.")); }
    });
  });
}

function failure(res, status, error) {
  res.writeHead(status, {"Content-Type":"application/json", "Cache-Control":"no-store"});
  res.end(JSON.stringify({error}));
}

function inviteUrl(req) {
  // Suggest a private LAN address only for a local browser on a shared listener.
  const base = new URL("http://" + (req.headers[":authority"] ?? req.headers.host));
  if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)) return null;
  const bind = req.socket.server?.address()?.address;
  if (bind !== "0.0.0.0" && bind !== "::") return null;
  const candidates = Object.entries(networkInterfaces())
    .filter(([name]) => !/virtual|vethernet|wsl|vpn|docker|podman|vmware|loopback|tailscale/i.test(name))
    .flatMap(([, entries]) => entries ?? [])
    .filter(ip => !ip.internal && ip.family === "IPv4" &&
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.address));
  if (candidates.length !== 1) return null;
  base.hostname = candidates[0].address;
  base.protocol = req.socket.encrypted ? "https:" : "http:";
  return base.href;
}

export function createCityRelay({cinemaHostCode=process.env.CITY_CINEMA_HOST_CODE || randomBytes(12).toString("hex")}={}) {
  const clients = new Map();
  const deliveries = createDeliveryRelay(broadcast,id=>[...clients.values()].find(client=>client.id===id));
  const garage=createVehicleRelay(broadcast,id=>[...clients.values()].find(client=>client.id===id),()=>clients.values());
  let cinema=createCinemaSession();
  const messages = [];
  let hunt=newHunt(randomUUID());
  const roofRace=createRoofRace(broadcast);
  function leaveHunt(id){
    if(!hunt.members.includes(id))return;
    hunt.members=hunt.members.filter(member=>member!==id);
    if(!hunt.members.length)hunt=newHunt(randomUUID());
    broadcast("hunt",hunt);
  }
  const court = createCourtRelay(broadcast);
  const bowling = createBowlRelay();
  const pulse = createPulseRelay();
  const challenges = createChallenges();
  let heartbeat;
  const publicPlayer = ({id, name, pose, downUntil, voice}) => ({
    id, name, pose, voice, downMs: Math.max(0, downUntil - Date.now())
  });
  const send = (client, event, payload) => {
    if (client.stream.writableLength > 64 * 1024) { client.stream.destroy(); return; }
    client.stream.write("event: " + event + "\ndata: " + JSON.stringify(payload) + "\n\n");
  };
  const tag=createTagRelay(send);
  function broadcast(event, data, except) {
    for (const client of clients.values()) if (client !== except) send(client, event, data);
  }
  function join(req, res, url) {
    const name = cleanText(url.searchParams.get("name"), 24);
    if (!name) return failure(res, 400, "Choose a name of 1–24 characters.");
    if (clients.size >= MAX_PLAYERS) return failure(res, 503, "The street is full.");
    const token = randomBytes(24).toString("hex");
    const client = {id:randomUUID(), name, pose:null, stream:res, voice:false, times:{court:[],chat:[], pose:[], voice:[], signal:[]},
      downUntil:0, lastPunchAt:0, lastPunchSeq:-1};
    const invite = inviteUrl(req);
    client.times.delivery=[];
    res.writeHead(200, {"Content-Type":"text/event-stream", "Cache-Control":"no-store, no-transform",
      "X-Accel-Buffering":"no", "X-Content-Type-Options":"nosniff"});
    clients.set(token, client);
    res.on("close", () => {
      clients.delete(token);
      if(cinema.release(client.id))broadcast("cinema",cinema.snapshot());
      if(!clients.size)cinema=createCinemaSession();
      garage.release(client.id);
      if(!clients.size)garage.reset();
      leaveHunt(client.id);
      roofRace.remove(client);
      deliveries.leave(client.id);
      if(!clients.size)deliveries.reset();
      tag.disconnect(client.id);
      court.disconnect(client.id);
      broadcast("leave", {id: client.id});
      if (!clients.size) { clearInterval(heartbeat); heartbeat = null; messages.length = 0; }
    });
    send(client, "welcome", {id:client.id, token, inviteUrl:invite, hunt, roofStandings:roofRace.standings(),court:court.snapshot(),delivery:deliveries.snapshot(),
      cinema:cinema.snapshot(),vehicles:garage.snapshot(),players:[...clients.values()].map(publicPlayer), messages});
    broadcast("join", publicPlayer(client), client);
    if (!heartbeat) {
      heartbeat = setInterval(() => {
        for (const {stream} of clients.values()) stream.write(": heartbeat\n\n");
      }, 15000);
      heartbeat.unref();
    }
  }
  async function middleware(req, res, next, allowedOrigin = null) {
    const path = req.url?.split("?", 1)[0] ?? "";
    const activity = path === "/api/challenges" ? challenges : path === "/api/bowling" ? bowling : path === "/api/pulse" ? pulse : null;
    if (!path.startsWith(prefix) && !activity) return next();
    try {
      if (!(allowedOrigin && req.headers.origin === allowedOrigin) && !sameOrigin(req)) return failure(res, 403, "Use the same origin as the city.");
      if (activity) {
        if (req.method !== "POST") return failure(res, 405, "Use POST.");
        if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json")
          return failure(res, 415, "Use application/json.");
        const result = await activity(await readJson(req, MAX_BODY));
        return res.writeHead(200, {"Content-Type":"application/json","Cache-Control":"no-store"}).end(JSON.stringify(result));
      }
      if (path === prefix + "events" && req.method === "GET") {
        return join(req, res, new URL(req.url, "http://localhost"));
      }
      const action = path.slice(prefix.length);
      const limit = limits.get(action);
      if (!limit) return failure(res, 404, "Unknown endpoint.");
      if (req.method !== "POST") return failure(res, 405, "Use POST.");
      const token = /^Bearer ([0-9a-f]{48})$/.exec(req.headers.authorization ?? "")?.[1];
      const client = clients.get(token);
      if (!client) return failure(res, 401, "Rejoin the street.");
      if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json")
        return failure(res, 415, "Use application/json.");
      const times = client.times[action] ??= [];
      const now = Date.now();
      while (times.length && times[0] <= now - limit.window) times.shift();
      if (times.length >= limit.count) return failure(res, 429, "Please slow down.");
      times.push(now);
      const maxBody = action === "signal" ? 32 * 1024 : MAX_BODY;
      const body = await readJson(req, maxBody);
      if (!clients.has(token)) return failure(res, 401, "Rejoin the street.");
      if(action==="cinema-host"){
        if(body.code!==cinemaHostCode)return failure(res,403,"The host code does not match this server.");
        client.cinemaHost=true;
      }else if(action==="cinema"){
        if(!["sit","stand"].includes(body.type) && !client.cinemaHost)return failure(res,403,"Only the cinema host can change the screening.");
        const error=cinema.action(client.id,body);
        if(error)return failure(res,409,error);
        broadcast("cinema",cinema.snapshot());
      }else if(action==="tag"){
        const error=tag.act(client,body);
        if(error)return failure(res,409,error);
      }else if(action==="vehicle"){
        let boardingPose = client.pose;
        if (body.type === "board" && body.pose !== undefined) {
          boardingPose = readPose(body.pose);
          if (!boardingPose) return failure(res,400,"Invalid boarding pose.");
        }
        const result=garage.action(client,body,boardingPose);
        if(result)return res.writeHead(200,{"Content-Type":"application/json","Cache-Control":"no-store"}).end(JSON.stringify(result));
      } else if (action === "dap") {
        if(typeof body.targetId!=="string" || body.targetId===client.id)return failure(res,400,"Choose another player.");
        const target=[...clients.values()].find(other=>other.id===body.targetId);
        if(!target)return failure(res,404,"That player has left the street.");
        const started=Date.now();
        if([client,target].some(person=>garage.ride(person.id) || person.downUntil>started || person.dapUntil>started)
          || !Number.isFinite(dapDistance(client.pose,target.pose))){
          return failure(res,409,"Stand close together on foot and try again.");
        }
        client.dapUntil=target.dapUntil=started+dapDurationMs+450;
        broadcast("dap",{id:randomUUID(),playerId:client.id,targetId:target.id,
          durationMs:dapDurationMs,players:dapPlayers(client,target)});
      } else if (action === "hunt") {
        if(body.type==="join"){
          if(!hunt.members.includes(client.id))hunt.members.push(client.id);
        } else if(body.type==="leave"){
          leaveHunt(client.id);
        } else if(body.type==="check" && hunt.members.includes(client.id)){
          const error=submitFind(hunt,client,client.pose,body);
          if(error)return failure(res,409,error);
        } else return failure(res,400,"Join the hunt before submitting a find.");
        if(body.type!=="leave")broadcast("hunt",hunt);
      } else if (action === "voice") {
        if (typeof body.enabled !== "boolean") return failure(res, 400, "Expected a voice preference.");
        if (client.voice !== body.enabled) {
          client.voice = body.enabled;
          broadcast("voice", {id:client.id, enabled:client.voice});
          if (client.voice) {
            const ids = [...clients.values()].filter(other => other !== client && other.voice).map(other => other.id);
            send(client, "voice-roster", {ids});
          }
        }
      } else if (action === "signal") {
        const {to} = body;
        if (!client.voice) return failure(res, 403, "Join voice first.");
        const signal = voiceSignal(body);
        if (typeof to !== "string" || to === client.id || !signal) return failure(res, 400, "Invalid voice signal.");
        const target = [...clients.values()].find(other => other.id === to && other.voice);
        if (!target) return failure(res, 404, "That player has left voice.");
        send(target, "signal", {from:client.id, ...signal});
      } else if (action === "delivery") {
        deliveries.action(client,body);
      } else if (action === "court") {
        court.act(client,body);
      } else if (action === "chat") {
        const text = cleanText(body.text, 280);
        if (!text) return failure(res, 400, "Write a message of 1–280 characters.");
        const message = {id:randomUUID(), playerId:client.id, name:client.name, text, at:Date.now()};
        messages.push(message);
        if (messages.length > 50) messages.shift();
        broadcast("chat", message);
      } else {
        const submitted = readPose(body);
        if (!submitted) return failure(res, 400, "Invalid avatar pose.");
        const pose=garage.seatedPose(client.id,submitted);
        client.pose = pose;
        court.updatePosition(client);
        roofRace.pose(client,pose);
        broadcast("pose", {id:client.id, pose}, client);
        if (pose.action === "punch" && pose.actionSeq > client.lastPunchSeq) {
          client.lastPunchSeq = pose.actionSeq;
          const at = Date.now();
          if (at >= client.downUntil && at >= client.lastPunchAt + punchCooldownMs) {
            client.lastPunchAt = at;
            let nearest, distance = Infinity;
            for (const other of clients.values()) {
              if (other === client || !other.pose || garage.ride(other.id) || at < other.downUntil + recoveryGraceMs) continue;
              const gap = punchDistance(pose, other.pose);
              if (gap < distance) { nearest = other; distance = gap; }
            }
            if (nearest) {
              nearest.downUntil = at + knockdownMs;
              broadcast("knockdown", {id:nearest.id, durationMs:knockdownMs});
            }
          }
        }
      }
      res.writeHead(204, {"Cache-Control":"no-store"}).end();
    } catch (err) {
      if (!res.headersSent && !res.destroyed) failure(res, err.status ?? 400, err.message);
    }
  }
  function close() {
    garage.reset();
    tag.close();
    court.close();
    clearInterval(heartbeat);
    heartbeat = null;
    for (const client of clients.values()) client.stream.destroy();
    clients.clear();
    messages.length = 0;
  }
  return {middleware, close, printCinemaHostCode(){if(!process.env.CITY_CINEMA_HOST_CODE)console.log("Cinema host code (private): "+cinemaHostCode);}};
}
