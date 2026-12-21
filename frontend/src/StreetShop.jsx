import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";

import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Object3D, SRGBColorSpace } from "three";
import { products } from "./catalog.js";
import { PlaneGeometry } from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

const stone = "#ece1ca";
const trim = "#bca885";
const wood = "#a47c57";
const ink = "#2e383a";
const brass = "#c3a15e";
export const displayPositions = [{x:-1.6, z:-1}, {x:1.6, z:-1}];

export function shopRoofHeight(kind) {
  return kind === "mall" ? 5.55 : 3.9;
}

// Static parts share geometry and material, including repeated stock and facade trim.
function Parts({ shape, parts, preview }) {
  const mesh = useRef(null);
  useLayoutEffect(() => {
    const matrix = new Object3D();
    const color = new Color();
    parts.forEach(({ position, size, rotation, tint }, i) => {
      matrix.position.set(...position);
      matrix.scale.set(...size);
      matrix.rotation.set(...rotation);
      matrix.updateMatrix();
      mesh.current.setMatrixAt(i, matrix.matrix);
      mesh.current.setColorAt(i, color.set(tint.hex ?? tint));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [parts]);
  // Recolor only the merchandise instances, keeping shared geometry and colliders intact.
  const dyeable = useMemo(() => parts.flatMap(({tint}, index) =>
    tint.productId ? [{index, tint}] : []), [parts]);
  useLayoutEffect(() => {
    if (!dyeable.length) return;
    const color = new Color();
    for (const {index, tint} of dyeable) {
      mesh.current.setColorAt(index, color.set(preview?.id === tint.productId ? preview.hex : tint.hex));
    }
    mesh.current.instanceColor.needsUpdate = true;
  }, [preview, dyeable]);

  return <instancedMesh ref={mesh} args={[undefined, undefined, parts.length]} castShadow receiveShadow>
    {shape === "box" && <boxGeometry/>}
    {shape === "round" && <cylinderGeometry args={[.5,.5,1,12]}/>}
    {shape === "fruit" && <icosahedronGeometry args={[.5,1]}/>}
    <meshStandardMaterial flatShading roughness={.79}/>
  </instancedMesh>;
}

function paintSign(ctx,text,width,height,color,serif,left=0,top=0) {
  ctx.fillStyle = color ?? "#ffefcf";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = (serif ? "bold " : "600 ") + Math.floor(height * .76)
    + "px " + (serif ? "Georgia,serif" : "Arial,sans-serif");
  ctx.fillText(text,left+width/2,top+height*.54,width*.94);
}

export function Sign({ text, position, width, height, color = "#ffefcf", serif = false }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    // Keep shop fasciae sharp while small price tags and gate numbers take
    // proportionally less memory to upload on their first visible frame.
    canvas.width = Math.min(1024, Math.max(128, Math.ceil(width*256)));
    canvas.height = Math.max(1, Math.round(canvas.width * height / width));
    paintSign(canvas.getContext("2d"),text,canvas.width,canvas.height,color,serif);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [text,width,height,color,serif]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <mesh position={position}>
    <planeGeometry args={[width,height]}/>
    <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false}/>
  </mesh>;
}

// Fixed lettering shares one texture and one draw per district.
export function StaticSigns({signs}) {
  const {geometry,texture} = useMemo(()=>{
    const canvas = document.createElement("canvas");
    const cellWidth = 512;
    const heights = signs.map(s=>Math.round(cellWidth*s.height/s.width));
    const rowHeight = Math.max(...heights)+8;
    canvas.width = 2*cellWidth;
    canvas.height = Math.ceil(signs.length/2)*rowHeight;
    const ctx = canvas.getContext("2d"), positions=[], uvs=[], indices=[];
    signs.forEach(({text,position:[x,y,z],width,height,facing=1,color,serif},i)=>{
      const left=i%2*cellWidth, top=Math.floor(i/2)*rowHeight+4;
      paintSign(ctx,text,cellWidth,heights[i],color,serif,left,top);
      const half=width*facing/2;
      positions.push(x-half,y-height/2,z,x+half,y-height/2,z,x+half,y+height/2,z,x-half,y+height/2,z);
      const u0=left/canvas.width,u1=(left+cellWidth)/canvas.width;
      const v0=1-(top+heights[i])/canvas.height,v1=1-top/canvas.height;
      uvs.push(u0,v0,u1,v0,u1,v1,u0,v1);
      indices.push(4*i,4*i+1,4*i+2,4*i,4*i+2,4*i+3);
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
    geometry.setAttribute("uv",new Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return {geometry,texture};
  },[signs]);
  useEffect(()=>()=>{geometry.dispose();texture.dispose();},[geometry,texture]);
  return <mesh geometry={geometry}>
    <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false}/>
  </mesh>;
}

function buildShop(shop) {
  const shapes = {box: [], round: [], fruit: []};
  const solids = [];
  function add(shape, position, size, tint, rotation = [0,0,0]) {
    shapes[shape].push({position,size,tint,rotation});
  }
  const box = (pos,size,color,rotation) => add("box",pos,size,color,rotation);
  const round = (pos,size,color,rotation) => add("round",pos,size,color,rotation);
  const fruit = (pos,size,color) => add("fruit",pos,size,color);
  function solid(pos,size,color) {
    box(pos,size,color);
    solids.push({position:pos, half:size.map(value=>value/2)});
  }

  const mall = shop.kind === "mall";
  const tall = shopRoofHeight(shop.kind);
  // World supplies the common ground collider. Finish floors just above pavement.
  box([0,.063,0], [7.88,.078,5.94], mall ? "#d2c4af" : "#d9c5a9");
  solid([-3.91,tall/2,0],[.18,tall,6],stone);
  solid([3.91,tall/2,0],[.18,tall,6],stone);
  solid([0,tall/2,-2.92],[7.84,tall,.16],stone);
  solid([0,tall,0],[8.1,.20,6.1],shop.color);
  solid([0,tall+.15,0],[8.21,.10,6.17],trim);

  for (const side of [-1,1]) {
    const x = side * 2.53;
    box([x,.36,2.95],[2.96,.49,.16],shop.color);
    box([x,.63,2.97],[3.03,.065,.23],trim);
    box([x,1.82,2.92],[.065,2.4,.11],shop.color);
    for (const post of [1.04,3.91]) {
      box([side*post,1.62,2.95],[.13,3.04,.20],shop.color);
    }
    solids.push({position:[x,1.54,2.95],half:[1.48,1.54,.08]});
  }
  solid([0,3.40,2.94],[8,.70,.24],shop.color);
  box([0,3.00,3.02],[8.06,.07,.24],trim);

  if (shop.kind === "clothing" || shop.kind === "grocery") {
    for (const side of [-1,1]) {
      for (let i=0;i<7;i++) {
        const x = side*2.51 + (i-3)*.425;
        const stripe = i%2 === 0 ? shop.color : "#f3e7cf";
        box([x,2.87,3.24],[.428,.065,.70],stripe,[.21,0,0]);
        box([x,2.73,3.57],[.428,.14,.055],stripe);
      }
    }
  } else {
    // Metal marquee projects beyond the door; its underside clears the avatar.
    box([0,2.96,3.29],[5.83,.10,.82],shop.kind === "electronics" ? ink : brass);
    box([0,2.95,3.71],[5.85,.08,.045],stone);
  }
  if (mall) {
    box([0,4.60,2.91],[7.85,1.62,.17],"#879d9c");
    for(let i=-3;i<=3;i++) box([i*1.10,4.60,3.01],[.12,1.66,.13],stone);
    box([0,5.34,3.02],[8.14,.17,.20],stone);
    for(const side of [-1,1]) {
      box([side*3.86,2.80,3.05],[.25,5.5,.23],trim);
      box([side*3.86,.37,3.11],[.42,.54,.34],stone);
    }
  }

  // Rear shelving and lit soffits let shoppers read the interior from the pavement.
  const shelfColor = shop.kind === "electronics" ? "#687b7b" : wood;
  for (const y of [1.15,1.95]) box([0,y,-2.60],[6.38,.075,.51],shelfColor);
  box([0,2.93,-2.66],[6.56,.10,.58],shop.color);
  solids.push({position:[0,1.03,-2.62],half:[3.22,1.03,.27]});
  for(const x of [-2.6,0,2.6]) {
    box([x,3.62,.4],[.055,.44,.055],ink);
    round([x,3.37,.4],[.44,.12,.44],brass);
    round([x,3.30,.4],[.37,.025,.37],"#fff2cf");
  }

  if (shop.kind === "clothing") {
    box([-1.6,1.4,-1.66],[1.42,2.5,.09],brass);
    box([-1.6,1.4,-1.60],[1.31,2.38,.025],"#a9c2bc");
    box([-1.6,.17,-1.64],[1.55,.15,.45],wood);
  }
  displayPositions.forEach(({x,z}, index) => {
    solid([x,.51,z],[1.38,.80,.75],shop.kind === "electronics" ? ink : shelfColor);
    box([x,.94,z],[1.51,.08,.86],stone);
    box([x,.68,z+.383],[1.06,.22,.025],shop.color);
    addProduct(shop.kind,index,x,z,{box,round,fruit},products[shop.items[index]]);
  });
  for (let level=0;level<2;level++) {
    for (let i=0;i<9;i++) {
      const x=-2.87+i*.71, y=1.19+level*.8, z=-2.57;
      if (shop.kind === "clothing") {
        for (let n=0;n<3;n++) box([x,y+.034+n*.064,z],[.47,.059,.31],["#899d8e","#c6826e","#dfc9a8"][(i+n)%3]);
      } else if (shop.kind === "grocery") {
        round([x,y+.14,z],[.24,.28,.24],i%2 ? "#bf8d59" : "#8e9f78");
        round([x,y+.289,z],[.244,.032,.244],brass);
      } else {
        box([x,y+.19,z],[.36,.38,.23],i%2 ? "#807f76" : "#a6b3af");
        box([x,y+.20,z+.12],[.18,.15,.015],shop.color);
      }
    }
  }
  return {shapes,solids};
}


function addProduct(kind, index, x, z, {box,round,fruit}, product) {
  const dye = product.colors && {productId: product.id, hex: product.colors.find(color => color.name === product.defaultColor).hex};
  const surface = .98;
  const block = (dx,dy,dz,size,color,rotation) => box([x+dx,surface+dy,z+dz],size,color,rotation);
  const disc = (dx,dy,dz,size,color,rotation) => round([x+dx,surface+dy,z+dz],size,color,rotation);
  const bulb = (dx,dy,dz,size,color) => fruit([x+dx,surface+dy,z+dz],size,color);
  if (kind === "clothing") {
    if (index === 0) {
      // Small dress form presents the tee upright, facing the aisle.
      disc(0,.035,0,[.42,.07,.30],brass);
      disc(0,.31,0,[.045,.56,.045],brass);
      bulb(0,.83,0,[.15,.25,.15],wood);
      block(0,.51,0,[.42,.57,.20],dye);
      for (const side of [-1,1]) {
        block(side*.245,.685,0,[.17,.26,.2],dye,[0,0,side*.75]);
      }
      block(0,.765,.096,[.16,.06,.019],dye);
    } else {
      block(0,.285,0,[.48,.55,.19],dye);
      for(const side of [-1,1]) block(side*.115,.636,0,[.037,.18,.045],wood);
      block(0,.72,0,[.26,.04,.045],wood);
      block(0,.30,.10,[.20,.16,.018],dye);
    }
  } else if (kind === "electronics") {
    if (index === 0) {
      disc(0,.02,0,[.38,.04,.26],ink);
      disc(0,.27,0,[.036,.50,.036],ink);
      for(let step=0;step<8;step++) {
        const angle=(step+.5)*Math.PI/8;
        block(.24*Math.cos(angle),.36+.24*Math.sin(angle),0,[.11,.044,.085],dye,[0,0,angle+Math.PI/2]);
      }
      for(const side of [-1,1]) {
        bulb(side*.23,.295,0,[.15,.24,.20],dye);
        bulb(side*.19,.295,0,[.1,.18,.17],ink);
      }
    } else {
      block(0,.25,0,[.56,.50,.28],"#737d76");
      block(0,.26,.15,[.51,.40,.025],ink);
      for(const side of [-1,1]) disc(side*.125,.26,.17,[.19,.022,.19],"#505856",[Math.PI/2,0,0]);
    }
  } else if (kind === "grocery") {
    if (index === 0) {
      block(0,.048,0,[.76,.09,.48],wood);
      for(const dx of [-.23,0,.23]) {
        for(const dz of [-.12,.10]) {
          bulb(dx,.17,dz,[.225,.21,.23],dz>0 ? "#b24f3b":"#c86848");
          block(dx,.277,dz,[.02,.055,.018],"#6d6240",[0,0,-.25]);
        }
      }
      for(const side of [-1,1]) block(0,.11,side*.235,[.76,.07,.035],wood);
    } else {
      block(0,.032,0,[.76,.055,.45],wood);
      bulb(0,.19,0,[.67,.36,.39],"#c99457");
      for(const dx of [-.16,0,.16]) block(dx,.342,.023,[.035,.015,.16],"#e8cba1",[0,.35,0]);
    }
  } else if (index === 0) {
    disc(0,.045,0,[.27,.09,.27],"#ad7443");
    bulb(0,.26,0,[.48,.50,.48],"#bc884f");
    disc(0,.54,0,[.20,.23,.20],"#bc884f");
    disc(0,.665,0,[.23,.04,.23],"#c19565");
    disc(0,.688,0,[.16,.008,.16],"#76583e");
  } else {
    for(let i=0;i<2;i++) {
      block(.04*i,.06+.11*i,0,[.45,.08,.51],"#ded7bf");
      block(.04*i,.115+.11*i,0,[.47,.03,.52],"#768a78");
      block(-.196+.04*i,.072+.11*i,0,[.025,.11,.52],"#657769");
    }
    block(.16,.241,0,[.03,.008,.52],trim);
  }
}

export function ToteDisplay({preview}){
  const parts=useMemo(()=>{
    const boxes=[];
    addProduct("clothing",1,0,0,{box:(position,size,tint,rotation=[0,0,0])=>boxes.push({position,size,tint,rotation})},products["indigo-tote"]);
    return boxes;
  },[]);
  return <Parts shape="box" parts={parts} preview={preview}/>;
}

export function MirrorGlass({position=[-1.6,1.4,-1.58],yaw=0}) {
  const surface = useMemo(()=>{
    const mirror = new Reflector(new PlaneGeometry(1.31,2.38), {
      color:0xd6ddd5, textureWidth:256, textureHeight:512, clipBias:.003, multisample:0
    });
    // A reflection is a second render of the city. Reuse the last mirror
    // texture between captures while the player camera runs at full speed.
    const capture=mirror.onBeforeRender;
    const interval=1000/24;
    let nextCapture=0;
    mirror.onBeforeRender=function(...args){
      const now=performance.now();
      if(now<nextCapture)return;
      nextCapture=now+interval-(now-nextCapture)%interval;
      capture.apply(this,args);
    };
    return mirror;
  },[]);
  useEffect(()=>()=>{surface.geometry.dispose(); surface.dispose();},[surface]);
  return <primitive object={surface} position={position} rotation-y={yaw}/>;
}

export default function StreetShop({shop, preview, mirrorActive}) {
  const {shapes,solids} = useMemo(() => buildShop(shop), [shop]);
  return <group name={shop.name}>
    {Object.entries(shapes).map(([shape,parts]) => parts.length > 0 &&
      <Parts key={shape} shape={shape} parts={parts} preview={preview}/>)}
    <RigidBody type="fixed" colliders={false}>
      {solids.map(({position,half},i) => <CuboidCollider key={i} position={position} args={half}/>)}
    </RigidBody>
    {[-1,1].map(side =>
      <mesh key={side} position={[side*2.53,1.85,2.94]}>
        <boxGeometry args={[2.84,2.38,.022]}/>
        <meshStandardMaterial color="#afcbd0" transparent opacity={.18} depthWrite={false} roughness={.2}/>
      </mesh>)}
    <Sign text={shop.name.toUpperCase()} position={[0,3.40,3.071]} width={6.55} height={.48}
      serif={shop.kind === "clothing" || shop.kind === "mall"}/>
    {shop.kind === "clothing" && <Sign text="FITTING MIRROR" position={[-1.6,2.46,-1.57]} width={1.16} height={.15} color={ink}/>}
    {shop.kind === "clothing" && mirrorActive && <MirrorGlass/>}
    {shop.items.map((id,i) => {
      const {x,z} = displayPositions[i];
      return <Sign key={id} text={products[id].name} position={[x,.68,z+.398]} width={1.02} height={.16}/>;
    })}
  </group>;
}
