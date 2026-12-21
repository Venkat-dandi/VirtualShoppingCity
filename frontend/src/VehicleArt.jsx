import {StaticSigns} from "./StreetShop.jsx";
import React, {useEffect, useMemo, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, MathUtils,
  Matrix4, Quaternion, TorusGeometry, Vector3} from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

const teal="#16847c", deepTeal="#115959", cream="#f6e8c6", leather="#ae6743";
const amber="#ef9736", ink="#242e33", rubber="#24272b", alloy="#b7c4be", bronze="#c99a57";
const rightAngle=Math.PI/2;

// Bake the fixed fittings into a single coloured mesh. Only axles and steering
// pivots need individual transforms when a vehicle moves.
export function meshBuilder() {
  const pieces=[];
  function add(geometry, position, rotation, color) {
    const transform=new Matrix4().compose(new Vector3(...position),
      rotation instanceof Quaternion ? rotation : new Quaternion().setFromEuler(new Euler(...rotation)),new Vector3(1,1,1));
    geometry.applyMatrix4(transform);
    const flat=geometry.index ? geometry.toNonIndexed() : geometry;
    if(flat!==geometry)geometry.dispose();
    flat.deleteAttribute("uv");
    const rgb=new Color(color), colors=new Float32Array(flat.getAttribute("position").count*3);
    for(let i=0;i<colors.length;i+=3){colors[i]=rgb.r; colors[i+1]=rgb.g; colors[i+2]=rgb.b;}
    flat.setAttribute("color",new Float32BufferAttribute(colors,3));pieces.push(flat);
  }
  function box(position, size, color, rotation=[0,0,0]){add(new BoxGeometry(...size),position,rotation,color);}
  function cylinder(position,radius,height,color,rotation=[0,0,0],segments=18){
    add(new CylinderGeometry(radius,radius,height,segments),position,rotation,color);
  }
  function rod(start,end,radius,color){
    const a=new Vector3(...start),b=new Vector3(...end),axis=b.clone().sub(a);
    const rot=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.clone().normalize());
    add(new CylinderGeometry(radius,radius,axis.length(),8),a.lerp(b,.5).toArray(),rot,color);
  }
  function ring(position,radius,tube,color,rotation=[0,rightAngle,0]){
    add(new TorusGeometry(radius,tube,6,24),position,rotation,color);
  }
  // Each section contains z, half-width, sill height and shoulder height.
  // Bevel the shoulders and taper the nose and tail across successive sections.
  function shell(sections,color,offset=0){
    const vertices=[];
    const loops=sections.map(([z,w,b,t])=>[
      [-w*.89+offset,b,z],[-w+offset,b+(t-b)*.32,z],[-w+offset,t-(t-b)*.27,z],[-w*.79+offset,t,z],
      [w*.79+offset,t,z],[w+offset,t-(t-b)*.27,z],[w+offset,b+(t-b)*.32,z],[w*.89+offset,b,z]]);
    const tri=(a,b,c)=>vertices.push(...a,...b,...c);
    for(let row=1;row<loops.length;row++){
      const a=loops[row-1],b=loops[row];
      for(let i=0;i<a.length;i++){const j=(i+1)%a.length;tri(a[i],b[i],a[j]);tri(a[j],b[i],b[j]);}
    }
    for(let i=1;i<7;i++){tri(loops[0][0],loops[0][i],loops[0][i+1]);tri(loops.at(-1)[0],loops.at(-1)[i+1],loops.at(-1)[i]);}
    const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(vertices,3));g.computeVertexNormals();add(g,[0,0,0],[0,0,0],color);
  }
  function finish(){
    const g=mergeGeometries(pieces,false);for(const p of pieces)p.dispose();return g;
  }
  return {box,cylinder,rod,ring,shell,finish};
}

