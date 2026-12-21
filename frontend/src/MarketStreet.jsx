import React, { useLayoutEffect, useMemo, useRef } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Color, Object3D } from "three";
import DuskLights from "./DuskLights.jsx";
import WestMarket from "./WestMarket.jsx";
import {westLane} from "./westMarket.js";
import { cityBounds, northEntrance, northLamps } from "./cityExpansion.js";
import { testDrivePark as park } from "./testDrivePark.js";

import {harborStart, harborLamps} from "./harbor.js";
import {trees, lamps, benches} from "./marketFixtures.js";
export {benches} from "./marketFixtures.js";

const allLamps = [...lamps, ...northLamps, ...harborLamps];
const halfWidth = (cityBounds.maxX-cityBounds.minX)/2, halfDepth = (cityBounds.maxZ-cityBounds.minZ)/2;
const centerX = cityBounds.minX+halfWidth, centerZ = cityBounds.minZ+halfDepth;

function makeStreet() {
  const boxes = [];
  const posts = [];
  const leaves = [];
  function box(x, y, z, w, h, d, color) {
    boxes.push({ position: [x, y, z], scale: [w, h, d], color });
  }
  function post(x, y, z, w, h, color) {
    posts.push({ position: [x, y, z], scale: [w, h, w], color });
  }

  box(centerX, -.06, (harborStart+northEntrance)/2, halfWidth*2, .20, harborStart-northEntrance, "#777f80");
  const paving = "#c5c1b5";
  const pavedBlocks = [[cityBounds.minX, 15], [19.6, cityBounds.maxX]];
  for (const [left, right] of pavedBlocks) {
    for (const [back, front] of [[northEntrance, 6.7], [13.3, harborStart]]) {
      box((left+right)/2, .065, (back+front)/2, right-left, .05, front-back, paving);
    }
  }
  // Paving edges and contrasting flush kerbs keep wheelchair-height paths continuous.
  for (const curbZ of [6.58, 13.42]) {
    for (const [left, right] of pavedBlocks) box((left+right)/2, .072, curbZ, right-left, .049, .24, "#ded9c7");
    for (let x = -28; x < 15; x += 2) {
      const slabCenter = curbZ < 10 ? 4.95 : 15.05;
      box(x, .092, slabCenter, .017, .003, 2.94, "#a6a598");
    }
  }
  for (const curbX of [14.88, 19.72]) {
    box(curbX, .072, (6.7+northEntrance)/2, .24, .049, 6.7-northEntrance, "#ded9c7");
    box(curbX, .072, (harborStart+13.3)/2, .24, .049, harborStart-13.3, "#ded9c7");
  }
  // Main pedestrian crossing at the café, with another on the intersection approach.
  for (const x of [0, 12.3]) {
    for (let i = 0; i < 9; i++) box(x, .044, 7.16+i*.71, 2.1, .006, .33, "#f1ecda");
  }
  for (let x = -35; x < 41; x += 4) {
    if (Math.abs(x) > 2 && (x < 10 || x > 21)) box(x, .044, 10, 1.5, .006, .09, "#e5dfc9");
  }
  for (let z = -4; z < harborStart-1; z += 4) {
    if (z < 6 || z > 14) box(17.3, .044, z, .09, .006, 1.3, "#e5dfc9");
  }
  for (const [x,z] of lamps) {
    const side = z < 10 ? 1 : -1;
    post(x, .24, z, .24, .29, "#3e5148");
    post(x, 1.88, z, .105, 3.36, "#354c46");
    box(x, 3.56, z+.24*side, .10, .09, .57, "#354c46");
    box(x, 3.48, z+.5*side, .36, .13, .42, "#41564c");
    box(x, 3.405, z+.5*side, .28, .03, .34, "#f2dfaa");
  }
  for (const [x,z] of trees) {
    box(x, .245, z, 1.25, .30, 1.1, "#ad8068");
    box(x, .406, z, 1.10, .025, .94, "#776956");
    post(x, 1.20, z, .16, 1.64, "#897057");
    const crowns = [[-.27,2.12,.04,.91,"#819975"], [.24,2.28,.02,.89,"#879f7d"], [0,2.72,-.10,.86,"#95ac82"]];
    for (const [dx,y,dz,radius,color] of crowns) {
      leaves.push({ position:[x+dx,y,z+dz], scale:[radius,radius*1.1,radius*.87], angle:x+y, color });
    }
  }
  for (const [x,z] of benches) {
    const side = z < 10 ? -1 : 1;
    for (const dx of [-.65,.65]) box(x+dx,.31,z,.10,.43,.41,"#405247");
    for (const dz of [-.16,0,.16]) box(x,.55,z+dz,1.78,.085,.135,"#a37c56");
    for (const dx of [-.65,.65]) box(x+dx,.75,z+.19*side,.085,.46,.075,"#405247");
    box(x,.87,z+.19*side,1.78,.16,.075,"#aa845d");
  }
  // A paved forecourt across the side street, with an open-sided flower stall.
  box(26,.099,1.1,11.8,.012,9.5,"#d4bfa2");
  for(let i=0;i<7;i++) box(15.35+i*.63,.105,4.5,.30,.009,1.7,"#efe8d4");
  box(29,.54,-1.14,2.84,.84,.84,"#907355");
  for (const x of [27.65,30.35]) post(x,1.28,-1.83,.075,2.36,"#715642");
  for (let i=0;i<9;i++) box(27.64+i*.34,2.44,-1.59,.35,.11,1.58,i%2?"#f3d8b4":"#b56557");
  box(29,2.04,-1.06,2.75,.34,.08,"#405d4d");
  for (let i=0;i<6;i++) {
    const x=27.98+i*.41;
    post(x,1.10,-1.04,.23,.29,"#a86f50");
    for(let j=0;j<3;j++) {
      const dx=(j-1)*.085;
      post(x+dx,1.32,-1.04,.018,.33,"#607b53");
      leaves.push({position:[x+dx,1.49+.04*(j%2),-1.04],scale:[.10,.08,.10],angle:i+j,color:["#e6a65a","#ac5267","#ead5ad"][i%3]});
    }
  }
  return { boxes, posts, leaves };
}

