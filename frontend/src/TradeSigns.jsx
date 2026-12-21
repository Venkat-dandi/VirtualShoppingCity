import React,{useEffect,useMemo} from "react";
import {BoxGeometry,CylinderGeometry,IcosahedronGeometry,TorusGeometry,ConeGeometry,Color,Float32BufferAttribute} from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {arcades} from "./arcades.js";

// Bake the hanging trade emblems into one vertex-coloured mesh for the whole block.
function makeEmblems(){
  const pieces=[];
  for(const s of arcades){
    const place=(g,xyz,scale,shade,rot=0)=>{
      if(g.index) {const full=g;g=full.toNonIndexed();full.dispose();}
      g.scale(...scale);g.rotateZ(rot);g.translate(...xyz);
      if(s.facing<0)g.rotateY(Math.PI);
      g.translate(s.x,3.74,s.z);
      g.deleteAttribute("uv");
      const c=new Color(shade), n=g.getAttribute("position").count, rgb=new Float32Array(n*3);
      for(let i=0;i<n;i++)c.toArray(rgb,i*3);
      g.setAttribute("color",new Float32BufferAttribute(rgb,3));pieces.push(g);
    };
    const z=3.23, jade="#577c6d",gold="#e4b968",pink="#cf7690",ivory="#fff1ce",blue="#7189ad";
    const box=(x,y,w,h,color,angle=0)=>place(new BoxGeometry(),[x,y,z],[w,h,.19],color,angle);
    const gem=(x,y,w,h,color,angle=0)=>place(new IcosahedronGeometry(1,1),[x,y,z],[w,h,.17],color,angle);
    const ring=(x,y,r,t,color)=>place(new TorusGeometry(r,t,6,24),[x,y,z],[1,1,1],color);
    switch(s.id){
      case "masala-chai": case "moon-cup":
        place(new CylinderGeometry(.36,.24,.42,14),[0,0,z],[1,1,1],s.id==="masala-chai"?gold:blue);
        ring(.37,.03,.16,.04,ivory);box(0,-.27,1,.074,ivory);break;
      case "city-poems":case "street-print":
        for(let i=0;i<3;i++){box((i%2)*.1,i*.14-.12,.95,.12,[pink,ivory,jade][i],(i-1)*.08);}
        break;
      case "fern-pot":
        place(new ConeGeometry(.28,.40,8),[0,-.15,z],[1,-1,1],gold);
        for(let i=-2;i<=2;i++)gem(i*.13,.22-Math.abs(i)*.03,.08,.31,jade,-i*.38);
        break;
      case "honey-roll":
        gem(0,0,.56,.32,gold);for(let i=-1;i<=1;i++)place(new BoxGeometry(),[i*.23,.07,z+.13],[.047,.29,.1],ivory,-.31);break;
      case "jazz-record":case "sky-chart":case "comet-pin":
        ring(0,0,.37,.09,s.id==="jazz-record"?"#373344":gold);gem(0,0,.18,.18,pink);
        if(s.id==="comet-pin")box(-.38,-.12,.60,.09,ivory,.42);break;
      case "silk-ribbon":
        gem(-.21,.04,.27,.18,pink,-.42);gem(.21,.04,.27,.18,pink,.42);box(.13,-.20,.1,.42,gold,.31);break;
      default:
        for(const side of [-1,1])place(new ConeGeometry(.30,.83,3),[side*.25,.03,z],[1,1,.45],side<0?ivory:gold,side*-.82);
    }
  }
  const mesh=mergeGeometries(pieces);pieces.forEach(g=>g.dispose());return mesh;
}
export default function TradeSigns(){
  const geometry=useMemo(makeEmblems,[]);useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry}><meshStandardMaterial vertexColors flatShading/></mesh>;
}
