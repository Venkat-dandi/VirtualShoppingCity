export const fullRack = [1,2,3,4,5,6,7,8,9,10];
const mark = n => n === 10 ? "X" : n === 0 ? "–" : String(n);

// Parse only accepted rolls. Bonuses look ahead within this player's history,
// even if the next frame is incomplete. Empty frames have a pending total.
export function scorecard(rolls) {
  const frames = Array.from({length:10},()=>({marks:[],total:null}));
  let cursor=0, score=0;
  for(let i=0;i<10;i++){
    const [a,b,c] = rolls.slice(cursor,cursor+3);
    const frame=i+1, last=frame===10;
    const strike=a===10, spare=!strike && a+b===10;
    const size=last && (strike || spare) ? 3 : !last && strike ? 1 : 2;
    const accepted=rolls.slice(cursor,cursor+size);
    const marks=accepted.map(mark);
    if(spare) marks[1]="/";
    if(last && strike && b!==10 && b+c===10) marks[2]="/";
    frames[i].marks=marks;
    if(accepted.length<size) return {frames,score,frame,delivery:accepted.length+1,finished:false};
    const count=strike || spare ? 3 : 2;
    if(cursor+count<=rolls.length){
      score+=rolls.slice(cursor,cursor+count).reduce((s,n)=>s+n,0);
      frames[i].total=score;
    }
    cursor+=size;
  }
  return {frames,score,frame:10,delivery:frames[9].marks.length,finished:true};
}

export function newMatch(names) {
  if(!names.length || names.length>4) throw new Error("Choose 1–4 players.");
  return {players:names.map(name=>({name,rolls:[]})),turn:0,rack:[...fullRack],finished:false,seq:0};
}

export function deliver(match, standing) {
  if(match.finished || !standing.every(n=>match.rack.includes(n)) || new Set(standing).size!==standing.length)
    throw new Error("Invalid delivery.");
  const {turn,rack}=match;
  const players=match.players.slice();
  const {name,rolls}=players[turn];
  const before=scorecard(rolls);
  const updated=[...rolls,rack.length-standing.length];
  players[turn]={name,rolls:updated};
  const after=scorecard(updated);
  const advance=after.finished || after.frame!==before.frame;
  const finished=after.finished && turn===players.length-1;
  return {
    players,finished,seq:match.seq+1,
    turn:advance && !finished ? (turn+1)%players.length : turn,
    rack:finished || (!advance && standing.length) ? [...standing] : [...fullRack]
  };
}
