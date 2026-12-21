import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ConvexHullCollider, CuboidCollider, RigidBody } from "@react-three/rapier";
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Object3D, Shape, SRGBColorSpace } from "three";
import { Batch } from "./MarketStreet.jsx";
import { cityBuildings } from "./cityBuildings.js";

const palettes = [
  ["#a9634e", "#38585b", "#ead7af"], ["#7b9384", "#525f4b", "#e2cfab"],
  ["#c4966c", "#394e66", "#f1dfb8"], ["#93808c", "#5a4755", "#edd7b4"],
  ["#aca18a", "#485b59", "#f2e4c8"], ["#8398a3", "#794d46", "#ead3b2"]
];
const roof = "#515b5a";
const glass = "#526e73";
const plinth = "#8d8271";

const gable = new Shape();
gable.moveTo(-.5, 0); gable.lineTo(0, 1); gable.lineTo(.5, 0); gable.closePath();
const arch = new Shape();
arch.moveTo(-.5, 0); arch.absellipse(0, 0, .5, 1, Math.PI, 0, true); arch.closePath();
const extrusion = {depth: 1, bevelEnabled: false, curveSegments: 6};

function buildBlock(buildings) {
  const boxes = [], gables = [], arches = [], windows = [], roofBoxes = [];
  for (const building of buildings) {
    const {index, style, floors, facing, width: w, depth: d, height: h, x, z} = building;
    const [wall, paint, stone] = palettes[(index + style) % palettes.length];
    const front = d / 2;
    function part(target, dx, y, dz, width, height, depth, color) {
      target.push({position: [x + dx, y, z + dz * facing], scale: [width, height, depth], color});
    }
    const box = (...args) => part(boxes, ...args);
    const roofBox = (...args) => {
      box(...args);
      roofBoxes.push(boxes[boxes.length-1]);
    };
    const pane = (lit, ...args) => part(lit ? windows : boxes, ...args, glass);
    const cornice = (y, thickness, overhang, color) => box(0, y, 0, w + overhang, thickness, d + overhang, color);
    const roofSlab = (y, thickness, overhang, color) => roofBox(0, y, 0, w + overhang, thickness, d + overhang, color);

    box(0,h/2,0,w,h,d,wall);
    cornice(.29,.48,.08,plinth);
    cornice(3.04,.16,.16,stone);
    // Recessed-looking door and two narrow shop windows, with a separate transom.
    const entry = w * .19 * (index % 2 ? 1 : -1);
    box(entry,1.16,front+.04,1.1,2.2,.1,stone);
    box(entry,1.13,front+.10,.88,2.04,.06,paint);
    box(entry,1.48,front+.14,.65,.84,.025,glass);
    box(entry+.28,1.02,front+.16,.055,.2,.035,"#cfa75f");
    const displayX = -entry;
    const displayWidth = Math.min(w*.38, 2.35);
    box(displayX,1.39,front+.05,displayWidth,1.65,.12,stone);
    pane(true,displayX,1.39,front+.13,displayWidth-.13,1.49,.04);
    box(displayX,1.39,front+.17,.055,1.50,.04,paint);
    box(displayX,.56,front+.12,displayWidth+.16,.11,.25,stone);
    box(0,2.65,front+.12,w*.9,.58,.19,paint);

    const bays = w > 6 ? 3 : 2;
    const bay = w / (bays + .32);
    for (let floor=0; floor<floors; floor++) {
      const y = 4.06 + floor * 1.95;
      for (let col=0; col<bays; col++) {
        const dx = (col - (bays-1)/2)*bay;
        const ww = Math.min(1.18, bay*.69);
        box(dx,y,front+.042,ww+.14,1.31,.09,stone);
        pane((col+floor+index)%3===0,dx,y,front+.104,ww,1.15,.042);
        box(dx,y,front+.139,.045,1.17,.033,paint);
        box(dx,y-.67,front+.12,ww+.3,.105,.28,stone);
        if (style === 0 && floor === floors-1) {
          // Half-round fanlights above the stone-framed windows.
          part(arches,dx,y+.65,front+.17,ww,.32,.055,paint);
        } else if (style === 1 && floor === 0) {
          box(dx,y-.51,front+.22,ww+.2,.25,.42,paint);
          box(dx,y-.34,front+.2,ww+.05,.13,.32,"#738756");
        }
        pane((index+floor+col)%4===0,dx,y,-front-.035,ww*.84,1.02,.075);
      }
      // Alley-facing façades remain detailed on both sides of a block.
      for (const side of [-1,1]) for (const dz of [-d*.23,d*.23]) {
        box(side*(w/2+.037),y,dz,.08,.98,.82,glass);
        box(side*(w/2+.072),y-.53,dz,.15,.10,1.02,stone);
      }
    }
    if (style === 0) {
      roofSlab(h-.12,.16,.26,stone);
      roofSlab(h+.10,.26,.14,paint);
      roofBox(0,h+.47,front-.13,w*.52,.55,.25,wall);
      roofBox(0,h+.78,front-.13,w*.58,.12,.34,stone);
      for (const side of [-1,1]) box(side*(w/2-.13),1.64,front+.08,.24,2.86,.18,stone);
    } else if (style === 1) {
      // Roof prisms use a unit extrusion extending along positive world Z.
      gables.push({position:[x,h,z-d/2-.11],scale:[w+.22,1.38,d+.22],color:"#845b51"});
      roofBox(w*.27,h+1.28,-d*.24,.48,1.58,.54,wall);
      roofBox(w*.27,h+2.10,-d*.24,.60,.14,.65,stone);
    } else if (style === 2) {
      // Clerestory roof and clerestory side glazing on the old workshops.
      roofSlab(h+.04,.16,.23,roof);
      for (const dx of [-w*.25,w*.25]) {
        roofBox(dx,h+.38,0,w*.35,.67,d*.76,paint);
        box(dx,h+.43,front*.76+.03,w*.29,.37,.08,glass);
        gables.push({position:[x+dx,h+.70,z-d*.4],scale:[w*.43,.52,d*.8],color:roof});
      }
      box(0,2.29,front+.30,w*.91,.10,.69,stone);
    } else {
      // Stepped Art Deco crown with brass fins and a projecting entrance canopy.
      roofSlab(h+.03,.20,.22,stone);
      for (let tier=0;tier<3;tier++) roofBox(0,h+.32+tier*.45,front-.57,w*(.73-tier*.16),.49,1.3,wall);
      for (const dx of [-.24,0,.24]) box(dx,h+.35,front+.13,.075,1.5-Math.abs(dx),.14,stone);
      box(0,2.26,front+.34,w*.93,.18,.83,paint);
      box(0,2.25,front+.77,w*.93,.075,.06,"#dab877");
    }
    // Downpipes and back doors give the cross-passages human scale.
    box(w*.44,h/2,-front-.06,.078,h-.18,.085,roof);
    box(-w*.17,1.08,-front-.045,.88,1.99,.10,paint);
  }
  const roofHulls = gables.map(({position,scale:[width,height,depth]}) => ({
    position, vertices: new Float32Array([
      -width/2,0,0, 0,height,0, width/2,0,0,
      -width/2,0,depth, 0,height,depth, width/2,0,depth
    ])
  }));
  // Prefixes of the same instance buffer serve all three detail levels.
  // The roof profile and building mass remain in every level.
  const roofs = new Set(roofBoxes);
  const skyline = [], frontage = [], trim = [];
  for (const box of boxes) {
    const [w,h,d] = box.scale;
    if (roofs.has(box) || Math.min(w,h,d) > 2) skyline.push(box);
    else if (Math.min(w,h) >= .45 || Math.min(h,d) >= .45 || Math.min(w,d) >= .45) frontage.push(box);
    else trim.push(box);
  }
  return {boxes:[...skyline,...frontage,...trim], skylineCount:skyline.length,
    frontageCount:skyline.length+frontage.length, gables, arches, windows, roofBoxes, roofHulls};
}

