// Run with Node 22+ against a local Vite production preview.
// Pass --hitches for the cinema walk, camera turns and multiplayer roadster.
// Start a fresh local preview for each hitch run so the car is parked at spawn.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { once } from "node:events";
import { StringDecoder } from "node:string_decoder";

const url = process.argv.slice(2).find(arg => !arg.startsWith("--")) ?? "http://127.0.0.1:4185/";
const address = new URL(url);
const bowlingFriends=process.argv.includes("--bowling-friends");
const bowling=bowlingFriends || process.argv.includes("--bowling");
const pulseFriends=process.argv.includes("--pulse-friends");
const pulse=pulseFriends || process.argv.includes("--pulse");
const cabinets=process.argv.includes("--cabinets");
assert(["localhost", "127.0.0.1", "[::1]"].includes(address.hostname), "Use a local demo checkout.");
const chrome = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = await mkdtemp(join(tmpdir(), "market-route-"));
const browser = spawn(chrome, ["--headless", "--remote-debugging-pipe", "--no-first-run",
  ...(bowlingFriends||pulseFriends?["--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"]:[]),
  "--disable-background-timer-throttling", "--user-data-dir=" + profile, "about:blank"],
{ stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"], windowsHide: true });

// Chrome's debugging pipe carries NUL-delimited UTF-8 messages.
const pending = new Map();
const decoder = new StringDecoder("utf8");
let sequence = 0, buffer = "";
browser.stdio[4].on("data", data => {
  buffer += decoder.write(data);
  let end;
  while ((end = buffer.indexOf("\0")) !== -1) {
    const message = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if(message.method==="Runtime.exceptionThrown")console.error(message.params.exceptionDetails.exception?.description);
    if(message.method==="Runtime.consoleAPICalled" && message.params.type==="error")console.error(message.params.args.map(a=>a.description??a.value));
    pending.get(message.id)?.(message);
  }
});
function send(method, params = {}, sessionId) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(Error("Chrome timed out on " + method)); }, 45000);
    pending.set(id, message => {
      clearTimeout(timer);
      pending.delete(id);
      if (message.error) reject(Error(message.error.message));
      else resolve(message.result);
    });
    browser.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + "\0");
  });
}

// Inject before navigation so React's first playable zone update is timed in-page.
function instrument() {
  const probe = window.routeProbe = { readyMs: null, intervals: [] };
  // Optional geometry counters for the local benchmark only.
  probe.calls=probe.tris=0;
  if(location.hash==="#profile"){
    for(const method of ["drawElements","drawElementsInstanced","drawArrays","drawArraysInstanced"]){
      const proto=WebGL2RenderingContext.prototype, draw=proto[method];
      proto[method]=function(...args){
        probe.calls++;
        if(args[0]===4)probe.tris+=args[method.includes("Elements")?1:2]*(method.endsWith("Instanced")?args.at(-1):1)/3;
        return draw.apply(this,args);
      };
    }
  }
  const observer = new MutationObserver(() => {
    if (document.querySelector(".place")?.textContent === "Shopping district") {
      probe.readyMs = performance.now();
      observer.disconnect();
    }
  });
  observer.observe(document, {subtree: true, childList: true, characterData: true});
  probe.start = () => {
    probe.calls=probe.tris=0;
    let previous;
    const frame = time => {
      if (previous !== undefined) probe.intervals.push(time - previous);
      previous = time;
      probe.request = requestAnimationFrame(frame);
    };
    probe.request = requestAnimationFrame(frame);
  };
  probe.stop = () => cancelAnimationFrame(probe.request);
}