const shuttleSigns=[-1,1].map(facing=>({
  facing,position:[0,2.29,facing*3.386],width:1.93,height:.205,text:"01   SOLARA  MALL",color:"#ffda88"
}));
const busAxles=[[-1,.405,-2.28],[1,.405,-2.28],[-1,.405,2.28],[1,.405,2.28]];
function shuttleBody(){
  const b=meshBuilder(), lights=meshBuilder(), coral="#e7504e";
  b.shell([[-3.45,.94,.34,.95],[-3.23,1.16,.32,1.13],[3.2,1.16,.32,1.13],[3.45,1,.36,1.03]],coral);
  b.box([0,1.11,0],[2.22,.08,6.48],ink);
  b.box([0,2.48,0],[2.32,.14,6.68],cream);
  b.box([0,2.59,.54],[1.42,.14,2.22],alloy);
  for(const side of [-1,1]){
    b.box([0,.4,side*3.44],[2.17,.19,.14],ink);
    b.box([0,2.29,side*3.31],[2.27,.27,.13],deepTeal);
    b.box([side*1.143,.92,0],[.065,.19,6.47],cream);
    b.box([side*1.132,2.35,0],[.09,.14,6.61],coral);
    for(const z of [-3.21,-1.77,-.61,.55,1.71,3.21]){
      b.box([side*1.1,1.77,z],[.09,1.3,.083],ink);
      lights.box([side*1.17,2.37,z],[.035,.065,.13],amber);
    }
    for(let i=0;i<5;i++){
      const z=-2.34+i*1.16;
      b.box([side*.58,1.18,z],[.72,.12,.49],teal);
      b.box([side*.58,1.45,z+.27],[.72,.63,.11],deepTeal);
      b.box([side*.58,1.79,z+.27],[.66,.07,.12],cream);
    }
    lights.box([side*.76,.76,-3.445],[.35,.15,.04],"#fff3ce");
    lights.box([side*.87,.78,3.44],[.17,.29,.04],"#ff3625");
    b.rod([side*1.1,2,-3.17],[side*1.31,1.98,-3.33],.035,ink);
    b.box([side*1.31,1.9,-3.34],[.12,.25,.09],ink);
  }
  b.ring([-.58,1.42,-2.8],.21,.033,ink,[.4,0,0]);
  b.box([0,.69,3.46],[.66,.18,.025],cream);
  b.box([0,.89,3.46],[1.15,.055,.025],alloy);
  b.box([0,.68,-3.46],[.84,.28,.04],ink);
  for(let i=0;i<4;i++)b.box([0,.59+i*.06,-3.49],[.77,.021,.03],alloy);
  return {body:b.finish(),lights:lights.finish()};
}

function roadsterBody() {
  const b=meshBuilder(), lights=meshBuilder();
  b.shell([[-2.04,.70,.26,.43],[-1.75,.87,.22,.54],[-1.12,.89,.21,.58],[.93,.89,.21,.53],[1.76,.86,.25,.55],[2.02,.74,.31,.52]],deepTeal);
  b.shell([[-2,.72,.40,.53],[-1.72,.91,.44,.69],[-1.19,.94,.46,.80],[-.66,.88,.44,.79]],teal);
  b.shell([[.66,.88,.43,.74],[1.23,.94,.44,.79],[1.73,.88,.44,.72],[2.02,.74,.47,.64]],teal);
  b.box([0,.54,0],[1.77,.12,1.43],ink);
  for(const side of [-1,1]){
    const x=side*.46;
    b.shell([[-.69,.082,.44,.79],[-.22,.075,.43,.69],[.25,.075,.42,.68],[.69,.083,.45,.75]],teal,side*.82);
    b.rod([side*.90,.46,-.63],[side*.90,.45,.64],.014,cream);
    b.box([x,.61,.10],[.55,.10,.43],leather);
    b.box([x,.81,.31],[.57,.42,.11],leather,[.14,0,0]);
    b.box([x,1.06,.36],[.28,.17,.12],ink,[.14,0,0]);
    for(let i=-1;i<=1;i++) b.box([x+i*.09,.80,.239],[.015,.29,.012],"#d59b70",[.14,0,0]);
    b.ring([x,.94,.53],.20,.035,alloy,[0,0,0]);
    b.rod([side*.82,.78,-.70],[side*.67,1.16,-.48],.032,alloy);
    b.rod([side*.83,.74,-.42],[side*.98,.81,-.42],.026,ink);
    b.box([side*1.015,.81,-.42],[.13,.075,.12],teal);
    // Round inset lamps and a thin rear light bar pick out the car at dusk.
    b.cylinder([side*.60,.545,-1.942],.117,.072,bronze,[rightAngle+.13,0,0]);
    lights.cylinder([side*.60,.55,-1.977],.088,.035,"#ffe6a2",[rightAngle+.13,0,0]);
    lights.box([side*.515,.53,2.014],[.31,.058,.024],"#fa5149");
    b.cylinder([side*.57,.30,1.98],.067,.16,alloy,[rightAngle,0,0]);
    b.cylinder([side*.57,.30,2.065],.042,.008,ink,[rightAngle,0,0]);
  }
  b.rod([-.67,1.16,-.48],[.67,1.16,-.48],.024,alloy);
  b.box([0,.78,-.54],[1.57,.13,.20],ink);
  b.ring([-.46,.87,-.36],.137,.018,ink,[-.45,0,0]);
  b.rod([-.46,.735,-.42],[-.46,.87,-.36],.021,alloy);
  b.box([0,.62,-.17],[.12,.09,.45],ink);
  b.rod([0,.65,-.1],[0,.74,-.14],.023,bronze);
  b.box([0,.40,-2.020],[.83,.115,.045],ink);
  for(let i=-3;i<=3;i++) b.box([i*.094,.40,-2.046],[.015,.073,.01],alloy);
  // Twin ivory racing stripes follow the pitch of the hood.
  for(const x of [.16,.29]){
    for(const [z1,h1,z2,h2] of [[-1.995,.532,-1.72,.692],[-1.72,.692,-1.19,.802],[-1.19,.802,-.67,.792],[.68,.744,1.23,.794],[1.23,.794,1.73,.724],[1.73,.724,2.0,.647]]){
      b.box([x,(h1+h2)/2+.006,(z1+z2)/2],[.075,.012,Math.hypot(z2-z1,h2-h1)],cream,[-Math.atan2(h2-h1,z2-z1),0,0]);
    }
  }
  return {body:b.finish(),lights:lights.finish()};
}

