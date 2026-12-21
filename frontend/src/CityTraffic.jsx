import {ambientView} from "./ambientView.js";
import React, {useMemo} from "react";
import {useFrame} from "@react-three/fiber";
import {Color, Object3D} from "three";
import {meshBuilder} from "./VehicleArt.jsx";
import {advanceTraffic,createTraffic} from "./cityTraffic.js";

const ink="#182932", rubber="#23282c", rim="#c6caca", ivory="#ffefd0", glass="#38606b";
const paint="#ffffff", skin="#c68659";
const sides=[-1,1];

function wheel(body,x,z,radius) {
  body.cylinder([x,radius,z],radius,.18,rubber,[0,0,Math.PI/2],12);
  body.cylinder([x,radius,z],radius*.62,.194,rim,[0,0,Math.PI/2],10);
  body.cylinder([x,radius,z],radius*.31,.2,ink,[0,0,Math.PI/2],8);
}

function driver(body,x,y,z) {
  body.box([x,y,z],[.39,.38,.28],"#355169");
  body.box([x,y+.32,z],[.28,.29,.27],skin);
  body.box([x,y+.46,z+.015],[.31,.13,.307],ink);
  for (const side of sides) {
    body.rod([x+.19*side,y+.08,z],[x+.15*side,y-.025,z-.36],.055,skin);
    body.box([x+.061*side,y+.34,z-.139],[.034,.033,.012],ink);
  }
}

function shuttle(body,panels) {
  panels.box([0,.75,0],[1.8,.96,6.1],paint);
  body.box([0,1.2,0],[1.815,.18,6.11],ivory);
  body.box([0,1.82,.53],[1.76,1.09,4.94],glass);
  body.box([0,2.46,0],[1.86,.22,6.14],ivory);
  body.box([0,2.63,.4],[1.24,.18,2.62],rim);
  body.box([0,2.23,-3],[1.68,.27,.13],ink);
  // Illuminated dot-matrix route display.
  for(let i=0;i<8;i++)body.box([(i-3.5)*.14,2.23,-3.07],[.10,i%3===0?.13:.06,.02],"#ffd575");
  driver(body,-.42,1.51,-2.43);
  for(const side of sides){
    for(const z of [-1.91,-.68,.55,1.78,2.96])body.box([side*.89,1.8,z],[.068,1.16,.084],ink);
    body.box([side*.85,1.8,-2.98],[.09,1.15,.1],ink);
    for(const z of [-1.9,1.89])wheel(body,side*.865,z,.39);
    body.box([side*.68,.64,-3.065],[.29,.18,.04],"#fff7bb");
    body.box([side*.73,.86,3.065],[.14,.4,.04],"#f45239");
  }
  body.box([0,.41,-3.08],[1.83,.145,.105],ink);
  for(const z of [-1.36,-.95])body.box([.91,1.36,z],[.042,2, .38],ink);
}

function sedan(body,panels) {
  panels.shell([[-1.75,.67,.32,.63],[-1.39,.79,.22,.76],[-.85,.78,.23,.83],
    [1.18,.78,.23,.86],[1.72,.72,.28,.76]],paint);
  body.box([0,1.03,.86],[1.34,.54,.57],glass);
  panels.box([0,1.4,.17],[1.28,.11,1.64],paint);
  driver(body,-.35,.86,-.13);
  body.box([0,.84,-.81],[1.35,.12,.2],ink);
  for(const side of sides) {
    for(const z of [-1.11,1.11]) wheel(body,side*.72,z,.31);
    body.rod([side*.695,.79,-.94],[side*.6,1.4,-.58],.042,ink);
    body.box([side*.66,1.065,.56],[.08,.59,.095],ink);
    body.box([side*.76,.97,-.65],[.18,.11,.15],rim);
    body.box([side*.51,.56,-1.749],[.28,.14,.04],"#fff7bb");
    body.box([side*.51,.65,1.72],[.35,.13,.032],"#fb5144");
  }
  body.box([0,.389,-1.755],[.78,.115,.036],ink);
  body.box([0,.45,1.724],[.39,.13,.03],ivory);
}