async function run(condition,host) {
  const context=host ? await send("Target.createBrowserContext") : {};
  const {targetId} = await send("Target.createTarget", {url: "about:blank",...context});
  try {
    const {sessionId} = await send("Target.attachToTarget", {targetId, flatten: true});
    const cmd = (method, params) => send(method, params, sessionId);
    async function evaluate(expression) {
      const {result, exceptionDetails} = await cmd("Runtime.evaluate", {expression, returnByValue: true});
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    }
    async function until(expression,timeout=30000) {
      const deadline = Date.now() + timeout;
      do {
        if (await evaluate(expression)) return;
        if(await evaluate("document.body?.innerText.includes('3D scene could not start')"))throw Error("Scene initialization failed");
        await delay(40);
      } while (Date.now() < deadline);
      throw Error("Route timed out at "+await evaluate("JSON.stringify(window.routeProbe?.pose?.())")+" on " + expression + "\n" + await evaluate("document.body.innerText"));
    }
    const key = (code, type) => {
      const special={ArrowLeft:37,ArrowRight:39,ShiftLeft:16,Space:32};
      return cmd("Input.dispatchKeyEvent", {type,code,
        key:code==="Space"?" ":code==="ShiftLeft"?"Shift":code.startsWith("Arrow")?code:code.slice(-1).toLowerCase(),
        windowsVirtualKeyCode:special[code]??code.charCodeAt(3)});
    };
    async function walk(axis, destination) {
      const position = "Number(document.querySelector('.directory circle').getAttribute(" + JSON.stringify(axis) + "))";
      const increasing = (await evaluate(position)) < destination;
      const code = axis === "cx" ? (increasing ? "KeyD" : "KeyA") : (increasing ? "KeyS" : "KeyW");
      await key(code, "keyDown");
      try {
        await until(position + (increasing ? ">=" : "<=") + (destination + (increasing ? -.15 : .15)));
      } finally { await key(code, "keyUp"); }
      await delay(170);
    }
    async function click(label, scope = "dialog[open]") {
      const selector = "Array.from(document.querySelectorAll(" + JSON.stringify(scope + " button")
        + ")).find(b => b.textContent.trim() === " + JSON.stringify(label) + ")";
      await until("!!" + selector);
      await evaluate(selector + ".click()");
    }
    await cmd("Emulation.setDeviceMetricsOverride", {width: 1366, height: 768, deviceScaleFactor: 1, mobile: false});
    await cmd("Network.enable");
    await cmd("Network.setCacheDisabled", {cacheDisabled: true});
    await cmd("Runtime.enable");
    await cmd("Page.enable");
    await cmd("Page.addScriptToEvaluateOnNewDocument", {source: "(" + instrument.toString() + ")()"});
    await cmd("Page.navigate", {url});
    if(condition==="sound"){
      await until("window.routeProbe?.readyMs > 0");
      await evaluate(`{
        // Sample the actual Web Audio output before it reaches the speakers.
        const connect=AudioNode.prototype.connect;
        AudioNode.prototype.connect=function(destination,...args){
          if(destination===this.context.destination){
            const meter=this.context.createAnalyser();
            connect.call(this,meter);
            routeProbe.meter=meter;
            routeProbe.peak=()=>{
              const data=new Float32Array(meter.fftSize);
              meter.getFloatTimeDomainData(data);
              return Math.max(...data.map(Math.abs));
            };
          }
          return connect.call(this,destination,...args);
        };
      }`);
      for(const selector of ['[aria-label="City settings"]','.city-sound-trigger','#city-ambience']){
        const node="document.querySelector("+JSON.stringify(selector)+")";
        await until("!!"+node);
        await cmd("Runtime.evaluate",{expression:node+".click()",userGesture:true});
      }
      await until("routeProbe.meter?.context.state==='running' && routeProbe.peak()>.0001");
      await delay(1200);
      const peak=await evaluate("routeProbe.peak()");
      assert(peak>0 && peak<1);
      await evaluate("document.querySelector('#city-mute').click()");
      await until("routeProbe.meter.context.state==='suspended'");
      await evaluate("document.querySelector('#city-mute').click()");
      await until("routeProbe.meter.context.state==='running'");
      await evaluate("document.querySelector('#city-ambience').click()");
      await until("routeProbe.meter.context.state==='closed'");
      return {condition,peak};
    }
    if(condition==="arcade"){
      await until("window.routeProbe?.readyMs > 0");
      async function tap(selector){
        const element="document.querySelector("+JSON.stringify(selector)+")";
        await until("!!"+element);
        await evaluate(element+".click()");
      }
      async function shot(name){
        await delay(650);
        const {data}=await cmd("Page.captureScreenshot",{format:"jpeg",quality:85});
        await writeFile(join(tmpdir(),"solara-"+name+".jpg"),Buffer.from(data,"base64"));
      }
      await until("!!document.querySelector('.friends-count.online')");
      await tap('[aria-label="City settings"]');
      await tap('[aria-label="Pulse Arcade"]');
      await shot("arcade");
      await tap("[data-play=bots]");
      await until("!!document.querySelector('.tag-mode')");
      await key("KeyW","keyDown");
      await key("Space","keyDown");
      await shot("tag");
      await key("Space","keyUp");
      await key("KeyW","keyUp");
      await tap(".tag-exit");
      await tap("[data-play=bow]");
      await until("!!document.querySelector('.bow-world canvas')");
      await delay(600);
      for(const type of ["mousePressed","mouseReleased"]){
        await cmd("Input.dispatchMouseEvent",{type,x:683,y:384,button:"left",clickCount:1});
        if(type==="mousePressed")await shot("bow");
      }
      await until("document.querySelector('.bow-range aside')?.textContent.includes('Arrow 2')");
      await tap(".bow-range header button");
      await tap("[data-play=friends]");
      await until("!!document.querySelector('.tag-wait')");
      await evaluate(`{
        const opponent=new EventSource('/api/multiplayer/events?name=TestOpponent');
        window.routeProbe.opponent=opponent;
        opponent.addEventListener('welcome',e=>fetch('/api/multiplayer/tag',{
          method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+JSON.parse(e.data).token},
          body:JSON.stringify({type:'join'})
        }));
      }`);
      await until("document.querySelector('.tag-mode')?.textContent.includes('2 players') && !document.querySelector('.tag-wait')");
      await key("Space","keyDown");
      await delay(600);
      await key("Space","keyUp");
      await evaluate("window.routeProbe.opponent.close()");
      await until("!!document.querySelector('.tag-wait')");
      await tap(".tag-exit");
      await tap(".pulse-nav button");
      await until("!document.querySelector('.pulse-shell') && !!document.querySelector('.friends-count.online')");
      return {condition,ok:true};
    }
    if (condition === "cinema" || condition === "roadster" || condition === "harbor" || condition==="mall") {
      // The radar stays live when the directory is closed and the cinema HUD is hidden.
      await until("window.routeProbe?.readyMs > 0");
      await evaluate(`routeProbe.pose = () => {
        const transform = document.querySelector('.radar-ground').getAttribute('transform');
        const [x,z] = transform.match(/[-.0-9]+/g).map(Number);
        return {x:-x,z:-z,zone:document.querySelector('.place').textContent};
      };document.querySelector('.world').focus()`);
      const pose = () => evaluate("routeProbe.pose()");
      async function cross(axis, target, code) {
        const ascending = (await pose())[axis] < target;
        await key(code,"keyDown");
        try { await until("routeProbe.pose()."+axis+(ascending?">=":"<=")+target); }
        finally { await key(code,"keyUp"); }
        await delay(200);
      }
      async function sample(name, action) {
        await evaluate("routeProbe.intervals.length=0;routeProbe.start()");
        try { await action(); } finally { await evaluate("routeProbe.stop()"); }
        const frames = (await evaluate("routeProbe.intervals")).sort((a,b)=>a-b);
        const seconds = frames.reduce((a,b)=>a+b,0)/1000;
        const quantile = q => +frames[Math.ceil(frames.length*q)-1].toFixed(1);
        const counters=await evaluate("({calls:routeProbe.calls,tris:routeProbe.tris})");
        const geometry=counters.calls?{draws:Math.round(counters.calls/frames.length),triangles:Math.round(counters.tris/frames.length)}:{};
        return {name,...geometry, ...await pose(), fps:+(frames.length/seconds).toFixed(1),frames:frames.length,
          p95:quantile(.95),p99:quantile(.99),max:quantile(1),
          over50ms:frames.filter(t=>t>50.5).length,over100ms:frames.filter(t=>t>100.5).length};
      }
      async function turn() {
        const start = await evaluate("document.querySelector('.radar-player').getAttribute('transform')");
        for (const code of ["ArrowLeft","ArrowRight"]) {
          await key(code,"keyDown"); await delay(2800); await key(code,"keyUp");
          if(code==="ArrowLeft")assert.notEqual(await evaluate("document.querySelector('.radar-player').getAttribute('transform')"),start);
        }
      }
      await delay(2500);
      const phases=[];
      if(condition==="mall"){
        async function capture(name){
          console.log(name,pulse && await evaluate("!!document.querySelector('.pulse-hud')")
            ? await evaluate("({...document.querySelector('.pulse-hud').dataset})") : await pose());
          if(process.argv.includes("--captures")){
            const {data}=await cmd("Page.captureScreenshot",{format:"jpeg",quality:89});
            await writeFile(join(tmpdir(),"solara-"+name+".jpg"),Buffer.from(data,"base64"));
          }
        }
        console.log(await sample("market",()=>cross("x",16.7,"KeyD")));
        await key("ShiftLeft","keyDown");
        await sample("south",()=>cross("z",105,"KeyS")).then(p=>console.log(p));
        await key("ShiftLeft","keyUp");
        const entry=await pose();
        if(entry.z<109.4)await cross("z",109.5,"KeyS");
        if(entry.z>110.6)await cross("z",110.5,"KeyW");
        await capture("gateway");
        if(bowling){
          // Round the west escalator before turning southwest toward the shop.
          await cross("x",79.6,"KeyD");
          await cross("z",122.8,"KeyS");
          await cross("x",86.1,"KeyD");
          await drag(-337,-42);
          await capture(host?"guest-entrance":"bowling-entrance");
          const hud="document.querySelector('.bowl-hud')";
          await key("KeyW","keyDown");
          try{await until("!!"+hud,10000);}finally{await key("KeyW","keyUp");}
          await evaluate("routeProbe.bowl=()=>document.querySelector('.bowl-hud')?.dataset");
          const state=()=>evaluate("({...routeProbe.bowl()})");
          const wait=condition=>until("routeProbe.bowl() && ("+condition+")");
          const mode=value=>wait("routeProbe.bowl().mode==="+JSON.stringify(value));
          async function move(axis,target){
            for(let attempt=0;attempt<4;attempt++){
              const d=target-Number((await state())[axis]);
              if(Math.abs(d)<.42)return;
              const code=axis==="x"?(d>0?"KeyD":"KeyA"):(d>0?"KeyS":"KeyW");
              await evaluate("document.querySelector('.world').focus()");
              await key(code,"keyDown");
              try{
                await until("Number(routeProbe.bowl()."+axis+")"+(d>0?">=":"<=")+(target-.32*Math.sign(d)),6000);
              }finally{await key(code,"keyUp");}
              await delay(330);
            }
            assert.fail("Could not reach "+axis+"="+target+" from "+JSON.stringify(await state()));
          }
          async function terminal(){
            await mode("walk");
            await move("z",-6.5);
            await move("x",host?1.9:-1.9);
            console.log("terminal",await state());
            await evaluate("document.querySelector('.world').focus()");
            await key("KeyE","keyDown");await key("KeyE","keyUp");
            await mode("setup");
          }
          async function button(label){
            const el="Array.from(document.querySelectorAll('.bowl-hud button')).find(b=>!b.disabled && b.textContent.trim()==="+JSON.stringify(label)+")";
            await until("!!"+el);
            await evaluate(el+".click()");
          }
          const client={state,button,mode,wait,capture,focus:()=>cmd("Page.bringToFront")};
          await mode("walk");
          await delay(700);
          await capture(host?"bowling-guest":"bowling-hall");
          if(process.argv.includes("--lane-media")&&!host){
            const click=async label=>{
              const el="Array.from(document.querySelectorAll('.tide-media button')).find(b=>b.textContent.trim()==="+JSON.stringify(label)+"&&!b.disabled)";
              await until("!!"+el,5500);
              await evaluate("(()=>{const b="+el+";b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();if(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==b)throw Error('Media button covered: "+label+"');b.click()})()");
            };
            await evaluate("document.querySelector('.tide-disc').click()");
            await delay(350);
            await capture("lane-media");
            await click("Pause music");
            await click("Play music");
            await click("B · Right wall");
            if(process.env.TIDE_TEST_HOST==="1"){
              await evaluate(`{
                const code=document.querySelector('.tide-media input[type=password]');
                Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(code,"local-fixture");
                code.dispatchEvent(new Event("input",{bubbles:true}));
              }`);
              await click("Unlock screens");
              await click("Pause for everyone");
              await click("Forward 10 s");
              await click("Play for everyone");
              await until("!!document.querySelector('.tide-media .cinema-library')");
              // A locally generated clip exercises the real media pipeline without a provider account.
              const {result}=await cmd("Runtime.evaluate",{awaitPromise:true,returnByValue:true,expression:`
                (async()=>{
                  const c=document.createElement("canvas");c.width=640;c.height=360;
                  const g=c.getContext("2d"),frames=[];
                  for(let i=0;i<15;i++){
                    g.fillStyle="#064c59";g.fillRect(0,0,640,360);
                    g.fillStyle="#51ffdb";g.fillRect(30,260,40*i,10);
                    g.fillStyle="white";g.font="bold 56px Arial";g.fillText("TIDE    /    TEST",100,196);
                    frames.push(c.toDataURL("image/webp",.85).split(",")[1]);
                  }
                  return frames;
                })()`});
              const name="lane-test-"+process.pid+".webm",file=join("dist",name);
              const {testReel}=await import("./test-reel.mjs");
              await writeFile(file,testReel(result.value),{flag:"wx"});
              try{
                const probe=await fetch(new URL("/"+name,address),{headers:{range:"bytes=0-3"}});
                console.log("Media probe",probe.status,probe.headers.get("content-range"),Buffer.from(await probe.arrayBuffer()).subarray(0,4).toString("hex"));
                await evaluate(`{
                  const lib=document.querySelector(".tide-media .cinema-library");
                  lib.open=lib.querySelector("details").open=true;
                  for(const [el,value] of [[lib.querySelector("input"),"Test reel"],[lib.querySelector("textarea"),"/${name}"]]){
                    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),"value").set.call(el,value);
                    el.dispatchEvent(new Event("input",{bubbles:true}));
                  }
                }`);
                await click("Save movie");
                await evaluate("window.clipStatus=null;window.addEventListener('cinema-media-notice',e=>{if(e.detail.room===4)window.clipStatus=e.detail.message})");
                await click("Play on Wall B");
                await until("window.clipStatus!==null",11000);
                if(await evaluate("window.clipStatus")){
                  const probe=await cmd("Runtime.evaluate",{expression:`new Promise(resolve=>{const v=document.createElement("video");v.onerror=()=>resolve(v.error.message);v.onloadeddata=()=>resolve("Standalone playback OK");v.src="/${name}";})`,awaitPromise:true,returnByValue:true});
                  throw Error("Video wall failure: "+probe.result.value);
                }
                await click("Enable video sound");
                await until("document.querySelector('.tide-media').innerText.includes('Music pauses')");
                await delay(700);
                await click("Watch");
                await delay(450);
                await capture("lane-video");
                await click("Back to lanes");
                await evaluate("document.querySelector('.tide-disc').click()");
                await click("Restore original short");
                await until("!document.querySelector('.tide-media').innerText.includes('Music pauses')");
              }finally{await rm(file)}
            }
            await click("Watch");
            await delay(450);
            await capture("lane-screen");
            await click("Back to lanes");
          }
          await terminal();
          if(host){
            // The second isolated Chrome context uses a different terminal
            // and a real invite code. Neither client sets the other's state.
            await host.button("Host room");
            await host.mode("online");
            await host.wait("routeProbe.bowl().code.length>=6");
            const {code}=await host.state();
            await evaluate(`{
              const field=document.querySelector('input[placeholder="Room code"]');
              Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,${JSON.stringify(code)});
              field.dispatchEvent(new Event("input",{bubbles:true}));
            }`);
            await button("Join room");
            await mode("online");
            await button("Ready");
            await host.button("Start match");
            const screens=[host,client];
            async function compare(seq){
              for(const c of screens)await c.wait("Number(routeProbe.bowl().seq)==="+seq+" && routeProbe.bowl().busy!=='true' && routeProbe.bowl().rolls");
              const [a,b]=await Promise.all(screens.map(c=>c.state()));
              assert.equal(a.seat,"0");assert.equal(b.seat,"1");
              assert.equal(a.turn,b.turn);assert.equal(a.code,b.code);
              assert.equal(a.rolls,b.rolls);
              assert.equal(JSON.parse(a.rolls).flat().length,seq);
              console.log("synchronized",seq,a.turn,a.rolls);
              return Number(a.turn);
            }
            let turn=await compare(0),seq=0;
            for(const player of [0,1]){
              const active=screens[player];
              await active.focus();
              for(let i=0;i<2 && turn===player;i++){
                await active.button("Roll");
                await screens[1-player].wait("routeProbe.bowl().busy==='true'");
                turn=await compare(++seq);
              }
              assert.equal(turn,1-player);
              if(player===0){
                const token=await evaluate("sessionStorage.getItem('tide-seat')");
                assert.ok(token);
                const network=offline=>cmd("Network.emulateNetworkConditions",{offline,latency:0,downloadThroughput:-1,uploadThroughput:-1});
                await network(true);
                await delay(16500);
                await network(false);
                await delay(2000);
                assert.equal(await evaluate("sessionStorage.getItem('tide-seat')"),token);
                assert.equal(await compare(seq),turn);
              }
            }
            await capture("bowling-friends");
            await host.focus();
            await host.button("Leave lane");
            await host.mode("walk");
            return {friends:true,deliveries:seq,reconnected:true};
          }
          await button("Practice");
          await mode("practice");
          await capture("bowling-aim");
          await button("Roll");
          await wait("routeProbe.bowl().busy==='true'");
          await delay(1750);
          await capture("bowling-roll");
          await delay(1020);
          await capture("bowling-deck");
          await delay(1360);
          await capture("bowling-return");
          await wait("routeProbe.bowl().busy!=='true' && Number(routeProbe.bowl().seq)>0");
          console.log("practice",await state());
          await capture("bowling-score");
          await button("Reset rack");
          await button("Leave lane");
          await mode("walk");
          let online;
          if(bowlingFriends){
            await terminal();
            online=await run("mall",client);
          }
          await move("x",0);
          await key("KeyS","keyDown");
          try{await until("!"+hud,8000);}finally{await key("KeyS","keyUp");}
          await delay(400);
          assert.ok(Math.abs((await pose()).x-81.12)<2);
          await cross("z",123,"KeyW");
          return {condition,practice:true,...online,backInMall:await pose()};
        }
        if(cabinets || pulse){
          await cross("x",66.8,"KeyD");
          await cross("z",112.4,"KeyS");
          await until("!!document.querySelector('.context-action.arcade')");
          await key("KeyE","keyDown");
          await key("KeyE","keyUp");
          await until("!!document.querySelector('.pulse-hud')");
          if(pulse){
            await evaluate("routeProbe.pulse=()=>document.querySelector('.pulse-hud')?.dataset");
            const state=()=>evaluate("({...routeProbe.pulse()})");
            const wait=(condition,ms)=>until("routeProbe.pulse() && ("+condition+")",ms);
            const mode=m=>wait("routeProbe.pulse().mode==="+JSON.stringify(m));
            const focus=()=>cmd("Page.bringToFront");
            const press=async code=>{await key(code,"keyDown");await key(code,"keyUp")};
            const button=async action=>{
              const el="document.querySelector('.pulse-hud [data-action="+action+"]:not(:disabled)')";
              await until("!!"+el);
              assert.ok(await evaluate(`(()=>{
                const b=${el};
                b.scrollIntoView({block:"nearest"});
                const r=b.getBoundingClientRect();
                if(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==b)return false;
                b.click();
                return true;
              })()`),"Covered arcade action "+action);
            };
            const leave=async()=>{await button("leave");await mode("walk")};
            async function move(axis,target,near){
              await evaluate("document.querySelector('.world').focus()");
              for(let i=0;i<4;i++){
                const s=await state();
                if(near!=null && Number(s.near)===near)return;
                const d=target-Number(s[axis]);
                if(Math.abs(d)<.38)return;
                const code=axis==="x"?(d>0?"KeyD":"KeyA"):(d>0?"KeyS":"KeyW");
                await key(code,"keyDown");
                try{
                  await wait("Number(routeProbe.pulse()."+axis+")"+(d>0?">=":"<=")+(target-.25*Math.sign(d))+
                    (near==null?"":" || Number(routeProbe.pulse().near)==="+near),14000);
                }finally{await key(code,"keyUp")}
                await delay(280);
              }
              throw Error("Missed "+axis+"="+target+" at "+JSON.stringify(await state()));
            }
            async function setup(id){
              await focus();
              await mode("walk");
              if(Number((await state()).near)!==id){
                await move("x",0);
                if(id===4)await move("z",-13.5,4);
                else {
                  await move("z",-5);
                  await move("x",id===0?-4:4.2,id);
                }
              }
              await wait("Number(routeProbe.pulse().near)==="+id);
              await press("KeyE");
              await mode("setup");
            }
            async function exitHall(){
              await focus();
              await move("x",0);
              await key("KeyS","keyDown");
              try{await until("!document.querySelector('.pulse-hud')",20000)}
              finally{await key("KeyS","keyUp")}
              await delay(450);
              await until("!!document.querySelector('.radar-ground')");
            }
            const live=()=>wait("routeProbe.pulse().countdown==='0' && routeProbe.pulse().phase==='running'");
            const finish=()=>wait("routeProbe.pulse().done==='true'",75000);
            const playFocus=()=>evaluate("document.querySelector('.world').focus()");
            const client={state,mode,focus,press,setup,button,leave,key,wait,live,finish,playFocus};
            await mode("walk");
            await delay(750);
            if(host){
              // A separate browser context walks to its own machine and enters
              // the invite code. Only normal UI actions drive the two sessions.
              const pair=[host,client];
              const results={};
              for(const [id,kind] of [[0,"hockey"],[2,"hoops"],[4,"race"]]){
                await host.setup(id);
                await setup(2);
                await host.button("create");
                await host.mode("online");
                await host.wait("routeProbe.pulse().code?.length>0");
                const {code}=await host.state();
                await evaluate(`{
                  const field=document.querySelector('.pulse-hud input[placeholder="Room code"]');
                  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,${JSON.stringify(code)});
                  field.dispatchEvent(new Event("input",{bubbles:true}));
                }`);
                await button("join");
                await mode("online");
                await button("ready");
                await host.wait("Number(routeProbe.pulse().ready)===2");
                await host.button("start");
                await Promise.all(pair.map(c=>c.live()));
                await Promise.all(pair.map(c=>c.playFocus()));
                for(const c of pair)assert.equal((await c.state()).kind,kind);
                if(kind==="hockey"){
                  await key("KeyD","keyDown");
                  await delay(850);
                  await key("KeyD","keyUp");
                  // Keep the guest off centre and send a fresh serve after
                  // every goal pause. Duplicate inputs cannot award points.
                  for(let n=0;n<36 && (await host.state()).done!=="true";n++){
                    await host.press("Space");
                    await delay(600);
                  }
                }else if(kind==="hoops"){
                  await Promise.all(pair.map(c=>c.press("Space")));
                  await wait("routeProbe.pulse().score==='2:2'");
                  await delay(1450);
                  await host.press("Space");
                }else await Promise.all(pair.map(c=>c.key("KeyW","keyDown")));
                await Promise.all(pair.map(c=>c.finish()));
                if(kind==="race")await Promise.all(pair.map(c=>c.key("KeyW","keyUp")));
                const [a,b]=await Promise.all(pair.map(c=>c.state()));
                assert.equal(a.score,b.score);
                if(kind==="race")assert.deepEqual([a.lap,b.lap],["3","3"]);
                else assert.equal(a.score,kind==="hockey"?"7:0":"4:2");
                results[kind]=kind==="race"?[a.lap,b.lap]:a.score;
                console.log("pulse friends",kind,results[kind]);
                await capture("pulse-friends-"+kind);
                await host.button("rematch");
                for(const c of pair){
                  await c.wait("routeProbe.pulse().phase==='running'");
                  const fresh=await c.state();
                  if(kind==="race")assert.equal(fresh.lap,"0");
                  else assert.equal(fresh.score,"0:0");
                }
                await leave();
                await host.mode("walk");
              }
              await exitHall();
              return results;
            }
            await capture("pulse-entry");
            await setup(0);
            if(process.argv.includes("--mouse")){
              async function toggle(selector){
                const captured="document.pointerLockElement?.matches('"+selector+"')";
                await until(captured,5000);
                await press("KeyM");await until("!document.pointerLockElement",2500);
                await press("KeyM");await until(captured,2500);
                await press("BracketRight");
                await until("document.body.innerText.includes('110%')",2500);
                await press("KeyM");await until("!document.pointerLockElement");
                console.log(selector,"auto lock, unlock, relock and sensitivity passed");
              }
              async function activate(label){
                const el="Array.from(document.querySelectorAll('.pulse-hud button')).find(b=>b.textContent.trim()==='"+label+"')";
                await until("!!"+el);
                await cmd("Runtime.evaluate",{expression:el+".click()",userGesture:true});
              }
              await cmd("Runtime.evaluate",{expression:"document.querySelector('[data-action=practice]').click()",userGesture:true});
              await mode("solo");
              await toggle(".pulse-pad");
              await leave();
              await activate("Shooting");await activate("Shoot bots");
              await until("!!document.querySelector('.tag-mode')");
              await toggle(".tag-surface");
              await evaluate("document.querySelector('.tag-exit').click()");
              await until("!document.pointerLockElement");
              return {condition,mouse:true};
            }
            await button("practice");
            await mode("solo");
            await playFocus();
            await press("Space");
            await wait("routeProbe.pulse().score==='1:0'");
            await capture("pulse-hockey");
            await leave();
            await setup(0);
            await button("cpu");
            await mode("solo");
            await wait("routeProbe.pulse().countdown==='0'");
            await playFocus();
            await press("Space");
            await delay(1000);
            await leave();
            await setup(2);
            await button("practice");
            await mode("solo");
            await playFocus();
            await press("Space");
            await delay(480);
            await capture("pulse-hoops");
            await wait("routeProbe.pulse().score==='2:0'");
            await leave();
            await setup(4);
            await button("practice");
            await mode("solo");
            await playFocus();
            await live();
            await key("KeyW","keyDown");
            try{
              await delay(1050);
              await capture("pulse-bumpers");
              await wait("Number(routeProbe.pulse().carZ)<-2",25000);
            }finally{await key("KeyW","keyUp")}
            await leave();
            await setup(4);
            await button("solo");
            await mode("solo");
            await playFocus();
            await key("KeyW","keyDown");
            try{
              await delay(1700);
              await capture("pulse-race");
              await wait("Number(routeProbe.pulse().lap)>=1",45000);
            }finally{await key("KeyW","keyUp")}
            await leave();
            const friends=pulseFriends?await run("mall",client):undefined;
            await exitHall();
            return {condition,solo:["practice hockey","cpu","practice hoops","time trial"],friends,backInMall:await pose()};
          }
          await click("Archery",".pulse-hud");
          await until("!!document.querySelector('.bow-world canvas')");
          await evaluate("document.querySelector('.challenge-board button').click()");
          await click("Host",".challenge-board");
          await until("document.querySelector('.challenge-board button').textContent.includes('Friends')");
          await evaluate("document.querySelector('.bow-range header button').click()");
          await until("!!document.querySelector('.pulse-lobby')");
          await evaluate("document.querySelector('.pulse-nav button').click()");
          await until("!!document.querySelector('main:not([inert])')");
          await click("Shooting",".pulse-hud");
          await click("Shoot bots",".pulse-hud");
          await until("!!document.querySelector('.tag-mode')");
          await evaluate("document.querySelector('.tag-exit').click()");
          await until("!!document.querySelector('.pulse-lobby')");
          await evaluate("document.querySelector('.pulse-nav button').click()");
          await until("!!document.querySelector('main:not([inert])')");
          await click("Classic games",".pulse-hud");
          await until("!!document.querySelector('.pulse-lobby')");
          await evaluate("document.querySelector('.pulse-nav button').click()");
          await until("!!document.querySelector('main:not([inert])')");
          return {condition,arcadeEntry:await pose()};
        }
        phases.push(await sample("atrium",()=>cross("x",79,"KeyD")));
        await capture("atrium");
        // A touch drag keeps this independent of pointer-lock permissions.
        async function drag(dx,dy){
            for(const [type,x,y] of [["touchStart",565,370],["touchMove",565+dx,370+dy],["touchEnd",0,0]]){
              await cmd("Input.dispatchTouchEvent",{type,touchPoints:x?[{x,y}]:[]});
            }
            await delay(300);
          }
        if(process.argv.includes("--captures")){
          await drag(224,-40);
          await capture("rotunda");
          await drag(-224,40);
        }
        await cross("z",101,"KeyW");
        await cross("x",83.7,"KeyD");
        await capture("landing");
        phases.push(await sample("escalator",async()=>{
          await cross("z",104,"KeyS");
          await until("routeProbe.pose().z>117.4");
        }));
        await capture("gallery");
        if(process.argv.includes("--park") || process.argv.includes("--trampoline")){
          // Follow the same player route into the park, including the turn to
          // match its diagonal doorway. Only use the live radar and HUD for feedback.
          await cross("x",80.6,"KeyA");
          await cross("z",90.6,"KeyW");
          await drag(-112,0);
          await evaluate(`routeProbe.park=()=>{
            const {x,z}=routeProbe.pose(),hud=document.querySelector('.park-hud');
            const hall=!!hud?.dataset.zone || !!hud?.dataset.phase;
            return {...hud?.dataset,hall,
              x:hall?Number(hud.dataset.x):(x-z+10)*Math.SQRT1_2,
              z:hall?Number(hud.dataset.z):(x+z-210)*Math.SQRT1_2+28,
              text:hud?.innerText};
          }`);
          const local=()=>evaluate("routeProbe.park()");
          async function portal(enter){
            await move("x",0);
            const code=enter?"KeyW":"KeyS";
            await key(code,"keyDown");
            try{await until("routeProbe.park().hall==="+enter,8000);}
            finally{await key(code,"keyUp");}
            await delay(260);
            console.log(enter?"hall":"lobby",await local());
          }
          async function move(axis,target,tolerance=.51,sprint=false){
            for(let attempt=0;attempt<4;attempt++){
              const current=await local(),difference=target-current[axis];
              if(Math.abs(difference)<tolerance)return;
              const running=sprint && Math.abs(difference)>2;
              const coast=current.hall ? (running ? 1 : Number(current.y)>.15 ? .56 : .38) : .22;
              const positive=difference>0;
              const code=axis==="x"?(positive?"KeyD":"KeyA"):(positive?"KeyS":"KeyW");
              if(running)await key("ShiftLeft","keyDown");
              await key(code,"keyDown");
              try{
                await until("routeProbe.park()."+axis+(positive?">=":"<=")+(target-Math.sign(difference)*Math.min(coast,Math.abs(difference)*.6)),10000);
              }finally{
                await key(code,"keyUp");
                if(running)await key("ShiftLeft","keyUp");
              }
              await delay(260);
            }
            assert.fail("Failed to reach "+axis+" "+target+" from "+JSON.stringify(await local()));
          }
          await capture("jump-in");
          await portal(true);
          if(process.argv.includes("--challenge-board")){
            await evaluate("document.querySelector('.challenge-board.park button').click()");
            await click("Host",".challenge-board.park");
            await until("document.querySelector('.challenge-board.park button').textContent.includes('Friends')");
            await capture("park-friends");
            await click("Leave board",".challenge-board.park");
            await until("document.querySelector('.challenge-board.park button').textContent.includes('Challenge friends')");
            return {condition,board:"Hosted and left",zone:(await pose()).zone};
          }
          await capture("wide-hall");
          await move("x",1.35);
          await move("z",-6.35);
          assert.equal((await pose()).zone,"Trampoline World");
          await until("Number(routeProbe.park().bounces)>0");
          console.log("first bed",await local());
          phases.push(await sample("bounce",async()=>{
            for(const [axis,target] of [["z",-9.05],["x",-1.35],["x",-4.05],["z",-6.35]]){
              const start=Number((await local()).bounces);
              await move(axis,target);
              await until("Number(routeProbe.park().bounces)>"+start);
              console.log("linked bed",await local());
            }
          }));
          await until("Number(routeProbe.park().y)>1");
          await capture("trampoline");
          await until("Number(routeProbe.park().y)<.3");
          const beforeBank=Number((await local()).bounces);
          await until("Number(routeProbe.park().bounces)>"+beforeBank);
          await move("x",-6.1);
          const bank=await local();
          assert.ok(bank.x < -5.46,JSON.stringify(bank));
          await until("Number(routeProbe.park().bounces)>"+bank.bounces+" && routeProbe.park().x > -5.45",7000);
          console.log("bank redirect",await local());
          if(process.argv.includes("--activities") || process.argv.includes("--back-courts")){
            async function press(code="KeyE"){
              await key(code,"keyDown");
              await key(code,"keyUp");
              await delay(95);
            }
            async function phase(expected,timeout=4000){
              await until("routeProbe.park().phase==="+JSON.stringify(expected),timeout);
            }
            async function start(zone){
              await until("routeProbe.park().zone==="+JSON.stringify(zone));
              await press();
              await phase("playing");
              console.log("started",await local());
            }
            async function finish(zone){
              await phase("result",60000);
              const result=await local();
              console.log("finished",result);
              assert.equal(result.zone,zone);
              assert.ok(+result.score>0,JSON.stringify(result));
              await capture("result-"+zone);
              await press("KeyR");
              await phase("playing");
              await press("KeyQ");
              await phase("idle");
            }
            if(process.argv.includes("--activities")){
              await move("x",-4.05);
              await start("free");
              await until("Number(routeProbe.park().score)>0");
              await finish("free");
              await move("z",-3.45);
              await move("x",-13.5);
              await move("z",-6.4);
              await start("dunk");
              await move("z",-14.5);
              await until("Number(routeProbe.park().y)>.99");
              await press();
              await until("Number(routeProbe.park().score)>0");
              await finish("dunk");
              await move("z",-3.45);
              await move("x",13.5,.42,true);
              await move("z",-7.3);
              await start("foam");
              const launch=await local();
              await until("Number(routeProbe.park().bounces)>"+launch.bounces);
              await move("z",-13,.68,true);
              await finish("foam");
              await move("z",-3.45);
            }
            if(process.argv.includes("--back-courts")){
              await move("z",-3.45);
              await move("x",-8.15);
              await move("z",-18,.6,true);
              await move("x",-13.5);
              await move("z",-28);
              await start("wall");
              for(const x of [-15,-12]){
                await move("x",x);
                const falls=Number((await local()).bounces);
                await until("Number(routeProbe.park().bounces)>"+falls);
                await move("z",-32);
                await until("Number(routeProbe.park().score)>="+(x===-15?1:2),5000);
                console.log("ledge",await local());
                if(x===-15)await move("z",-28);
              }
              await finish("wall");
              await move("z",-18);
              await move("x",-6);
              await move("z",-23);
              await start("ninja");
              for(const type of ["keyDown","keyUp"])await cmd("Input.dispatchKeyEvent",{type,code:"Space",key:" ",windowsVirtualKeyCode:32});
              await move("z",-29,.7,true);
              await until("routeProbe.park().progress?.startsWith('2 /')");
              await move("z",-29,.45);
              await move("x",-1.55);
              await until("routeProbe.park().progress?.startsWith('3 /')");
              await move("x",3.89);
              const checkpoint=await local();
              console.log("launch",checkpoint);
              await until("Number(routeProbe.park().bounces)>"+checkpoint.bounces);
              await move("z",-23,.73,true);
              await finish("ninja");
              await move("z",-18);
              await move("x",10.8,.48,true);
              await move("z",-25);
              await start("dodge");
              await press();
              await until("Number(routeProbe.park().score)>=10");
              for(const x of [16.2,13.5,10.8]){
                await move("x",x);
                await delay(670);
                await press();
              }
              await finish("dodge");
              await move("z",-18);
              await move("x",8.14);
              await move("z",-3.45,.6,true);
            }
            await move("x",0);
          }
          await move("z",-3.45);
          await until("Math.abs(Number(routeProbe.park().y))<.15");
          console.log("walkway",await local());
          await move("x",0);
          await portal(false);
          await move("z",1);
          await until("routeProbe.pose().zone!=='Trampoline World'");
          await until("!document.querySelector('.park-hud')");
          await portal(true);
          await move("x",1.35);
          await move("z",-6.35);
          await until("routeProbe.park().zone==='free' && Number(routeProbe.park().bounces)>0");
          const reentry=await local();
          console.log("re-entry",reentry);
          assert.equal(reentry.phase,"idle");
          assert.equal(Number(reentry.score),0);
          assert.ok(Number(reentry.bounces)<4,"Bounce count resets at the entrance");
          if(process.argv.includes("--activities"))assert.match(reentry.text,/Best [1-9]/);
          await move("z",-3.45);
          await portal(false);
          await move("z",1);
          await until("routeProbe.pose().zone!=='Trampoline World' && !document.querySelector('.park-hud')");
          await drag(112,0);
          await cross("z",112,"KeyS");
        }
        await cross("x",78,"KeyA");
        await cross("z",110.3,"KeyW");
        await cross("x",68,"KeyA");
        await capture("coffee");
        assert.equal((await pose()).zone,"Drift Coffee");
        await key("KeyE","keyDown");await key("KeyE","keyUp");
        await until("!!document.querySelector('dialog[open]')");
        await capture("product");
        await click("Pack in backpack");
        await until("document.querySelector('.cart-trigger')?.getAttribute('aria-label').includes('1')");
        await capture("packed");
        if(process.argv.includes("--round-trip")){
          await cmd("Input.dispatchKeyEvent",{type:"keyDown",code:"Escape",key:"Escape",windowsVirtualKeyCode:27});
          await cmd("Input.dispatchKeyEvent",{type:"keyUp",code:"Escape",key:"Escape",windowsVirtualKeyCode:27});
          await until("!document.querySelector('dialog[open]')");
          await evaluate("document.querySelector('.world').focus()");
          await cross("x",79.7,"KeyD");
          await cross("z",125.1,"KeyS");
          await cross("x",99.6,"KeyD");
          await capture("skylight");
          await cross("x",115.6,"KeyD");
          phases.push(await sample("down",async()=>{
            await cross("z",116,"KeyW");
            await until("routeProbe.pose().z<102.5");
          }));
          await capture("ground");
          assert.equal((await pose()).zone,"Solara Galleria");
          if(process.argv.includes("--trampoline")){
            await cross("x",122,"KeyD");
            await cross("z",109.6,"KeyS");
            await cross("x",128.55,"KeyD");
            await drag(224,0);
            await capture("washrooms");
            assert.equal((await pose()).zone,"Washrooms");
            await cross("z",113,"KeyD");
            await cross("x",132.4,"KeyW");
            await capture("vanity");
          }
        }
      } else if (condition==="harbor") {
        await cross("x",16.8,"KeyD");
        if(process.argv.includes("--shuttle")){
          await cross("x",18.3,"KeyD");
          await key("KeyS","keyDown");
          try{await until("document.querySelector('.vehicle-controls')?.textContent.includes('Shuttle')",9000)}finally{await key("KeyS","keyUp")}
          const board=async()=>{await key("KeyE","keyDown");await key("KeyE","keyUp")};
          await delay(550);
          await board();
          await delay(450);
          console.log(await evaluate("document.body.innerText.slice(-220)"));
          await until("document.querySelector('.vehicle-controls')?.textContent.includes('Driving')",3000);
          await cross("z",65,"KeyW");
          if(process.argv.includes("--captures")){
            const {data}=await cmd("Page.captureScreenshot",{format:"jpeg",quality:89});
            await writeFile(join(tmpdir(),"solara-shuttle.jpg"),Buffer.from(data,"base64"));
          }
          await delay(2500);await board();
          await until("!document.querySelector('.vehicle-controls')?.textContent.includes('Driving')");
          return {condition,shuttle:await pose()};
        }
        phases.push(await sample("harbor-approach",async()=>{
          await key("ShiftLeft","keyDown");
          try { await cross("z",92,"KeyS"); } finally { await key("ShiftLeft","keyUp"); }
        }));
        assert.equal((await pose()).zone,"Harbor Gardens");
        if(process.argv.includes("--wheel")){
          await evaluate("document.body.dataset.netlify=''");
          await cross("x",10,"KeyA");
          const mode=v=>until("document.querySelector('.wheel-bar')?.dataset.view==="+JSON.stringify(v),8000);
          const press=async code=>{await key(code,"keyDown");await key(code,"keyUp")};
          await mode("near");
          await press("KeyE");
          await mode("Cabin");
          await delay(3900);
          for(const view of ["Cabin","Panorama","Full wheel"]){
            if(view!=="Cabin")await press("KeyV");
            await mode(view);
            await delay(300);
            console.log(view,await pose());
            if(process.argv.includes("--captures")){
              const {data}=await cmd("Page.captureScreenshot",{format:"jpeg",quality:88});
              await writeFile(join(tmpdir(),"solara-"+view+".jpg"),Buffer.from(data,"base64"));
            }
          }
          await press("KeyE");
          await mode("near");
          await cross("x",13,"KeyD");
          await until("!document.querySelector('.wheel-bar')");
          console.log("Walked away",await pose());
        }else phases.push(await sample("harbor-pan",turn));
      } else if (condition==="cinema") {
        phases.push(await sample("westworks-approach",async()=>{
          await cross("x",-72.4,"KeyA");await cross("z",-4.5,"KeyW");
        }));
        phases.push(await sample("first-entry",async()=>{
          await cross("x",-70,"KeyD");await cross("z",-16.6,"KeyW");
          await until("routeProbe.pose().zone==='Screen 2'");await delay(1800);
        }));
        await cross("z",-11,"KeyS");
        await until("routeProbe.pose().zone==='Meridian Picture Palace'");
        phases.push(await sample("repeat-entry",async()=>{
          await cross("z",-16.6,"KeyW");
          await until("routeProbe.pose().zone==='Screen 2'");await delay(1800);
        }));
        phases.push(await sample("auditorium-turn",turn));
      } else {
        await cross("x",2,"KeyD");
        await until("document.querySelector('.vehicle-controls')?.textContent.includes('Drive')");
        await key("KeyE","keyDown");await key("KeyE","keyUp");
        await until("document.querySelector('.vehicle-controls')?.textContent.includes('Driving')");
        phases.push(await sample("nitro-drive",async()=>{
          await key("ShiftLeft","keyDown");
          try { await cross("x",68,"KeyW"); } finally { await key("ShiftLeft","keyUp"); }
        }));
        await key("KeyE","keyDown");await key("KeyE","keyUp");
        await until("!document.querySelector('.vehicle-controls')?.textContent.includes('Driving')");
        phases.push(await sample("motor-park-turn",turn));
      }
      return {condition,phases};
    }
    await until("window.routeProbe?.readyMs > 0");
    assert(!(await evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('/@vite/client'))")),
      "Benchmark the built frontend rather than the dev server.");
    await evaluate("document.querySelector('.street-map').open = true");
    await click(condition, ".lighting-controls");
    await delay(1800);
    await walk("cy", 2);
    await until("document.querySelector('.place').textContent === 'Inside the caf\\u00e9'");
    await evaluate("routeProbe.start()");
    await walk("cy", 4.55);
    await walk("cx", -10);
    await walk("cy", .05);
    await until("document.querySelector('.place').textContent === 'Loom Studio'");
    await walk("cx", -11.6);
    await until("document.querySelector('.inspect')?.innerText.includes('Loom Studio')");
    await key("KeyE", "keyDown");
    await key("KeyE", "keyUp");
    await until("document.querySelector('dialog[open]')?.innerText.includes('Clay Cotton Tee')");
    await click("Try in fitting mirror ↗");
    await evaluate("document.querySelector('input[value=Indigo]').click()");
    await click("Pack in backpack");
    await until("document.querySelector('.cart-trigger span')?.textContent === '1'");
    await evaluate("routeProbe.stop()");
    const intervals = await evaluate("routeProbe.intervals");
    const sum = intervals.reduce((a,b) => a+b, 0);
    intervals.sort((a,b) => a-b);
    const p = quantile => intervals[Math.ceil(intervals.length * quantile) - 1];
    const meta = await evaluate(`(() => {
      const canvas = document.querySelector('canvas');
      const gl = canvas.getContext('webgl2');
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return {readyMs: routeProbe.readyMs, renderer: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
        viewport: [innerWidth,innerHeight], buffer: [canvas.width,canvas.height], bundle: document.querySelector('script[type=module]').src.split('/').pop()};
    })()`);
    await click("View backpack");
    await click("Review order");
    await click("Place demo order");
    await until("document.querySelector('dialog[open]')?.innerText.includes('Demo order complete')");
    const receipt = await evaluate("document.querySelector('dialog[open]').innerText");
    for (const expected of ["Clay Cotton Tee", "Indigo", "890"]) assert(receipt.includes(expected));
    await until("document.querySelector('.cart-trigger span')?.textContent === '0'");
    return {condition, ...meta, frames: intervals.length, seconds: sum / 1000, fps: intervals.length * 1000 / sum,
      p95Ms: p(.95), p99Ms: p(.99), maxMs: p(1), over50Ms: intervals.filter(t => t > 50).length,
      over100Ms: intervals.filter(t => t > 100).length, checkout: true};
  } finally {
    await send("Target.closeTarget", {targetId});
    if(host)await send("Target.disposeBrowserContext",context);
  }
}
try {
  console.log(JSON.stringify({browser: (await send("Browser.getVersion")).product, url}));
  const route = process.argv.includes("--harbor") ? ["harbor"] : process.argv.includes("--sound") ? ["sound"] : process.argv.includes("--arcade") ? ["arcade"] : process.argv.includes("--mall") || process.argv.includes("--park") ? ["mall"] : process.argv.includes("--hitches") ? ["cinema","roadster","harbor"] : ["Day", "Night", "Night", "Day", "Day", "Night"];
  for (const condition of bowling||pulse||cabinets?["mall"]:route) {
    console.log(JSON.stringify(await run(condition)));
  }
} finally {
  if(browser.exitCode===null && !browser.signalCode){
    const exited = once(browser, "exit");
    // Close the full process tree normally so renderers release profile locks.
    browser.stdio[3].write(JSON.stringify({id:++sequence,method:"Browser.close"})+"\0");
    const fallback=setTimeout(()=>browser.kill(),4500);
    try{await exited;}finally{clearTimeout(fallback);}
  }
  browser.stdio[3].destroy();
  browser.stdio[4].destroy();
  await rm(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 200});
}
