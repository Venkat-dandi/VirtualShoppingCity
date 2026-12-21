import MallFixtures from "./MallFixtures.jsx";
﻿import React,{Suspense,useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {useFrame,useLoader} from "@react-three/fiber";
import {RigidBody} from "@react-three/rapier";
import {DynamicDrawUsage,Frustum,Matrix4,Sphere,Box3,BufferGeometry,CanvasTexture,Color,Float32BufferAttribute,Object3D,SRGBColorSpace,Vector3} from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import retail from "../../blender/output/retail-products.glb?url";
import arcade from "../../blender/output/arcade-signatures.glb?url";
import cafe from "../../blender/output/cafe-products.glb?url";
import tee from "../../blender/output/loom-tee.glb?url";
import {cafeProducts,modeledProducts,specialtyProducts} from "./retailLayout.js";
import {mallStores,mallStoreAt} from "./mallStores.js";
import {mallSite} from "./mallSite.js";
import {products} from "./catalog.js";

const cream="#fff1d5", brass="#d3ab66", oak="#ba8359", ink="#172930",white="#fffdf6";
const sides=[-1,1];
function build(){
  const boxes=[],discs=[],lights=[],glass=[],solids=[],signs=[];
  for(const shop of mallStores){
    if(shop.kind==="trampoline" || shop.kind==="bowling")continue;
    const {angle,sin,cos,level,color,kind,i}=shop;
    const at=(x,y,z)=>[shop.x+x*cos+z*sin,.1+level*6+y,shop.z-x*sin+z*cos];
    function box(x,y,z,w,h,d,c,list=boxes,turn=0){
      list.push({shop,position:at(x,y,z),scale:[w,h,d],angle:angle+turn,color:c});
    }
    const round=(x,y,z,r,h,c)=>box(x,y,z,r,h,r,c,discs);
    const label=(x,y,z,w,h,text,serif=false)=>signs.push({position:at(x,y,z),cos,sin,w,h,text,serif});
    const wall=(x,y,z,w,h,d)=>solids.push({position:at(x,y,z),angle,half:[w/2,h/2,d/2]});
    const food=kind==="food",wc=kind==="washroom";
    const wood=i%2?oak:"#95654a",fascia=i%3===0?ink:color;
    if(kind==="kiosk"){
      box(0,1.84,-2.16,6.8,3.68,.13,ink);
      box(0,3.31,-.9,6.85,.6,2.65,color);
      box(0,2.98,-.9,6.85,.06,2.67,brass);
      label(0,3.31,.44,5.5,.48,"L I T T L E   C O S M O S",true);
      wall(0,1.84,-2.16,6.8,3.68,.13);
      for(const side of sides)box(3.26*side,1.5,-.72,.09,3,.09,brass);
      for(let j=0;j<29;j++)box(Math.sin(j*31)*3,1.99+Math.cos(j*7)*.84,-2.08,.06,.06,.02,cream,lights,j);
    }else{
    box(0,4.53,0,11,2.04,.35,fascia);
    box(0,3.5,0,11,.08,.48,brass);
    box(0,5.42,0,11,.055,.4,brass);
    box(0,3.466,0,10.8,.025,.32,cream,lights);
    label(0,4.4,.186,7.1,.91,shop.name.toUpperCase(),i%2===0);
    // Window bays and tall fluted door jambs frame a 4.4 m opening.
    for(const side of sides){
      const x=side*3.86;
      box(x,.22,0,3.26,.44,.33,fascia);
      box(x,1.95,0,3.19,3,.05,wc?"#c4d7d6":"#aee3ed",wc?boxes:glass);
      wall(x,1.8,0,3.3,3.6,.33);
      for(const edge of [2.25,5.3])box(edge*side,1.75,0,.15,3.5,.39,brass);
      for(let n=0;n<4;n++)box((5.25-n*.13)*side,2.8,.2,.065,5.6,.12,wood);
      box(x,1.94,-.07,.033,3.04,.045,ink);
      box(side*1.83,5.2,-5,.14,.05,9,cream,lights);
    }
    box(0,5.43,-5.45,11,.4,10.5,"#dfd0b8");
    box(0,2.6,-10.67,14.9,5.2,.15,color);
    if(wc){
      // Flush tile inlays lead around the privacy screen without adding steps.
      const tile=level?"#608180":"#536e78",silver="#afc5cb";
      box(0,.013,-5.36,10.8,.014,10.64,"#cbd3ca");
      for(let k=1;k<9;k++)box(0,.021,-k*1.18,10.8,.002,.016,"#acbcb4");
      box(0,1.45,-2,5,2.9,.22,wood);
      wall(0,1.45,-2,5,2.9,.22);
      box(0,2.19,-1.86,4.55,.75,.08,ink);
      label(0,2.19,-1.811,4.4,.66,"← WOMEN      MEN →");
      box(0,2.88,-1.97,5.08,.07,.37,brass);
      box(0,1.3,-1.87,3.8,.45,.08,color);
      label(0,1.3,-1.82,3.66,.4,"WIDE STALLS ON BOTH SIDES");
      box(0,1.6,-6.4,.2,3.2,8.6,wood);
      wall(0,1.6,-6.4,.2,3.2,8.6);
      for(const side of sides){
        const lane=side*3.35;
        box(lane,.022,-4,.16,.004,7.55,tile);
        box(side*1.77,.022,-.43,3.32,.004,.16,tile);
        box(side*2.45,1.45,-1.86,.055,2.78,.08,cream,lights);
        // A dry hand station on each return wall faces the basins.
        const dryer=side*4.08;
        box(dryer,1.24,-.22,.86,2.48,.27,tile);
        box(dryer,1.19,-.46,.53,.56,.22,silver);
        box(dryer,.98,-.59,.39,.095,.06,ink);
        box(dryer,1.82,-.42,.34,.035,.14,cream,lights);
        wall(dryer,1.24,-.34,.86,2.48,.61);
        box(side*.74,.77,-4.8,1.28,.115,4,white);
        box(side*.65,.56,-4.8,1.09,.31,3.97,tile);
        box(side*1.2,.68,-4.8,.04,.03,3.95,brass);
        wall(side*.74,.46,-4.8,1.28,.92,4);
        box(side*.14,1.69,-4.8,.06,1.46,4,brass);
        box(side*.19,2.38,-4.8,.06,.06,4,cream,lights);
        for(const z of [-3.45,-4.8,-6.15]){
          box(side*.187,1.7,z,.045,1.25,1.2,"#93b4bd");
          box(side*.22,1.7,z+.56,.03,1.2,.035,white,lights);
          round(side*.86,.86,z,.4,.12,white);
          round(side*.86,.92,z,.32,.02,"#a5c5ce");
          round(side*.86,.936,z,.05,.015,silver);
          round(side*.35,.975,z,.043,.32,brass);
          box(side*.5,1.14,z,.36,.055,.07,brass);
          box(side*.68,1.1,z,.065,.11,.07,brass);
          box(side*.49,.95,z+.48,.16,.27,.16,color);
          box(side*.52,1.12,z+.48,.16,.055,.07,silver);
        }
        // Recessed wide cubicle, side transfer area, rails and flush plate.
        box(lane,2.75,-7.6,2.6,.53,.13,color);
        label(lane,2.75,-7.52,2.48,.45,"ACCESSIBLE");
        box(lane,2.46,-7.6,2.5,.045,.13,cream,lights);
        const edges=[.18,2.05,4.65,6.28];
        for(let n=0;n<4;n++){
          const x=side*edges[n];
          box(x,1.21,-9.06,.12,2.42,3.04,cream);
          wall(x,1.21,-9.06,.12,2.42,3.04);
          if(n===3)continue;
          const span=edges[n+1]-edges[n],cx=x+side*span/2;
          if(n!==1){
            box(cx,1.25,-7.59,span-.12,2.22,.1,color);
            box(cx+.58,1.05,-7.5,.12,.18,.09,brass);
            box(cx+.58,1.36,-7.52,.09,.09,.04,"#ff8964",lights);
            wall(cx,1.25,-7.59,span-.12,2.22,.1);
            continue;
          }
          const bowl=x+side*.65;
          box(bowl,.63,-10.31,.62,.85,.41,white);
          box(bowl,1.16,-10.55,.26,.17,.055,silver);
          round(bowl,.26,-9.83,.38,.5,white);
          round(bowl,.52,-9.83,.27,.018,"#aec6ce");
          wall(bowl,.5,-10.03,.8,1,1.32);
          box(x+side*.16,.79,-9.56,.07,.07,1.32,silver);
          for(const z of [-10.18,-8.94])box(x+side*.11,.79,z,.13,.07,.07,silver);
          box(bowl+side*.56,.8,-9.86,.07,.07,1.12,silver);
          box(bowl+side*.56,.42,-10.38,.07,.82,.07,silver);
        }
      }
      continue;
    }
    // Checkout, payment terminal, hanging lights and rear brand wall.
    box(-3,.49,-1.11,2.26,.98,.76,wood);
    box(-3,1,-1.11,2.38,.09,.84,cream);
    box(-3.3,1.23,-1.12,.51,.36,.11,ink);
    box(-3.3,1.22,-1.057,.38,.21,.02,color);
    wall(-3,.52,-1.11,2.38,1.04,.84);
    box(0,3.45,-10.54,7.3,1.4,.18,ink);
    label(0,3.45,-10.43,6.8,.84,food?"ORDER HERE":shop.name,true);
    for(const x of [-3,0,3]){
      round(x,4.48,-4.7,.026,1.55,ink);
      round(x,3.68,-4.7,.36,.3,brass);
      box(x,3.51,-4.7,.51,.046,.51,cream,lights);
    }
    for(const side of sides){
      // Merchandise along the side walls leaves the central floor for circulation.
      const sx=side*4.88;
      box(sx,1.58,-5.95,.8,3.16,7.65,wood);
      wall(sx,1.58,-5.95,.98,3.16,7.65);
      const palette=[color,cream,brass,"#d68267","#45716b","#d5a78c"];
      for(let row=0;row<3;row++){
        const y=.44+row*.9;
        box(sx,y,-5.95,.99,.075,7.66,cream);
        for(let k=0;k<10;k++){
          const z=-2.7-k*.72,c=palette[(i+k+row*2)%6],x=side*4.46;
          if(kind==="plant"){
            round(x,y+.17,z,.18,.28,c);
            box(x,y+.48,z,.39,.41,.39,k%2?"#407655":"#7eb676",boxes,k);
          }else if(food || kind==="ceramic"){
            round(x,y+.24,z,.2,.39,c);
            round(x,y+.48,z,.13,.13,brass);
          }else if(kind==="style"){
            box(x,y+.32,z,.43,.53,.6,c);
            box(x,y+.49,z,.46,.11,.79,c);
          }else{
            const height=.38+((k+i)%4)*.07;
            box(x,y+.05+height/2,z,.46,height,kind==="books"?.55:.48,c);
            box(x-side*.24,y+.22,z,.03,.055,.29,brass);
          }
        }
      }
    }
    }
    for(const {x,z,id} of shop.displays){
      box(x,.48,z,2,.95,1.24,color);
      box(x,.98,z,2.1,.12,1.34,cream);
      box(x,.77,z+.625,1.94,.37,.03,ink);
      box(x,.22,z+.63,2,.035,.035,brass);
      wall(x,.53,z,2.1,1.06,1.34);
      label(x,.77,z+.65,1.85,.27,products[id].name+"  ·  ₹"+products[id].price);
      if(!modeledProducts.has(id) && id!=="clay-tee"){
        // Boutique packaging for catalogue items without individual Blender models.
        box(x,1.28,z,.74,.48,.46,food?wood:color);
        box(x,1.52,z,.76,.08,.49,cream);
        box(x,1.31,z,.095,.53,.51,brass);
        box(x,1.31,z,.77,.53,.065,brass);
      }
    }
    if(food){
      // Backlit menus face the gallery so choices are readable before entering.
      box(0,2.98,-.28,5.7,.86,.16,ink);
      for(const [n,{id}] of shop.displays.entries()){
        const {name,price}=products[id];
        label((n-1)*1.87,2.98,-.19,1.78,.39,name+"  \u20b9"+price);
      }
      round(0,.42,4,.09,.84,brass);
      round(0,.83,4,.72,.08,oak);
      round(0,.89,4,.2,.04,white);
      round(.36,.99,4,.09,.24,color);
      for(const side of sides){
        box(side,.38,4,.56,.12,.6,color);
        box(side*1.27,.68,4,.08,.6,.6,color);
        for(const leg of [-.18,.18])box(side,.19,4+leg,.42,.38,.05,wood);
      }
      wall(0,.46,4,2.68,.92,1.45);
    }
  }
  return {boxes,discs,lights,glass,solids,signs};
}

// One contiguous range per shop. Compact only when the visible set changes,
// preserving the four material draws instead of issuing a draw per shelf.
function Batch({parts,children,view}){
  const data=useRef();
  const ref=useRef();
  useLayoutEffect(()=>{
    const object=new Object3D(),tint=new Color(),mesh=ref.current;
    const ranges=[];
    parts.forEach(({position,scale,angle,color,shop},index)=>{
      if(ranges.at(-1)?.shop!==shop)ranges.push({shop,start:index,end:index});
      ranges.at(-1).end=index+1;
      object.position.fromArray(position);
      object.scale.fromArray(scale);
      object.rotation.y=angle;
      object.updateMatrix();
      mesh.setMatrixAt(index,object.matrix);
      mesh.setColorAt(index,tint.set(color));
    });
    const matrix=mesh.instanceMatrix,tints=mesh.instanceColor;
    matrix.setUsage(DynamicDrawUsage);tints.setUsage(DynamicDrawUsage);
    data.current={ranges,original:[matrix.array.slice(),tints.array.slice()],version:-1};
    mesh.computeBoundingSphere();
  },[parts]);
  useFrame(()=>{
    const state=data.current,mesh=ref.current;
    if(state.version===view.version)return;
    state.version=view.version;
    let count=0;
    const attrs=[mesh.instanceMatrix,mesh.instanceColor];
    for(const {shop,start,end} of state.ranges){
      if(!view.visible.has(shop))continue;
      for(let i=0;i<attrs.length;i++){
        const attr=attrs[i],size=attr.itemSize;
        attr.array.set(state.original[i].subarray(start*size,end*size),count*size);
      }
      count+=end-start;
    }
    mesh.count=count;
    if(count)for(const attr of attrs){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,count*attr.itemSize);
      attr.needsUpdate=true;
    }
  });
  return <instancedMesh ref={ref} args={[undefined,undefined,parts.length]}>{children}</instancedMesh>;
}

