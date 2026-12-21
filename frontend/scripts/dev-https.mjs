import { execFileSync } from "node:child_process";
import { X509Certificate, createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { networkInterfaces, homedir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const ips = Object.entries(networkInterfaces())
  .filter(([name]) => !/vethernet|virtual|loopback|docker|wsl/i.test(name))
  .flatMap(([,list]) => list.filter(ip => ip.family === "IPv4" && !ip.internal).map(ip => ip.address))
  .sort();

if (!process.env.CITY_TLS_CERT && !process.env.CITY_TLS_KEY) {
  // Keep the private key outside the directories Vite serves.
  const base = join(process.env.LOCALAPPDATA || homedir(), "VirtualShoppingCity", "tls");
  mkdirSync(base, {recursive:true, mode:0o700});
  const prefix = createHash("sha256").update(ips.join(",")).digest("hex").slice(0,12);
  const pathsFile = join(base, prefix + ".json");
  let dir = existsSync(pathsFile) && JSON.parse(readFileSync(pathsFile,"utf8"));
  if (!dir || !existsSync(join(dir,"server.pem")) || !existsSync(join(dir,"server.key")) ||
      Date.parse(new X509Certificate(readFileSync(join(dir,"server.pem"))).validTo) < Date.now()+86400000) {
    dir = mkdtempSync(join(base,"lan-"));
    const gitSsl = join(process.env.ProgramFiles || "C:\\Program Files","Git","usr","bin","openssl.exe");
    const openssl = existsSync(gitSsl) ? gitSsl : "openssl";
    const run = (...args) => execFileSync(openssl,args,{cwd:dir,stdio:["ignore","ignore","pipe"],windowsHide:true});
    const alt = ["DNS:localhost","IP:127.0.0.1",...ips.map(ip=>"IP:"+ip)];
    writeFileSync(join(dir,"server.ext"),"basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName="+alt.join(",")+"\n");
    try {
      run("req","-x509","-newkey","rsa:2048","-nodes","-days","91","-subj","/CN=Virtual Shopping City LAN",
        "-addext","basicConstraints=critical,CA:TRUE,pathlen:0","-addext","keyUsage=critical,keyCertSign",
        "-keyout","issuer.key","-out","city-lan-ca.crt");
      run("req","-new","-newkey","rsa:2048","-nodes","-subj","/CN=Virtual Shopping City","-keyout","server.key","-out","server.csr");
      run("x509","-req","-days","90","-in","server.csr","-CA","city-lan-ca.crt","-CAkey","issuer.key","-CAcreateserial","-extfile","server.ext","-out","server.pem");
    } finally {
      rmSync(join(dir,"issuer.key"),{force:true});
    }
    writeFileSync(pathsFile,JSON.stringify(dir));
  }
  process.env.CITY_TLS_CERT = join(dir,"server.pem");
  process.env.CITY_TLS_KEY = join(dir,"server.key");
  console.log("Public certificate for participants:",join(dir,"city-lan-ca.crt"));
}

const server = await createServer({server:{host:"0.0.0.0"}});
await server.listen();
server.printUrls();
