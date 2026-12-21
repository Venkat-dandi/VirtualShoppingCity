// Each occupied vehicle has one spatial audio bus. Its cabin, exhaust and tyres
// all move together when a remote driver passes the listener.
export function createVehicleVoice(audio, output, noise, kind) {
  const bike=kind==="bike";
  const pan=audio.createStereoPanner(), level=audio.createGain();
  level.gain.value=0;
  level.connect(pan).connect(output);
  const engine=audio.createOscillator(), overtone=audio.createOscillator();
  const exhaust=audio.createBiquadFilter(), harmonic=audio.createGain();
  engine.type=bike?"sawtooth":"triangle";
  overtone.type=bike?"triangle":"sawtooth";
  harmonic.gain.value=bike?.26:.18;
  exhaust.type="lowpass";exhaust.Q.value=.7;
  engine.connect(exhaust);overtone.connect(harmonic).connect(exhaust);exhaust.connect(level);

  const hiss=audio.createBiquadFilter(), boost=audio.createGain();
  hiss.type="bandpass";hiss.Q.value=.65;
  boost.gain.value=0;
  noise.connect(hiss).connect(boost).connect(level);
  const reverse=audio.createOscillator(), reverseLevel=audio.createGain();
  reverse.type="sine";reverseLevel.gain.value=0;
  reverse.connect(reverseLevel).connect(level);

  const impact=audio.createBiquadFilter(), impactLevel=audio.createGain();
  impact.type="lowpass";impactLevel.gain.value=0;
  noise.connect(impact).connect(impactLevel).connect(level);
  engine.start();overtone.start();reverse.start();
  let airborne=null;
  function jumpAccent(now, rising) {
    const duration=rising?.16:.24;
    impact.frequency.cancelScheduledValues(now);
    impact.frequency.setValueAtTime(rising?430:1050,now);
    impact.frequency.exponentialRampToValueAtTime(rising?1600:95,now+duration);
    impactLevel.gain.cancelScheduledValues(now);
    impactLevel.gain.setValueAtTime(.001,now);
    impactLevel.gain.exponentialRampToValueAtTime(rising?.65:2.5,now+.015);
    impactLevel.gain.exponentialRampToValueAtTime(.001,now+duration);
  }
  return {
    update(v, spatial, local) {
      const now=audio.currentTime, speed=Math.abs(v.speed);
      const up=v.airborne ?? v.height>.055;
      if(airborne!==null && up!==airborne)jumpAccent(now,up);
      airborne=up;
      const gearSpan=bike?5.6:4.8, base=bike?46:33;
      const pitch=base+(speed%gearSpan)*(bike?9:6)+speed*(bike?2.4:1.7)+(up?11:0);
      engine.frequency.setTargetAtTime(pitch,now,.065);
      overtone.frequency.setTargetAtTime(pitch*(bike?2.02:1.51),now,.065);
      exhaust.frequency.setTargetAtTime((bike?280:165)+speed*24+(v.nitro?300:0),now,.09);
      reverse.frequency.setTargetAtTime((bike?330:240)+speed*24,now,.09);
      reverseLevel.gain.setTargetAtTime(v.speed<-.25?.22:0,now,.045);
      hiss.frequency.setTargetAtTime((bike?2050:1400)+speed*35,now,.12);
      boost.gain.setTargetAtTime(v.nitro?1.15:0,now,v.nitro?.04:.12);
      level.gain.setTargetAtTime(spatial.gain*local*(.09+Math.min(speed,20)*.0025),now,.08);
      pan.pan.setTargetAtTime(spatial.pan,now,.08);
    },
    silence() {
      airborne=null;
      level.gain.setTargetAtTime(0,audio.currentTime,.035);
    },
    dispose() {
      engine.stop();overtone.stop();reverse.stop();
      noise.disconnect(hiss);noise.disconnect(impact);
      for(const node of [engine,overtone,reverse,reverseLevel,harmonic,exhaust,hiss,boost,impact,impactLevel,level,pan])node.disconnect();
    }
  };
}
