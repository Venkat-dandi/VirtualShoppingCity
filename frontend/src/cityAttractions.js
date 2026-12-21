export const attractions = [
  {id:"clockwork", name:"Clockwork Run", x:-16, z:-24.5, color:"#ad593d", hint:"Cross the four numbered gates in order. Return to gate 1 to race your best time."},
  {id:"chimes", name:"Chime Garden", x:6.15, z:-49.5, color:"#39867c", hint:"Walk across the brass note pads. Follow the lit notes to play a tune."},
  {id:"stars", name:"Star Court", x:26.65, z:-74.5, color:"#555580", hint:"Wave beside the brass orrery to set its planets in motion."}
];

// Coordinates relative to the centre of each plot. The painted targets and
// their triggers share these positions.
export const gates = [[0, 4.2], [-2.35, -.4], [1.85, -4.8], [2.5, 1.7]];
export const notes = [
  {name:"C", hz:261.63, x:-2.7, z:2.9, color:"#c46c47"},
  {name:"D", hz:293.66, x:-2.65, z:-.6, color:"#c49a47"},
  {name:"E", hz:329.63, x:0, z:-2.9, color:"#788951"},
  {name:"G", hz:392.00, x:2.65, z:-.6, color:"#4b9795"},
  {name:"A", hz:440.00, x:2.7, z:2.9, color:"#757b9b"}
];
export const tunes = [[0, 2, 3, 4], [4, 3, 1, 0], [1, 2, 4, 3]];

export function createAttractionState() {
  return {nextGate:0, gateContact:-1, seconds:0, best:null, noteContact:-1, noteIndex:0, tune:0};
}

export function stepRace(state, x, z, dt) {
  if (Math.abs(x) > 5.5 || Math.abs(z) > 8.5) {
    const racing = state.nextGate > 0;
    state.nextGate = 0;
    state.gateContact = -1;
    return racing ? "Clockwork Run paused. Cross gate 1 to start again." : null;
  }
  if (state.nextGate) state.seconds += dt;
  const gate = gates.findIndex(([gx,gz]) => Math.abs(x-gx) <= .85 && Math.abs(z-gz) <= .63);
  if (state.gateContact === gate) return null;
  state.gateContact = gate;
  if (gate < 0) return null;
  if (gate !== state.nextGate) return `Find gate ${state.nextGate + 1}.`;
  if (gate === 0) state.seconds = 0;
  state.nextGate++;
  if (state.nextGate < gates.length) return gate === 0
    ? "Clockwork Run started! Head for gate 2."
    : `Gate ${gate + 1}! Next is gate ${state.nextGate + 1}.`;
  state.best = Math.min(state.best ?? Infinity, state.seconds);
  state.nextGate = 0;
  return `Finish! ${state.seconds.toFixed(1)} s · Best ${state.best.toFixed(1)} s`;
}

export function stepChimes(state, x, z) {
  if (Math.abs(x) > 5.5 || Math.abs(z) > 8.5) {
    state.noteContact = -1;
    state.noteIndex = 0;
    return null;
  }
  const note = notes.findIndex(p => (x-p.x)**2 + (z-p.z)**2 <= .82**2);
  if (state.noteContact === note) return null;
  state.noteContact = note;
  if (note < 0) return null;
  const tune = tunes[state.tune];
  state.noteIndex = tune[state.noteIndex] === note ? state.noteIndex + 1 : Number(note === tune[0]);
  if (state.noteIndex === tune.length) {
    state.noteIndex = 0;
    state.tune = (state.tune + 1) % tunes.length;
    return {note, notice:`Melody complete! Next tune starts on ${notes[tunes[state.tune][0]].name}.`};
  }
  return {note, notice:`${notes[note].name} ♪   Next note: ${notes[tune[state.noteIndex]].name}`};
}
