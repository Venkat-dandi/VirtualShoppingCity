// Layer independent bands of the city's noise buffer. Each drifts through
// speech frequencies at its own cadence, without intelligible dialogue.
export function createCrowd(ctx, output, buffer) {
  const voices = [310, 560, 1190].map((frequency, i) => {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const level = ctx.createGain();
    const stereo = ctx.createStereoPanner();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = .93 + .055 * i;
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 2.5 + i;
    level.gain.value = 0;
    source.connect(filter).connect(level).connect(stereo).connect(output);
    source.start(ctx.currentTime, buffer.duration * i / 3);
    return {source, filter, level, stereo, frequency, offset:(i - 1) * .32,
      amplitude:[.085, .067, .025][i], next:0};
  });

  const tones = new Set();
  let nextClink = 0;
  function clink(time, gain, pan) {
    const pitch = 990 + Math.random() * 290;
    for (const ratio of [1, 1.61]) {
      const tone = ctx.createOscillator();
      const level = ctx.createGain();
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      tone.frequency.value = pitch * ratio;
      level.gain.setValueAtTime(0, time);
      level.gain.linearRampToValueAtTime(.017 * gain / (ratio * ratio), time + .004);
      level.gain.exponentialRampToValueAtTime(.00001, time + .26 / ratio);
      tone.connect(level).connect(stereo).connect(output);
      tones.add(tone);
      tone.onended = () => {
        tones.delete(tone);
        tone.disconnect();
        level.disconnect();
        stereo.disconnect();
      };
      tone.start(time);
      tone.stop(time + .27);
    }
  }

  return {
    update({crowd, cafe, pan}) {
      const now = ctx.currentTime;
      const amount = Math.max(crowd, cafe * .58);
      for (const voice of voices) {
        if (now < voice.next) continue;
        voice.next = now + .13 + Math.random() * .33;
        if (amount > 0) {
          voice.filter.frequency.setTargetAtTime(voice.frequency * (.74 + Math.random() * .58), now, .09);
          voice.stereo.pan.setTargetAtTime(pan * .65 + voice.offset, now, .14);
        }
        voice.level.gain.setTargetAtTime(amount * voice.amplitude * (.47 + Math.random() * .53), now, .12);
      }

      if (cafe < .15) nextClink = 0;
      else if (!nextClink) nextClink = now + 1.5 + Math.random() * 2;
      else if (now >= nextClink) {
        const side = pan * .7 + Math.random() * .5 - .25;
        clink(now, cafe, side);
        if (Math.random() < .52) clink(now + .14, cafe * .54, side);
        nextClink = now + 6 + Math.random() * 9;
      }
    },
    dispose() {
      for (const {source, filter, level, stereo} of voices) {
        source.stop();
        source.disconnect();
        filter.disconnect();
        level.disconnect();
        stereo.disconnect();
      }
      for (const tone of tones) tone.stop();
      tones.clear();
    }
  };
}
