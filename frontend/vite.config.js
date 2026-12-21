import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createCityRelay } from "./server/multiplayer.mjs";

function attachCityRelay(server) {
  const relay = createCityRelay();
  relay.printCinemaHostCode();
  server.middlewares.use(relay.middleware);
  server.httpServer?.once("close", relay.close);
}

const compressModels = {
  name: "precompress-city-models",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    for (const asset of Object.values(bundle)) {
      if (asset.type !== "asset" || !asset.fileName.endsWith(".glb")) continue;
      const compressed = gzipSync(asset.source);
      if (compressed.length < asset.source.length) {
        this.emitFile({type: "asset", fileName: asset.fileName + ".gz", source: compressed});
      }
    }
  }
};

const {CITY_TLS_CERT, CITY_TLS_KEY} = process.env;
if (Boolean(CITY_TLS_CERT) !== Boolean(CITY_TLS_KEY)) throw new Error("Set both CITY_TLS_CERT and CITY_TLS_KEY to enable HTTPS.");
const https = CITY_TLS_CERT ? {cert:readFileSync(CITY_TLS_CERT), key:readFileSync(CITY_TLS_KEY)} : undefined;

export default defineConfig({
  plugins: [compressModels, {name: "city-multiplayer", configureServer: attachCityRelay, configurePreviewServer: attachCityRelay}],
  server: { https, fs: { allow: [".", fileURLToPath(new URL("../blender/output", import.meta.url))] } }
});
