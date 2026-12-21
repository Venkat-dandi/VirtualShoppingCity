// One-shot cues share the city's master bus, noise buffer and audio clock.
export function createParkAudio(audio,output,noise){
  let last, arcade, motor;
  const active=new Set();
  function play(from,to,duration,level,delay=0,soft=false,sustain=false){
    const source=soft ? audio.createBufferSource() : audio.createOscillator();
    const tone=soft ? audio.createBiquadFilter() : source;
    if(soft){
      source.buffer=noise;
      source.loop=sustain;
      source.connect(tone);
    }
    const env=audio.createGain(),start=audio.currentTime+delay;
    tone.frequency.setValueAtTime(from,start);
    tone.frequency.exponentialRampToValueAtTime(to,start+duration*.78);
    env.gain.setValueAtTime(0,start);
    env.gain.linearRampToValueAtTime(level,start+.012);
    if(sustain)env.gain.linearRampToValueAtTime(level*.58,start+duration*.95);
    env.gain.exponentialRampToValueAtTime(.0001,start+duration);
    tone.connect(env).connect(output);
    active.add(source);
    source.onended=()=>{
      active.delete(source);
      source.disconnect();
      if(soft)tone.disconnect();
      env.disconnect();
    };
    source.start(start);
    source.stop(start+duration+.01);
  }
  function stopMotor(){
    if(!motor)return;
    motor.source.stop();
    motor.source.disconnect();
    motor.gain.disconnect();
    motor=null;
  }
  function stop(){
    stopMotor();
    for(const s of active)s.stop();
    active.clear();
  }
  // One motor for the local driver. Smooth network speed updates on the audio clock.
  function drive(speed){
    if(!motor){
      const source=audio.createOscillator(),gain=audio.createGain();
      source.type="triangle";
      source.frequency.value=78;
      gain.gain.value=0;
      source.connect(gain).connect(output);
      source.start();
      motor={source,gain};
    }
    motor.source.frequency.setTargetAtTime(78+speed*12,audio.currentTime,.055);
    motor.gain.gain.setTargetAtTime(.009+speed*.0023,audio.currentTime,.06);
  }
  function updateArcade(p){
    const g=p.game, car=g.cars?.[p.seat];
    const count=Math.ceil(g.countdown), score=g.scores ? g.scores[0]+g.scores[1] : 0;
    if(!arcade || arcade.kind!==g.kind || g.time<arcade.time || count>arcade.count){
      stop();
      arcade={kind:g.kind,seq:g.seq,score,count:count ? count+1 : 0,lap:car?.lap,done:g.done};
    }
    if(count!==arcade.count){
      if(count)play(554,554,.16,.047);
      else play(1109,1109,.36,.064);
    }
    if(car && !g.done && !car.finish && !count)drive(Math.abs(car.speed));
    else stopMotor();
    if(g.seq!==arcade.seq){
      switch(g.event){
        case "serve":play(310,930,.15,.08);break;
        case "hit":play(1150,480,.084,.096);play(3400,740,.08,.18,0,true);break;
        case "rail":play(1640,850,.065,.061);break;
        case "shot":play(720,1550,.23,.095,0,true);break;
        case "board":play(154,59,.24,.11);break;
        case "rim":play(850,590,.22,.055);play(2420,870,.1,.11,0,true);break;
        case "return":play(140,82,.17,.066);play(130,75,.14,.037,.135);break;
        case "bump":play(127,42,.23,.14);play(1230,320,.23,.16,0,true);break;
        case "check":play(622,932,.135,.031);break;
      }
    }
    if(score>arcade.score || car?.lap>arcade.lap){
      if(g.kind==="hoops")play(3200,520,.36,.18,0,true);
      play(740,740,.22,.052);
      play(1109,1109,.32,.05,.085);
    }
    if(g.done && !arcade.done)[440,554,659,880].forEach((n,i)=>play(n,n,.39,.049,.086*i));
    Object.assign(arcade,{seq:g.seq,score,count,lap:car?.lap,done:g.done,time:g.time});
  }
  return {
    update(game,pulse){
      if(pulse?.game && !pulse.paused && !pulse.room?.paused)return updateArcade(pulse);
      if(arcade){stop();arcade=null;}
      if(!game){
        if(active.size)stop();
        last=null;
        return;
      }
      const sound=game.sound;
      if(!sound || sound===last)return;
      last=sound;
      switch(sound.type){
        case "roll":{
          // Maple impact, rolling rumble and the seams crossing under the ball.
          const travel=Math.max(.3,Math.min(6,sound.duration));
          play(136,46,.29,.135);
          play(910,180,.2,.22,0,true);
          play(330,195,travel,.26,0,true,true);
          for(let i=1;i<8;i++)play(95,52,.096,.022,i*travel/8);
          break;
        }
        case "pins":
          if(!sound.count){play(85,42,.38,.1);break;}
          play(153,55,.23,.12);
          for(let i=0;i<Math.min(sound.count,10);i++){
            const delay=.034*i+.011*(i%3);
            play(470+(i*179)%350,250,.19,.055,delay);
            play(4100,680,.245,.15,delay,true);
          }
          break;
        case "gutter":
          for(let i=0;i<5;i++){
            play(380-i*35,110,.125,.052,i*.078);
            play(2100,310,.16,.14,i*.078,true);
          }
          break;
        case "return":
          play(175,445,.68,.195,0,true,true);
          play(62,108,.64,.032);
          play(160,72,.26,.12,.65);
          play(1100,290,.25,.18,.65,true);
          break;
        case "boost":
          play(190,690,.31,.055,.03);
          play(80,142,.27,.11);
          break;
        case "bounce":
          play(96,162,.24,.075);
          play(620,120,.14,.18,0,true);
          break;
        case "miss":play(244,112,.25,.055);break;
        case "checkpoint":
          play(660,660,.13,.05);
          play(988,988,.24,.042,.07);
          break;
        case "warning":
          for(const delay of [0,.16])play(480,360,.14,.062,delay);
          break;
        case "dunk":
          play(195,58,.26,.16);
          play(2360,420,.34,.2,.045,true);
          play(784,1175,.27,.033,.11);
          break;
        case "foam":
          play(1300,105,.6,.29,0,true);
          play(84,49,.32,.11);
          break;
        case "finish":
          [523,659,784,1047].forEach((n,i)=>play(n,n,.37,.055,.086*i));
          break;
      }
    },
    dispose:stop
  };
}
