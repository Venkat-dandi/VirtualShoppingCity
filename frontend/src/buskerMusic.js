import { createSoundOutput } from "./citySound.js";
// A short original three-chord set, played locally with a plucked envelope.
export function playSet() {
  const audio=new AudioContext();
  const output=createSoundOutput(audio);
  const chords=[[196,246.94,293.66,392],[164.81,220,261.63,329.63],[174.61,220,261.63,349.23]];
  let step=0,next=audio.currentTime+.06;
  function schedule() {
    if(audio.state!=="running")return;
    if(next<audio.currentTime)next=audio.currentTime+.04;
    while(next<audio.currentTime+.2){
      const chord=chords[Math.floor(step/8)%3];
      const tone=audio.createOscillator(), envelope=audio.createGain();
      tone.type="triangle";tone.frequency.value=chord[[0,2,1,3,0,1,2,1][step%8]];
      envelope.gain.setValueAtTime(.001,next);
      envelope.gain.exponentialRampToValueAtTime(.12,next+.014);
      envelope.gain.exponentialRampToValueAtTime(.001,next+.40);
      tone.connect(envelope).connect(output.node);
      tone.onended=()=>{tone.disconnect();envelope.disconnect();};
      tone.start(next);tone.stop(next+.42);step++;next+=.30;
    }
  }
  audio.resume().then(schedule).catch(()=>{});
  const timer=setInterval(schedule,100);
  return ()=>{clearInterval(timer);output.dispose();audio.close().catch(()=>{});};
}