// One batch per shape keeps repeated props and road markings inexpensive.
export function Batch({parts, children, meshRef}) {
  const localMesh = useRef(null);
  const mesh = meshRef ?? localMesh;
  useLayoutEffect(() => {
    const matrix = new Object3D();
    const color = new Color();
    parts.forEach((part, index) => {
      matrix.position.fromArray(part.position);
      matrix.scale.fromArray(part.scale);
      matrix.rotation.y = part.angle ?? 0;
      matrix.updateMatrix();
      mesh.current.setMatrixAt(index, matrix.matrix);
      mesh.current.setColorAt(index, color.set(part.color));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [parts,mesh]);
  return <instancedMesh ref={mesh} args={[undefined,undefined,parts.length]} castShadow receiveShadow>
    {children}<meshStandardMaterial flatShading roughness={.88}/>
  </instancedMesh>;
}

export default function MarketStreet({dusk,zone,onInspect}) {
  const street = useMemo(makeStreet, []);
  return <>
    <WestMarket zone={zone} onInspect={onInspect}/>
    <DuskLights dusk={dusk} lamps={allLamps}/>
    <Batch parts={street.boxes}><boxGeometry/></Batch>
    <Batch parts={street.posts}><cylinderGeometry args={[.5,.5,1,8]}/></Batch>
    <Batch parts={street.leaves}><icosahedronGeometry args={[1,0]}/></Batch>
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[halfWidth,.5,halfDepth]} position={[centerX,-.4,centerZ]}/>
      {[[cityBounds.minZ,westLane.minZ],[westLane.maxZ,cityBounds.maxZ]].map(([from,to])=><CuboidCollider key={"west"+from} args={[.1,4,(to-from)/2]} position={[cityBounds.minX-.1,3,(to+from)/2]}/>)}
      {[[cityBounds.minZ,park.z-park.roadHalfWidth],[park.z+park.roadHalfWidth,103],[117,cityBounds.maxZ]].map(([from,to])=><CuboidCollider key={from} args={[.1,4,(to-from)/2]} position={[cityBounds.maxX+.1,3,(to+from)/2]}/>)}
      {[cityBounds.minZ-.1,cityBounds.maxZ+.1].map(z=><CuboidCollider key={z} args={[halfWidth,4,.1]} position={[centerX,3,z]}/>)}
      {trees.map(([x,z])=><CuboidCollider key={x} args={[.625,.15,.55]} position={[x,.245,z]}/>)}
      {lamps.map(([x,z])=><CuboidCollider key={x} args={[.08,1.73,.08]} position={[x,1.82,z]}/>)}
      {benches.map(([x,z])=><CuboidCollider key={x+","+z} args={[.89,.40,.235]} position={[x,.49,z]}/>)}
    </RigidBody>
  </>;
}

