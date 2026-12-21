import {normalizeMovieSource} from "./cinemaMovie.js";
// Each projector stores its position at the last transport change.
export function createCinemaSession(now=Date.now){
  const seats=new Map();
  const screens=Array.from({length:5},()=>({url:"",kind:"video",title:"",position:0,playing:true,at:now()}));
  const positionAt=(screen,time)=>screen.position+(screen.playing?Math.max(0,time-screen.at)/1000:0);
  function snapshot(){
    const time=now();
    return {seats:Object.fromEntries(seats),screens:screens.map(s=>({url:s.url,title:s.title,kind:s.kind,playing:s.playing,position:positionAt(s,time)}))};
  }
  function release(player){
    for(const [key,owner] of seats)if(owner===player)return seats.delete(key);
    return false;
  }
  function action(player,{type,screen,seat,url,title="",position}){
    if(type==="stand"){release(player);return;}
    if(!Number.isInteger(screen)||screen<0||screen>=screens.length)return "Choose a screen.";
    if(type==="sit"){
      if(typeof seat!=="string"||!/^[0-2]-[A-D][1-6]$/.test(seat)||Number(seat[0])!==screen)return "Choose a seat in this auditorium.";
      if(seats.has(seat)&&seats.get(seat)!==player)return "Someone is already sitting there.";
      release(player);seats.set(seat,player);return;
    }
    const projector=screens[screen],time=now();
    if(type==="load"){
      if(typeof url!=="string"||url.length>2000)return "Enter a valid movie link.";
      url=url.trim();
      if(typeof title!=="string" || title.length>120 || /[\u0000-\u001F\u007F]/.test(title))return "Use a movie title of up to 120 characters.";
      let source={url:"",kind:"video"};
      if(url){
        try{source=normalizeMovieSource(url);}catch(err){return err.message;}
      }
      Object.assign(projector,{...source,title:url?title.trim():"",position:0,at:time,playing:true});return;
    }
    if(!["play","pause","seek"].includes(type))return "Unknown cinema control.";
    if(type==="seek"&&(!Number.isFinite(position)||position<0||position>86400))return "Choose a valid movie position.";
    projector.position=type==="seek"?position:positionAt(projector,time);
    projector.at=time;
    if(type!=="seek")projector.playing=type==="play";
  }
  return {action,snapshot,release};
}

export function receiveCinema(snapshot){
  const receivedAt=performance.now();
  return {...snapshot,screens:snapshot.screens.map(screen=>({...screen,receivedAt}))};
}