function motorbikeBody() {
  const b=meshBuilder(),lights=meshBuilder();
  for(const side of [-1,1]){
    const x=.105*side;
    b.rod([x,.31,.75],[x,.48,-.16],.038,ink);
    b.rod([x,.48,-.16],[x,.93,-.53],.043,teal);
    b.rod([x,.93,-.53],[x,.81,.20],.046,teal);
    b.rod([x,.81,.20],[x,.31,.75],.037,teal);
    b.rod([x,.80,.14],[x,.82,.73],.027,ink);
    b.rod([x,.82,.73],[x,.31,.75],.026,alloy);
    b.rod([side*.14,.91,-.52],[side*.14,.34,-.80],.035,alloy);
    b.rod([side*.14,.60,-.675],[side*.14,.34,-.80],.040,ink);
    b.rod([0,1.02,-.53],[side*.28,1.09,-.45],.026,alloy);
    b.rod([side*.26,1.09,-.45],[side*.38,1.09,-.395],.032,rubber);
    b.rod([side*.25,1.10,-.46],[side*.34,1.24,-.50],.013,alloy);
    b.box([side*.352,1.245,-.51],[.109,.068,.038],ink);
    b.rod([x,.42,.04],[side*.29,.42,.04],.027,ink);
  }
  b.shell([[-.56,.12,.77,.89],[-.44,.212,.735,1.01],[-.28,.204,.735,1.015],[-.11,.12,.742,.87]],amber);
  b.box([0,1.025,-.345],[.045,.012,.14],cream);
  b.shell([[-.16,.125,.72,.79],[.02,.16,.74,.82],[.49,.17,.77,.88],[.72,.11,.79,.885]],"#583c32");
  b.shell([[.45,.155,.73,.80],[.69,.17,.74,.83],[.88,.09,.79,.86]],amber);
  lights.box([0,.825,.884],[.135,.046,.027],"#fa574b");
  b.cylinder([0,.53,-.05],.154,.31,ink,[0,0,rightAngle]);
  for(let i=0;i<4;i++) b.box([0,.56+.043*i,-.21],[.34,.024,.21],i%2 ? alloy : ink,[-.17,0,0]);
  b.cylinder([.173,.52,-.04],.083,.025,bronze,[0,0,rightAngle]);
  b.rod([.165,.61,-.25],[.215,.34,-.10],.040,bronze);
  b.rod([.215,.34,-.10],[.216,.40,.47],.042,bronze);
  b.rod([.216,.40,.44],[.216,.50,.85],.071,alloy);
  b.cylinder([0,.986,-.631],.123,.134,ink,[rightAngle,0,0]);
  lights.cylinder([0,.986,-.704],.100,.012,"#ffefc3",[rightAngle,0,0]);
  b.cylinder([0,1.055,-.53],.053,.04,alloy,[.30,0,0]);
  b.shell([[-1.04,.073,.52,.55],[-.91,.095,.64,.68],[-.77,.097,.68,.71],[-.61,.085,.61,.65]],amber);
  return {body:b.finish(),lights:lights.finish()};
}

function buildWheel(bike) {
  const b=meshBuilder(),radius=bike ? .327:.337, width=bike ? .15:.21;
  b.ring([0,0,0],radius-.065,.065,rubber);
  if(!bike)b.cylinder([0,0,0],radius-.03,width*.77,rubber,[0,0,rightAngle],24);
  for(const side of [-1,1]){
    const x=side*(bike ? .032:width*.43);
    b.ring([x,0,0],radius*.64,bike ? .018:.022,alloy);
    for(let i=0;i<(bike?10:6);i++){
      const a=i*Math.PI*2/(bike?10:6),tip=a+.16;
      b.rod([x,.055*Math.cos(a),.055*Math.sin(a)],[x,radius*.64*Math.cos(tip),radius*.64*Math.sin(tip)],bike ? .009:.023,bike?alloy:bronze);
    }
  }
  b.cylinder([0,0,0],bike ? .047:.063,width*1.05,bronze,[0,0,rightAngle]);
  return b.finish();
}

