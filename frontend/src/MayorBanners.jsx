import React,{useEffect,useMemo} from "react";
import {useLoader} from "@react-three/fiber";
import {CanvasTexture,ImageLoader,SRGBColorSpace} from "three";
import portraitUrl from "./assets/mayor-venkat.jpg";
import coMayorUrl from "./assets/co-mayor-venkatesh.jpg";
import sheriffUrl from "./assets/city-sheriff.jpg";

const width=6.8,height=2.94;

const mayor={first:"Venkat",last:"Dandi",office:"Mayor of the City",background:"#153f41",panel:"#173639",lines:"#3d6261"};
const coMayor={first:"Venkatesh",last:"Bhat",office:"Co-Mayor of the City",background:"#203653",panel:"#1b2c43",lines:"#49617a"};
const sheriff={first:"Shriram",last:"Kekan",office:"City Sheriff",background:"#453029",panel:"#332824",lines:"#77594a"};

function mayorArtwork(portrait,official){
  const canvas=document.createElement("canvas");
  canvas.width=1200;canvas.height=520;
  const g=canvas.getContext("2d");
  const gold="#e3b86c",ivory="#fff2d5";
  g.fillStyle=official.background;g.fillRect(0,0,1200,520);
  g.fillStyle=official.panel;g.fillRect(0,0,443,520);
  g.strokeStyle=official.lines;g.lineWidth=2;
  for(let i=0;i<8;i++){
    g.beginPath();g.arc(1173,518,55+i*21,Math.PI,1.5*Math.PI);g.stroke();
  }
  g.save();
  // Frame the upper body in an arched portrait window.
  g.beginPath();g.moveTo(60,473);g.lineTo(60,229);
  g.arc(225,229,165,Math.PI,2*Math.PI);
  g.lineTo(390,473);g.closePath();g.clip();
  const photoWidth=Math.min(portrait.width,portrait.height*330/410)*(official===sheriff ? .48 : 1);
  const photoHeight=photoWidth*410/330;
  const sx=official===sheriff?portrait.width*.45-photoWidth/2:(portrait.width-photoWidth)/2;
  const sy=official===sheriff?portrait.height*.60-photoHeight*.4:(portrait.height-photoHeight)*.18;
  g.drawImage(portrait,sx,sy,
    photoWidth,photoHeight,60,63,330,410);
  g.restore();
  g.strokeStyle=gold;g.lineWidth=3;
  g.beginPath();g.moveTo(51,475);g.lineTo(51,229);g.arc(225,229,174,Math.PI,2*Math.PI);
  g.lineTo(399,475);g.stroke();
  g.strokeRect(14,14,1172,492);
  g.fillStyle=gold;g.fillRect(491,121,66,4);
  g.fillStyle=ivory;g.font="bold 99px Georgia, serif";
  g.fillText(official.first,484,239);g.fillText(official.last,484,344);
  g.fillStyle=gold;g.font="bold 32px Arial, sans-serif";
  g.fillText(official.office.toUpperCase(),491,416);
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

function Banner({position,rotation,artwork,official=mayor}){
  return <group name={official.first+" "+official.last+" · "+official.office} position={position} rotation-y={rotation}>
    {[-2.76,2.76].map(x=><mesh key={x} position={[x,2.63,0]} castShadow>
      <boxGeometry args={[.14,5.06,.16]}/><meshStandardMaterial color="#394c49"/>
    </mesh>)}
    <mesh position-y={4.42} castShadow>
      <boxGeometry args={[width+.15,height+.15,.17]}/><meshStandardMaterial color="#ac8c59"/>
    </mesh>
    {[0,Math.PI].map(angle=><mesh key={angle} position={[0,4.42,angle?-.09:.09]} rotation-y={angle}>
      <planeGeometry args={[width,height]}/><meshBasicMaterial map={artwork} toneMapped={false}/>
    </mesh>)}
  </group>;
}

export default function MayorBanners(){
  const [portrait,coPortrait,sheriffPortrait]=useLoader(ImageLoader,[portraitUrl,coMayorUrl,sheriffUrl]);
  const artwork=useMemo(()=>mayorArtwork(portrait,mayor),[portrait]);
  const coArtwork=useMemo(()=>mayorArtwork(coPortrait,coMayor),[coPortrait]);
  const sheriffArtwork=useMemo(()=>mayorArtwork(sheriffPortrait,sheriff),[sheriffPortrait]);
  useEffect(()=>()=>{artwork.dispose();coArtwork.dispose();sheriffArtwork.dispose();},[artwork,coArtwork,sheriffArtwork]);
  return <>
    <Banner position={[8,0,15.25]} rotation={Math.PI} artwork={artwork}/>
    <Banner position={[48,0,19.9]} rotation={-Math.PI*.36} artwork={artwork}/>
    <Banner position={[25.2,0,-3.7]} rotation={.07} artwork={coArtwork} official={coMayor}/>
    <Banner position={[-32,0,5.6]} rotation={0} artwork={sheriffArtwork} official={sheriff}/>
    <Banner position={[-93,0,10]} rotation={Math.PI/2} artwork={sheriffArtwork} official={sheriff}/>
  </>;
}
