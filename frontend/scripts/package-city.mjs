import {build} from "vite";
import {build as bundle} from "esbuild";
import {readFile, writeFile, mkdir, cp} from "node:fs/promises";
import {fileURLToPath} from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const hosted = process.argv.includes("--netlify");
const release = process.argv.includes("--release");
const cloudflare = !release && process.argv.includes("--cloudflare");
const base = "../city-upload";
const site = hosted ? "dist" : base + (cloudflare ? "/cloudflare" : "/netlify");
const server = base + "/render";
const defaultServer = "https://virtual-city-server.onrender.com/";
let address = process.env.CITY_SERVER_URL;
if(!hosted && !address){
  // Preserve an existing manual upload's public endpoint, never arbitrary JS.
  const old = await readFile(base+"/netlify/city-server.js","utf8").catch(error=>{
    if(error.code !== "ENOENT") throw error;
    return "";
  });
  address = old.match(/window\.cityServer\s*=\s*["']([^"']+)["']/)?.[1];
}
const url = new URL(address || defaultServer);
if(url.protocol!=="https:" || url.username || url.password || url.pathname!=="/" || url.search || url.hash){
  throw new Error("CITY_SERVER_URL must be a public HTTPS origin.");
}
const config = "window.cityServer = "+JSON.stringify(url.href)+";\n";
await build({build:{outDir:site,emptyOutDir:hosted}});
const html = await readFile(site + "/index.html", "utf8");
const siteHtml = (cloudflare ? html : html.replace("<body>", "<body data-netlify>"))
  .replace("<head>", '<head>\n  <script src="/city-server.js"></script>');
await writeFile(site + "/index.html", siteHtml);
await writeFile(site + "/city-server.js", config);
if (release) {
  await cp(site, base + "/cloudflare", {recursive:true});
  await writeFile(base + "/cloudflare/index.html", siteHtml.replace("<body data-netlify>", "<body>"));
}

if (!hosted) {
  await mkdir(server, {recursive:true});
  await bundle({
    entryPoints:["scripts/render-city.mjs"], platform:"node", format:"esm",
    bundle:true, outfile:server + "/server.mjs"
  });
  await writeFile(server + "/package.json", JSON.stringify({
    name:"city-multiplayer", private:true, type:"module", scripts:{start:"node server.mjs"}
  }, null, 2));
}
