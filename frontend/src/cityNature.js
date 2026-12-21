// Each whistle describes a starting pitch, an inflection, a final pitch
// and a duration. Pitch ratios keep a bird's voice consistent across notes.
const calls = [
  [[1,1.45,1.24,.13],[1.12,1.62,1.31,.11]],
  [[1.32,1.1,.86,.18],[1.19,1.4,1.05,.09],[1.11,1.27,1,.08]],
  [[.96,1.25,1.19,.12],[1.2,1.35,.98,.2]],
];
const between = (a,b) => a + (b-a)*Math.random();

export function createNature(ctx,output) {
  const active = new Set();
  let nextBird = ctx.currentTime + between(.5,2);
  let nextCricket = ctx.currentTime + between(.2,1);
  let disposed = false;

  // Schedule one complete phrase on the audio clock, including silent gaps.
  // No timers or oscillators run between phrases.
  function phrase(time,panValue,volume,hz,notes,gap) {
    const voice=ctx.createOscillator(), env=ctx.createGain(), pan=ctx.createStereoPanner();
    pan.pan.value=panValue;
    env.gain.value=0;
    voice.connect(env).connect(pan).connect(output);
    let t=time;
    for(const [start,peak,end,duration] of notes) {
      voice.frequency.setValueAtTime(start*hz,t);
      voice.frequency.exponentialRampToValueAtTime(peak*hz,t+duration*.46);
      voice.frequency.exponentialRampToValueAtTime(end*hz,t+duration);
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(volume*between(.72,1),t+duration*.18);
      env.gain.linearRampToValueAtTime(volume*.48,t+duration*.57);
      env.gain.linearRampToValueAtTime(0,t+duration);
      t+=duration+gap;
    }
    active.add(voice);
    voice.onended=()=>{
      active.delete(voice);
      voice.disconnect();
      env.disconnect();
      pan.disconnect();
    };
    voice.start(time);
    voice.stop(t);
  }
  return {
    update({night=0,park=0,parkPan=0}) {
      if(disposed)return;
      const now=ctx.currentTime;
      if(night<.94 && now>=nextBird) {
        const pan=park*parkPan+(1-park)*between(-.85,.85);
        phrase(now,pan,(.023+.011*park)*(1-night),between(1440,2170),
          calls[Math.floor(Math.random()*calls.length)],between(.03,.09));
        nextBird=now+between(6,12)*(1-.65*park);
      }
      if(night>.12 && now>=nextCricket) {
        const count=Math.random()<.5?4:5;
        const pulses=Array(count).fill([1,1.012,.985,.019]);
        phrase(now,between(-.88,.88),(.006+.008*park)*night,between(3370,4120),pulses,.015);
        nextCricket=now+between(1.1,2.8)*(1-.55*park);
      }
    },
    dispose() {
      disposed=true;
      for(const voice of active)voice.stop();
      active.clear();
    },
  };
}
