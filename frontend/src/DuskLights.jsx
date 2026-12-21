import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, Object3D } from "three";
import { shops } from "./district.js";

// One small falloff texture serves every pool and window on the block.
function lightFalloff() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [radius, alpha] of [[0, 1], [.35, .75], [.72, .22], [1, 0]]) {
    gradient.addColorStop(radius, `rgba(255,255,255,${alpha})`);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

function placeFixtures(lamps) {
  const pools = [], windows = [], lenses = [];
  const horizontal = -Math.PI / 2;
  for (const [x, z] of lamps) {
    const bulbZ = z + (z < 10 ? .5 : -.5);
    pools.push({x, y: .104, z: bulbZ, w: 4.6, h: 4.9, pitch: horizontal});
    lenses.push({x, y: 3.388, z: bulbZ, w: .28, h: .34, pitch: -horizontal});
  }
  // The café GLB uses a slightly wider opening and taller sill.
  const cafe = {x: 0, z: 0, rotation: 0, cafe: true};
  for (const shop of [cafe, ...shops]) {
    const sin = Math.sin(shop.rotation), cos = Math.cos(shop.rotation);
    function place(dx, y, dz, w, h, pitch = 0) {
      return {x: shop.x + dx*cos + dz*sin, y, z: shop.z - dx*sin + dz*cos,
        w, h, pitch, yaw: shop.rotation};
    }
    for (const side of [-1, 1]) {
      windows.push(place(side * (shop.cafe ? 2.565 : 2.53), 1.83, shop.cafe ? 2.98 : 2.955,
        shop.cafe ? 3.30 : 2.84, shop.cafe ? 1.98 : 2.35));
    }
    pools.push(place(0, .105, 3.55, 2.8, 2.9, horizontal));
    if (!shop.cafe) {
      for (const dx of [-2.6, 0, 2.6]) {
        lenses.push(place(dx, 3.286, .4, .30, .30, -horizontal));
      }
    }
  }
  return {pools, windows, lenses};
}

function GlowBatch({name, parts, dusk, map, strength, color}) {
  const mesh = useRef(null);
  useLayoutEffect(() => {
    const transform = new Object3D();
    for (const [i, part] of parts.entries()) {
      transform.position.set(part.x, part.y, part.z);
      transform.scale.set(part.w, part.h, 1);
      transform.rotation.set(part.pitch ?? 0, part.yaw ?? 0, 0, "YXZ");
      transform.updateMatrix();
      mesh.current.setMatrixAt(i, transform.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [parts]);
  useFrame(() => {
    const level = dusk?.current ?? 0;
    mesh.current.visible = level > .001;
    mesh.current.material.opacity = strength * level;
  });
  return <instancedMesh ref={mesh} name={name} visible={false} renderOrder={1} args={[undefined, undefined, parts.length]}>
    <planeGeometry/>
    <meshBasicMaterial map={map} transparent depthWrite={false} blending={AdditiveBlending}
      color={color} toneMapped={false}/>
  </instancedMesh>;
}

export default function DuskLights({dusk, lamps}) {
  const fixtures = useMemo(() => placeFixtures(lamps), [lamps]);
  const texture = useMemo(lightFalloff, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return <>
    <GlowBatch name="Street and entrance light pools" parts={fixtures.pools} dusk={dusk} map={texture} strength={.54} color="#ffcd91"/>
    <GlowBatch name="Shop window glow" parts={fixtures.windows} dusk={dusk} map={texture} strength={.39} color="#ffbd77"/>
    <GlowBatch name="Street and pendant lamp lenses" parts={fixtures.lenses} dusk={dusk} strength={.95} color="#ffebc0"/>
  </>;
}