// A single atlas and mesh serve both levels, including all price plates.
function Lettering({signs}){
  const {geometry,map}=useMemo(()=>{
    const canvas=document.createElement("canvas");
    const cols=6,cellW=340,cellH=68;
    canvas.width=cols*cellW;canvas.height=Math.ceil(signs.length/cols)*cellH;
    const ctx=canvas.getContext("2d"),vertices=[],uv=[],indices=[];
    ctx.fillStyle=white;
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    signs.forEach(({position:[x,y,z],sin,cos,w,h,text,serif},i)=>{
      const left=(i%cols)*cellW,top=Math.floor(i/cols)*cellH;
      ctx.font=serif?"bold 38px Georgia":"bold 35px Arial";
      ctx.fillText(text,left+cellW/2,top+cellH/2,cellW-8);
      const dx=w*cos/2,dz=-w*sin/2;
      vertices.push(x-dx,y-h/2,z-dz,x+dx,y-h/2,z+dz,x+dx,y+h/2,z+dz,x-dx,y+h/2,z-dz);
      const l=left/canvas.width,r=l+1/cols,b=1-(top+cellH)/canvas.height,t=1-top/canvas.height;
      uv.push(l,b,r,b,r,t,l,t);
      const a=i*4;
      indices.push(a,a+1,a+2,a,a+2,a+3);
    });
    const geometry=new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(vertices,3));
    geometry.setAttribute("uv",new Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    const map=new CanvasTexture(canvas);
    map.colorSpace=SRGBColorSpace;
    return {geometry,map};
  },[signs]);
  useEffect(()=>()=>{geometry.dispose();map.dispose();},[geometry,map]);
  return <mesh geometry={geometry}><meshBasicMaterial map={map} transparent toneMapped={false} depthWrite={false}/></mesh>;
}

