import {createServer} from "node:http";
import {createCityRelay} from "../server/multiplayer.mjs";

const allowedOrigins = new Set((process.env.CITY_ORIGIN ?? "").split(",").map(value => {
  const url = new URL(value.trim());
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash) {
    throw new Error("CITY_ORIGIN must contain comma-separated HTTP or HTTPS site origins.");
  }
  return url.origin;
}));
if (!process.env.CITY_CINEMA_HOST_CODE?.trim()) throw new Error("Set CITY_CINEMA_HOST_CODE in the server environment.");
const city = createCityRelay();
export const server = createServer((req, res) => {
  if (req.url === "/") return res.end("City multiplayer online");
  res.setHeader("Vary", "Origin");
  const origin = req.headers.origin;
  if (!allowedOrigins.has(origin)) {
    res.writeHead(403);
    return res.end("Check CITY_ORIGIN");
  }
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  city.middleware(req, res, () => {
    res.writeHead(404);
    res.end();
  }, origin);
}).listen(Number(process.env.PORT || 10000), process.env.CITY_BIND_HOST || "0.0.0.0");
