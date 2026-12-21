// Node 22+, Chrome. Run from frontend against a local Vite production preview.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { StringDecoder } from "node:string_decoder";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const url = process.argv[2] ?? "http://127.0.0.1:4185/";
const compare = process.argv.find(arg => arg.startsWith("--compare="))?.slice("--compare=".length);
for (const target of compare ? [url, compare] : [url]) {
  assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(target).hostname));
}
const runs = Number(process.argv[3] ?? 5);
assert(Number.isInteger(runs) && runs >= 1);
const executable = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

// The timings are milestones since document navigation. Some work overlaps.
function instrument(detailed) {
  const probe = window.startupProbe = { wasm: [], context: [], firstDraw: null };
  if (detailed) {
    probe.glCalls = {};
    for (const method of ["getProgramParameter", "getUniformLocation", "getActiveUniform", "getActiveAttrib",
      "getShaderParameter", "compileShader", "linkProgram", "texImage2D", "useProgram", "bufferData",
      "getProgramInfoLog", "getShaderInfoLog", "getAttribLocation", "checkFramebufferStatus"]) {
      const original = WebGL2RenderingContext.prototype[method];
      const item = probe.glCalls[method] = {count:0, total:0, max:0};
      WebGL2RenderingContext.prototype[method] = function (...args) {
        if (probe.ready) return original.apply(this, args);
        const start = performance.now();
        const value = original.apply(this, args);
        const duration = performance.now() - start;
        item.count++;
        item.total += duration;
        item.max = Math.max(item.max, duration);
        return value;
      };
    }
  }
  for (const method of ["instantiate", "instantiateStreaming"]) {
    const original = WebAssembly[method];
    WebAssembly[method] = function (...args) {
      const entry = { method, start: performance.now() };
      probe.wasm.push(entry);
      return original.apply(this, args).finally(() => { entry.end = performance.now(); });
    };
  }
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (name, ...args) {
    if (name !== "webgl2") return getContext.call(this, name, ...args);
    const start = performance.now();
    const gl = getContext.call(this, name, ...args);
    probe.context.push({start, end: performance.now()});
    return gl;
  };
  for (const method of ["drawArrays", "drawElements", "drawElementsInstanced", "drawArraysInstanced"]) {
    const original = WebGL2RenderingContext.prototype[method];
    WebGL2RenderingContext.prototype[method] = function (...args) {
      probe.firstDraw ??= performance.now();
      WebGL2RenderingContext.prototype[method] = original;
      return original.apply(this, args);
    };
  }
  const observer = new MutationObserver(() => {
    if (document.querySelector(".place")?.textContent === "Shopping district") {
      probe.ready = performance.now();
      observer.disconnect();
    }
  });
  observer.observe(document, {subtree:true, childList:true, characterData:true});
}

async function measure(targetUrl) {
  const profile = await mkdtemp(join(tmpdir(), "market-startup-"));
  const browser = spawn(executable, ["--headless", "--no-first-run", "--remote-debugging-pipe",
    "--user-data-dir=" + profile, "about:blank"], {windowsHide:true, stdio:["ignore","ignore","ignore","pipe","pipe"]});
  const exit = once(browser, "exit");
  try {
    let sequence = 0, buffer = "", sessionId;
    const decoder = new StringDecoder("utf8");
    const pending = new Map();
    browser.stdio[4].on("data", chunk => {
      buffer += decoder.write(chunk);
      let end;
      while ((end = buffer.indexOf("\0")) !== -1) {
        const message = JSON.parse(buffer.slice(0,end));
        buffer = buffer.slice(end + 1);
        pending.get(message.id)?.(message);
      }
    });
    function send(method, params = {}) {
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(id); reject(Error("Timed out on " + method)); }, 45000);
        pending.set(id, response => {
          clearTimeout(timer);
          pending.delete(id);
          if (response.error) reject(Error(response.error.message));
          else resolve(response.result);
        });
        browser.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + "\0");
      });
    }
    const {targetId} = await send("Target.createTarget", {url:"about:blank"});
    ({sessionId} = await send("Target.attachToTarget", {targetId, flatten:true}));
    await send("Emulation.setDeviceMetricsOverride", {width:1366, height:768, deviceScaleFactor:1, mobile:false});
    await send("Network.enable");
    await send("Network.setCacheDisabled", {cacheDisabled:true});
    await send("Page.enable");
    await send("Page.addScriptToEvaluateOnNewDocument", {source:"(" + instrument.toString() + ")(" + process.argv.includes("--gl-details") + ")"});
    // In paired comparisons let Chrome finish its own process startup before timing navigation.
    if (compare) await delay(2000);
    await send("Page.navigate", {url:targetUrl});
    for (let i = 0; i < 400; i++) {
      const {result} = await send("Runtime.evaluate", {expression:"window.startupProbe?.ready"});
      if (result?.value) break;
      await delay(100);
    }
    const {result, exceptionDetails} = await send("Runtime.evaluate", {returnByValue:true,
      expression:`(() => {
        const {ready, wasm, context, firstDraw, glCalls} = startupProbe;
        const gl = document.querySelector('canvas').getContext('webgl2');
        const gpu = gl.getExtension('WEBGL_debug_renderer_info');
        return { ready, wasm, context:context[0], firstDraw, glCalls, agent:navigator.userAgent,
          renderer:gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
          resources:performance.getEntriesByType('resource').filter(r => r.startTime < ready)
            .map(r => ({file:new URL(r.name).pathname,start:r.startTime,end:r.responseEnd,bytes:r.encodedBodySize})) };
      })()`});
    assert(!exceptionDetails && result.value?.ready, "Playable startup timed out");
    assert(!result.value.resources.some(r => r.file.includes("/@vite/client")), "Serve a production build");
    return result.value;
  } finally {
    browser.kill();
    await exit;
    await rm(profile, {recursive:true, force:true, maxRetries:5, retryDelay:200});
  }
}

for (let run = 1; run <= runs; run++) {
  const targets = compare ? [url, compare] : [url];
  if (run % 2 === 0) targets.reverse();
  for (const target of targets) console.log(JSON.stringify({run, url:target, ...await measure(target)}));
}