function Stock({id}){
  const url=id==="clay-tee"?tee:cafeProducts.has(id)?cafe:specialtyProducts.has(id)?arcade:retail;
  const {scene}=useLoader(GLTFLoader,url);
  const model=useMemo(()=>{
    const source=id==="clay-tee"?scene:scene.getObjectByName(id);
    if(!source)return null;
    const clone=source.clone();
    const bounds=new Box3().setFromObject(clone);
    const size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
    const scale=.83/Math.max(size.x,size.y,size.z,.01);
    clone.position.sub(center.setY(bounds.min.y)).multiplyScalar(scale);
    clone.scale.multiplyScalar(scale);
    return clone;
  },[scene,id]);
  return model ? <primitive object={model} dispose={null}/> : null;
}

function Display({slot,onInspect}){
  const [hover,setHover]=useState(false);
  return <group position={[slot.x,1.045,slot.z]}>
    {(modeledProducts.has(slot.id)||slot.id==="clay-tee") && <Suspense fallback={null}><Stock id={slot.id}/></Suspense>}
    <mesh onPointerOver={e=>{e.stopPropagation();setHover(true);}} onPointerOut={()=>setHover(false)}
      onClick={e=>{if(e.delta<5 && !document.pointerLockElement){e.stopPropagation();onInspect(slot.id);}}}
      position={[0,.25,0]}>
      <boxGeometry args={[2,1.32,1.36]}/><meshBasicMaterial visible={false}/>
    </mesh>
    {hover && <mesh rotation-x={-Math.PI/2} position={[0,.007,0]}>
      <ringGeometry args={[.53,.56,36]}/><meshBasicMaterial color="#ffbd48" toneMapped={false}/>
    </mesh>}
  </group>;
}

