export const cinemaSeats=Array.from({length:72},(_,i)=>{
  const room=Math.floor(i/24), row=Math.floor(i%24/6), column=i%6;
  const label=String.fromCharCode(65+row)+(column+1);
  return {id:room+"-"+label,label,room,row,column,x:(room-1)*14+[-4.5,-3.3,-2.1,2.1,3.3,4.5][column],y:.46,z:-3+row*2};
});

export const cinemaProgrammes=["After the Last Train","Tidal Light","Orbital Dawn"];

export function cinemaTime(screen,now=performance.now()){
  return (screen?.position??0)+(screen?.playing?Math.max(0,now-(screen.receivedAt??now))/1000:0);
}

const durations=new Map();
export function rememberDuration(room,url,seconds){
  if(url && Number.isFinite(seconds) && seconds>0)durations.set(room,{url,seconds});
}
export function filmDuration(room,url){
  if(!url)return 120;
  const known=durations.get(room);
  return known?.url===url?known.seconds:null;
}