const carAxles=[[-.834,.337,-1.23],[.834,.337,-1.23],[-.834,.337,1.23],[.834,.337,1.23]];
const bikeAxles=[[0,.327,-.80],[0,.327,.75]];
const carOutlets=[[-.57,.30,2.069],[.57,.30,2.069]];
const bikeOutlets=[[.216,.50,.85]];

// A hot white throat widens into cyan and tapers to a violet tip.
// Rings run along local +Z, the direction in which the exhaust leaves the pipe.
function buildExhaustFlame(){
  const rings=[[0,.038,"#fff6cb"],[.10,.073,"#c3ffff"],[.28,.087,"#32dcff"],
    [.43,.055,"#5085ff"],[.56,.046,"#9f70ff"],[.91,0,"#e9a5ff"]];
  const positions=[],colors=[],indices=[],sides=8;
  for(const [z,radius,tint] of rings){
    const color=new Color(tint);
    for(let i=0;i<sides;i++){
      const angle=i*2*Math.PI/sides;
      positions.push(radius*Math.cos(angle),radius*Math.sin(angle),z);
      colors.push(color.r,color.g,color.b);
    }
  }
  for(let j=0;j<rings.length-1;j++){
    for(let i=0;i<sides;i++){
      const a=j*sides+i,b=j*sides+(i+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  return geometry;
}

export default function VehicleArt({kind,motion}) {
  const bike=kind==="bike",bus=kind==="bus", pivots=useRef([]),wheels=useRef([]);
  const flames=useRef([]);
  const art=useMemo(()=>({...(bus?shuttleBody():bike?motorbikeBody():roadsterBody()),wheel:buildWheel(bike),flame:buildExhaustFlame()}),[bike,bus]);
  useEffect(()=>()=>{art.body.dispose();art.lights.dispose();art.wheel.dispose();art.flame.dispose();},[art]);
  useFrame(({clock})=>{
    const state=motion?.current;if(!state)return;
    for(let i=0;i<wheels.current.length;i++){
      if(wheels.current[i])wheels.current[i].rotation.x=-(state.distance||0)/(bus?.405:bike ? .327:.337);
      if(pivots.current[i] && i<(bike?1:2))pivots.current[i].rotation.y=MathUtils.clamp(state.steer||0,-1,1)*.34;
    }
    for(let i=0;i<flames.current.length;i++){
      const flame=flames.current[i];
      if(!flame)continue;
      flame.visible=Boolean(state.nitro);
      if(!flame.visible)continue;
      const t=clock.elapsedTime,pulse=Math.sin(t*29+i*2.4), ripple=Math.sin(t*47+i);
      const width=1.3+.13*ripple;
      flame.scale.set(width,width,(bike?1:1.28)*(.95+.17*pulse+.08*ripple));
      flame.rotation.x=(bike?-Math.atan2(.10,.41):0)+.025*ripple;
      flame.rotation.y=.028*pulse;
    }
  });
  return <group name={bus?"Solara Shuttle":bike?"Copper café racer":"Tidewater roadster"}>
    {bus && <StaticSigns signs={shuttleSigns}/>}
    <mesh geometry={art.body} castShadow receiveShadow><meshStandardMaterial vertexColors metalness={.28} roughness={.46}/></mesh>
    <mesh geometry={art.lights}><meshBasicMaterial vertexColors toneMapped={false}/></mesh>
    {!bus && (bike?bikeOutlets:carOutlets).map((position,i)=>
      <mesh key={i} ref={el=>{flames.current[i]=el;}} name="Nitro exhaust" position={position} geometry={art.flame} visible={false}>
        <meshBasicMaterial vertexColors toneMapped={false}/>
      </mesh>)}
    {!bike && !bus && <mesh position={[0,.965,-.590]} rotation-x={.52}>
      <boxGeometry args={[1.41,.403,.018]}/><meshStandardMaterial color="#a4d7d2" transparent opacity={.31} roughness={.22} depthWrite={false}/>
    </mesh>}
    {(bus?busAxles:bike?bikeAxles:carAxles).map((position,i)=><group key={i} position={position} ref={el=>{pivots.current[i]=el;}}>
      <mesh scale={bus?1.2:1} geometry={art.wheel} castShadow ref={el=>{wheels.current[i]=el;}}><meshStandardMaterial vertexColors roughness={.69}/></mesh>
    </group>)}
  </group>;
}