const allBlocks = [...new Set(cityBuildings.map(building => building.blockId))].map(id => {
  const buildings = cityBuildings.filter(building => building.blockId === id);
  return {id, buildings, ...buildBlock(buildings)};
});

function LitWindows({dusk}) {
  const mesh = useRef(null);
  const parts = useMemo(() => allBlocks.flatMap(block => block.windows), []);
  useLayoutEffect(() => {
    const transform = new Object3D();
    parts.forEach(({position,scale},i) => {
      transform.position.fromArray(position);
      transform.scale.fromArray(scale);
      transform.updateMatrix();
      mesh.current.setMatrixAt(i, transform.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [parts]);
  useFrame(() => {
    mesh.current.material.emissiveIntensity = (dusk?.current ?? 0) * .78;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, parts.length]}>
    <boxGeometry/><meshStandardMaterial color={glass} emissive="#ffd69b" emissiveIntensity={0} roughness={.65}/>
  </instancedMesh>;
}

function BlockArchitecture({block}) {
  const mesh = useRef(null), arches = useRef(null);
  const bounds = useMemo(() => ({
    left:Math.min(...block.buildings.map(b=>b.x-b.width/2)),
    right:Math.max(...block.buildings.map(b=>b.x+b.width/2)),
    back:Math.min(...block.buildings.map(b=>b.z-b.depth/2)),
    front:Math.max(...block.buildings.map(b=>b.z+b.depth/2))
  }), [block]);
  useFrame(({camera}) => {
    const {x,z} = camera.position;
    const dx = Math.max(bounds.left-x,0,x-bounds.right);
    const dz = Math.max(bounds.back-z,0,z-bounds.front);
    const distanceSq = dx*dx+dz*dz;
    const batch = mesh.current;
    // Hysteresis keeps fine trim stable when walking along a boundary.
    const close = batch.count===block.boxes.length ? 40 : 36;
    const far = batch.count===block.skylineCount ? 73 : 79;
    batch.count = distanceSq < close*close ? block.boxes.length :
      distanceSq < far*far ? block.frontageCount : block.skylineCount;
    if (arches.current) arches.current.visible = batch.count===block.boxes.length;
  });
  return <group name={block.id}>
    <Batch parts={block.boxes} meshRef={mesh}><boxGeometry/></Batch>
    {block.gables.length > 0 && <Batch parts={block.gables}><extrudeGeometry args={[gable,extrusion]}/></Batch>}
    {block.arches.length > 0 && <Batch parts={block.arches} meshRef={arches}><extrudeGeometry args={[arch,extrusion]}/></Batch>}
  </group>;
}

// One canvas atlas and one mesh draw all the painted signboards in the extension.
function ShopSigns() {
  const {texture, geometry} = useMemo(() => {
    const canvas = document.createElement("canvas");
    const columns = 4, cellWidth = 256, cellHeight = 64;
    canvas.width = columns * cellWidth;
    canvas.height = 2 ** Math.ceil(Math.log2(Math.ceil(cityBuildings.length/columns) * cellHeight));
    const ctx = canvas.getContext("2d");
    const positions = [], uvs = [], indices = [];
    for (const [i,b] of cityBuildings.entries()) {
      const left = i % columns * cellWidth, top = Math.floor(i / columns) * cellHeight;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = b.style % 2 ? "bold 28px Georgia" : "600 27px Arial";
      ctx.fillStyle = "#fff1ce";
      ctx.fillText(b.name.toUpperCase(), left+128, top+33, cellWidth-12);
      const half = Math.min(3, b.width*.41), midZ = b.z + (b.depth/2+.22)*b.facing;
      for (const [side,y] of [[-1,2.39],[1,2.39],[1,2.91],[-1,2.91]]) {
        positions.push(b.x+side*half*b.facing,y,midZ);
      }
      const u0 = left/canvas.width, u1 = (left+cellWidth)/canvas.width;
      const v0 = 1-(top+cellHeight)/canvas.height, v1 = 1-top/canvas.height;
      uvs.push(u0,v0,u1,v0,u1,v1,u0,v1);
      indices.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions,3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return {texture,geometry};
  }, []);
  useEffect(() => () => {texture.dispose(); geometry.dispose();}, [texture,geometry]);
  return <mesh geometry={geometry}>
    <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false}/>
  </mesh>;
}

export default function CityBlocks({dusk}) {
  return <group name="Northern city blocks">
    {allBlocks.map(block => <BlockArchitecture key={block.id} block={block}/>)}
    <LitWindows dusk={dusk}/><ShopSigns/>
    <RigidBody type="fixed" colliders={false}>
      {cityBuildings.map(b => <CuboidCollider key={b.id} name={b.name} position={[b.x,b.height/2,b.z]}
        args={[b.width/2+.05,b.height/2,b.depth/2+.10]}/>)}
      {allBlocks.map(({id,roofBoxes,roofHulls}) => <React.Fragment key={id}>
        {roofBoxes.map(({position,scale},i) => <CuboidCollider key={"box"+i} position={position} args={scale.map(n=>n/2)}/>)}
        {roofHulls.map(({position,vertices},i) => <ConvexHullCollider key={"gable"+i} position={position} args={[vertices]}/>)}
      </React.Fragment>)}
    </RigidBody>
  </group>;
}