function scooter(body,panels) {
  for(const z of [-.66,.66])wheel(body,0,z,.294);
  panels.box([0,.59,.29],[.41,.33,.92],paint);
  panels.box([0,.67,-.44],[.4,.75,.19],paint,[.22,0,0]);
  body.box([0,.78,.29],[.4,.12,.77],rubber);
  body.box([0,.33,-.07],[.38,.1,.8],ink);
  body.rod([0,.3,-.67],[0,1.04,-.43],.07,rim);
  body.box([0,1.08,-.43],[.71,.08,.12],ink);
  body.cylinder([0,1.08,-.52],.12,.09,ivory,[Math.PI/2,0,0],10);
  body.box([0,.73,.77],[.24,.11,.05],"#fc6145");
  panels.box([0,1.09,.11],[.44,.52,.34],paint,[-.18,0,0]);
  body.cylinder([0,1.56,.015],.22,.36,ink,[0,0,0],10);
  body.cylinder([0,1.72,.015],.187,.05,rim,[0,0,0],10);
  body.box([0,1.57,-.151],[.32,.13,.126],"#6c9aa3");
  for(const side of sides) {
    const x=side*.2;
    body.rod([x,1.22,.05],[side*.28,1.07,-.43],.07,skin);
    body.rod([x,.88,.19],[x,.74,-.24],.097,ink);
    body.rod([x,.74,-.24],[x,.43,-.17],.084,ink);
  }
}

function makeFleet() {
  const fleet=createTraffic(Date.now()/1000);
  const batches=[];
  for(const [kind,build] of Object.entries({car:sedan,bus:shuttle,bike:scooter})) {
    const body=meshBuilder(),panels=meshBuilder();
    build(body,panels);
    const units=fleet.filter(vehicle=>vehicle.kind===kind);
    for(const unit of units)unit.tint=new Color(unit.color);
    batches.push({kind,units,body:body.finish(),panels:panels.finish()});
  }
  return {fleet,batches,model:new Object3D()};
}

// Two instanced draws per vehicle class, regardless of the number on the road.
// Drivers are baked into the cabin, and traffic never blocks player physics.
export default function CityTraffic({poseRef,multiplayer,district,visible=true}) {
  const {fleet,batches,model}=useMemo(makeFleet,[]);

  const view=useMemo(ambientView,[]);
  useFrame(({camera,scene},delta)=>{
    const active=visible && district.current?.visible;
    poseRef.current.transit=active ? fleet : null;
    if(!active)return;
    view.update(camera);
    const player=poseRef.current;
    advanceTraffic(fleet,Math.min(delta,.08),player,multiplayer.current.peers);
    const rangeSq=(scene.fog.far+6)**2;
    for(const batch of batches){
      const {bodyMesh,paintMesh,units}=batch;
      let count=0;
      for(const unit of units){
        if ((unit.x-camera.position.x)**2+(unit.z-camera.position.z)**2>rangeSq || !view.sees(unit.x,unit.z,5))continue;
        model.position.set(unit.x,.054,unit.z);
        model.rotation.set(0,Math.atan2(-unit.dx,-unit.dz),unit.kind==="bike"?-unit.lean:0,"YXZ");
        model.updateMatrix();
        bodyMesh.setMatrixAt(count,model.matrix);
        paintMesh.setMatrixAt(count,model.matrix);
        paintMesh.setColorAt(count,unit.tint);
        count++;
      }
      bodyMesh.count=paintMesh.count=count;
      if(count){
        for(const attr of [bodyMesh.instanceMatrix,paintMesh.instanceMatrix,paintMesh.instanceColor]){
          attr.clearUpdateRanges();
          attr.addUpdateRange(0,count*attr.itemSize);
          attr.needsUpdate=true;
        }
      }
    }
  });
  return <group visible={visible} name="Local transit">
    {batches.map(batch=><React.Fragment key={batch.kind}>
      <instancedMesh ref={node=>{batch.bodyMesh=node;}} args={[batch.body,undefined,batch.units.length]} frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={.77}/>
      </instancedMesh>
      <instancedMesh ref={node=>{batch.paintMesh=node;}} args={[batch.panels,undefined,batch.units.length]} frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={.41} metalness={.2}/>
      </instancedMesh>
    </React.Fragment>)}
  </group>;
}
