import React,{useEffect,useMemo,useRef,useState} from "react";
import {useFrame} from "@react-three/fiber";
import {CanvasTexture,SRGBColorSpace} from "three";

const font="600 28px system-ui, sans-serif", maxWidth=435;

function messageLines(ctx,text){
  const lines=[];
  let line="";
  for(const word of text.trim().split(/\s+/u)){
    const candidate=line ? line+" "+word : word;
    if(ctx.measureText(candidate).width<=maxWidth){line=candidate;continue;}
    if(line)lines.push(line);
    line="";
    for(const char of word){
      if(line && ctx.measureText(line+char).width>maxWidth){lines.push(line);line="";}
      line+=char;
    }
  }
  if(line)lines.push(line);
  // The chat panel retains the full message when an overhead preview spans four lines.
  if(lines.length>4){
    const last=Array.from(lines[3]);
    while(last.length && ctx.measureText(last.join("")+"…").width>maxWidth)last.pop();
    return [...lines.slice(0,3),last.join("")+"…"];
  }
  return lines;
}

function bubbleTexture(text){
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  ctx.font=font;
  const lines=messageLines(ctx,text);
  canvas.width=Math.ceil(Math.max(35,...lines.map(line=>ctx.measureText(line).width)))+38;
  const bodyHeight=lines.length*35+18;
  canvas.height=bodyHeight+12;
  const mid=canvas.width/2;
  ctx.fillStyle="#fff6dc";ctx.strokeStyle="#315a50";ctx.lineWidth=3;
  ctx.beginPath();ctx.roundRect(2,2,canvas.width-4,bodyHeight-3,13);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(mid-9,bodyHeight-3);ctx.lineTo(mid,bodyHeight+9);
  ctx.lineTo(mid+9,bodyHeight-3);ctx.fill();ctx.stroke();
  ctx.fillStyle="#143d35";ctx.textBaseline="middle";ctx.textAlign="center";ctx.font=font;
  lines.forEach((line,i)=>ctx.fillText(line,mid,27+35*i));
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  return texture;
}

export default function ChatBubble({session,playerId,height=2.05}){
  const [message,setMessage]=useState(null),last=useRef(null),sprite=useRef(null);
  useFrame(()=>{
    const room=session?.current;
    const id=playerId??room?.selfId;
    const bubbles=room?.chatBubbles;
    let next=bubbles?.get(id)??null;
    const now=performance.now();
    if(next && now>=next.expires){bubbles.delete(id);next=null;}
    if(last.current!==next){last.current=next;setMessage(next);}
    if(sprite.current && next)sprite.current.material.opacity=Math.min(1,(next.expires-now)/400);
  });
  const texture=useMemo(()=>message?bubbleTexture(message.text):null,[message]);
  useEffect(()=>()=>texture?.dispose(),[texture]);
  if(!texture)return null;
  return <sprite ref={sprite} name="Street chat bubble" center={[.5,0]} position-y={height}
    scale={[texture.image.width/175,texture.image.height/175,1]}>
    <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false}/>
  </sprite>;
}
