import { createServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { createReadStream } from "node:fs";
import { access, readFile, realpath, stat } from "node:fs/promises";
import { basename, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { createGzip } from "node:zlib";
import { networkInterfaces } from "node:os";
import { createCityRelay } from "./multiplayer.mjs";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
await access(resolve(dist, "index.html")).catch(() => {
  throw new Error("Build the frontend with npm run build before starting the multiplayer server.");
});
const root = await realpath(dist);
const mime = {
  ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8", ".json":"application/json", ".wasm":"application/wasm",
  ".glb":"model/gltf-binary", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".png":"image/png",
  ".svg":"image/svg+xml", ".webp":"image/webp", ".ico":"image/x-icon", ".woff2":"font/woff2",
  ".mp4":"video/mp4", ".webm":"video/webm", ".mp3":"audio/mpeg", ".ogg":"audio/ogg"
};

function insideDist(file) {
  const local = relative(root, file);
  return !isAbsolute(local) && local !== ".." && !local.startsWith(".." + sep);
}

function acceptsGzip(header = "") {
  let wildcard = false;
  for (const item of header.toLowerCase().split(",")) {
    const [name, quality] = item.trim().split(/\s*;\s*q\s*=\s*/);
    const allowed = quality === undefined || Number(quality) > 0;
    if (name === "gzip") return allowed;
    if (name === "*") wildcard = allowed;
  }
  return wildcard;
}

async function serveFile(req, res) {
  if (!["GET", "HEAD"].includes(req.method)) return res.writeHead(405, {Allow:"GET, HEAD"}).end();
  try {
    const url = new URL(req.url, "http://localhost");
    const path = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const segments = path.slice(1).split("/");
    if (segments.some(segment => !/^[\w-][\w. -]*$/.test(segment))) {
      return res.writeHead(404).end();
    }
    const file = await realpath(resolve(root, ...segments));
    if (!insideDist(file)) return res.writeHead(404).end();
    const info = await stat(file);
    if (!info.isFile()) return res.writeHead(404).end();
    const ext = extname(file).toLowerCase();
    const gzip = acceptsGzip(req.headers["accept-encoding"]);
    const streamGzip = gzip && info.size > 1024 && [".js", ".css", ".svg", ".json", ".html", ".wasm"].includes(ext);
    let bodyFile = file, bodySize = info.size;
    if (gzip && ext === ".glb") {
      // Older builds and expanded models are served normally when no sidecar exists.
      const sidecar = await realpath(file + ".gz").catch(error => {
        if (error.code !== "ENOENT") throw error;
        return null;
      });
      if (sidecar) {
        if (!insideDist(sidecar)) return res.writeHead(404).end();
        const compressed = await stat(sidecar);
        if (!compressed.isFile()) return res.writeHead(404).end();
        bodyFile = sidecar;
        bodySize = compressed.size;
      }
    }
    res.setHeader("Content-Type", mime[ext] ?? "application/octet-stream");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", /^\/assets\//.test(path) && /-[\w-]{8}\./.test(basename(file))
      ? "public, max-age=31536000, immutable" : "no-cache");
    res.setHeader("Vary", "Accept-Encoding");
    // Media elements seek with single byte ranges, including the initial probe.
    if(ext===".mp4" || ext===".webm"){
      res.setHeader("Accept-Ranges","bytes");
      const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||"");
      if(range && (range[1]||range[2])){
        const start=range[1]?Number(range[1]):Math.max(0,bodySize-Number(range[2]));
        const end=range[1]&&range[2]?Math.min(bodySize-1,Number(range[2])):bodySize-1;
        if(start>end)return res.writeHead(416,{"Content-Range":"bytes */"+bodySize}).end();
        res.writeHead(206,{"Content-Range":"bytes "+start+"-"+end+"/"+bodySize,"Content-Length":end-start+1});
        if(req.method==="HEAD")return res.end();
        return await pipeline(createReadStream(bodyFile,{start,end}),res);
      }
    }
    if (streamGzip || bodyFile !== file) res.setHeader("Content-Encoding", "gzip");
    if (!streamGzip) res.setHeader("Content-Length", bodySize);
    if (req.method === "HEAD") return res.end();
    const stream = createReadStream(bodyFile);
    if (streamGzip) await pipeline(stream, createGzip(), res);
    else await pipeline(stream, res);
  } catch {
    if (!res.destroyed && !res.headersSent) res.writeHead(404).end();
    else res.destroy();
  }
}

const relay = createCityRelay();
relay.printCinemaHostCode();
const handle = (req, res) => relay.middleware(req, res, () => serveFile(req, res));
const {CITY_TLS_CERT, CITY_TLS_KEY} = process.env;
if (Boolean(CITY_TLS_CERT) !== Boolean(CITY_TLS_KEY)) throw new Error("Set both CITY_TLS_CERT and CITY_TLS_KEY to enable HTTPS.");
const server = CITY_TLS_CERT
  ? createHttpsServer({cert:await readFile(CITY_TLS_CERT), key:await readFile(CITY_TLS_KEY)}, handle)
  : createServer(handle);
const host = process.env.HOST || "0.0.0.0";
const port = Number(process.env.PORT || 4173);
server.listen(port, host, () => {
  const actual = server.address().port;
  console.log("Virtual Shopping City is listening on " + host + ":" + actual);
  if (host === "0.0.0.0") {
    for (const entry of Object.values(networkInterfaces()).flat()) {
      if (entry?.family === "IPv4" && !entry.internal) console.log((CITY_TLS_CERT ? "  https://" : "  http://") + entry.address + ":" + actual + "/");
    }
  }
});
function stop() {
  relay.close();
  server.close();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