export default function MallShops({poseRef,onInspect}){
  const art=useMemo(build,[]);
  const view=useMemo(()=>({
    matrix:new Matrix4(),frustum:new Frustum(),visible:new Set(),version:0,
    bounds:mallStores.map(shop=>[shop,new Sphere(new Vector3(
      mallSite.x+shop.x-3*shop.sin,shop.level*6+3,mallSite.z+shop.z-3*shop.cos),12)])
  }),[]);
  useFrame(({camera})=>{
    if(poseRef.current.x<40 || poseRef.current.y>60)return;
    camera.updateMatrixWorld();
    view.frustum.setFromProjectionMatrix(view.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const [shop,sphere] of view.bounds){
      const seen=view.frustum.intersectsSphere(sphere);
      if(seen===view.visible.has(shop))continue;
      if(seen)view.visible.add(shop);else view.visible.delete(shop);
      view.version++;
    }
  });
  const active=useRef(null);
  const [shop,setShop]=useState(null);
  useFrame(()=>{
    const {x,y,z}=poseRef.current;
    const next=mallStoreAt(x-mallSite.x,y,z-mallSite.z);
    if(next!==active.current){active.current=next;setShop(next);}
  });
  return <group name="Rotunda boutiques">
    <Batch view={view} parts={art.boxes}><boxGeometry/><meshStandardMaterial roughness={.69}/></Batch>
    <Batch view={view} parts={art.discs}><cylinderGeometry args={[1,1,1,10]}/><meshStandardMaterial roughness={.48}/></Batch>
    <Batch view={view} parts={art.lights}><boxGeometry/><meshBasicMaterial toneMapped={false}/></Batch>
    <Batch view={view} parts={art.glass}><boxGeometry/><meshBasicMaterial transparent opacity={.18} depthWrite={false}/></Batch>
    <Lettering signs={art.signs}/>
    <RigidBody type="fixed" colliders={false}>
      <MallFixtures boxes={art.solids}/>
    </RigidBody>
    {shop && <group key={shop.level+":"+shop.i} position={[shop.x,.1+shop.level*6,shop.z]} rotation-y={shop.angle}>
      {shop.displays.map(slot=><Display key={slot.id} slot={slot} onInspect={onInspect}/>)}
    </group>}
  </group>;
}
