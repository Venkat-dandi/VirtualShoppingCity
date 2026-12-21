import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, MathUtils } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const linen = "#f1dfb9";
const apron = "#365c4b";
const leather = "#9f754f";
const skin = "#ae7555";
const hair = "#4c3c34";

function buildUniform() {
  const parts = [];
  function piece(geometry, position, size, tint, angle = 0) {
    geometry.scale(...size).rotateZ(angle).translate(...position);
    const color = new Color(tint);
    const data = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i);
    geometry.setAttribute("color", new Float32BufferAttribute(data, 3));
    parts.push(geometry);
  }
  const box = (pos, size, tint, angle) => piece(new BoxGeometry().toNonIndexed(), pos, size, tint, angle);
  const rounded = (pos, size, tint) => piece(new IcosahedronGeometry(.5, 1), pos, size, tint);
  function finish() {
    const merged = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    parts.length = 0;
    return merged;
  }

  for (const side of [-1, 1]) {
    box([side*.112,.41,0], [.19,.72,.22], "#434c49");
    box([side*.112,.07,.038], [.20,.14,.31], "#564738");
  }
  box([0,1.06,0], [.47,.60,.30], linen);
  box([0,.82,.15], [.48,.50,.046], apron);
  box([0,1.16,.161], [.32,.33,.035], apron);
  for (const side of [-1, 1]) {
    box([side*.142,1.326,.124], [.042,.12,.078], leather, side*.14);
    box([side*.132,1.28,.185], [.033,.033,.012], "#d6b37a");
  }
  box([.042,1.15,.184], [.14,.083,.02], "#4c715b");
  box([.12,1.22,.185], [.09,.038,.018], "#d2b285");
  box([0,1.40,0], [.15,.14,.16], skin);
  rounded([0,1.61,.004], [.40,.43,.38], skin);
  rounded([0,1.73,-.014], [.42,.24,.38], hair);
  rounded([-.102,1.80,-.094], [.21,.21,.20], hair);
  for (const side of [-1, 1]) {
    box([side*.074,1.626,.173], [.030,.033,.023], hair);
    box([side*.073,1.661,.167], [.059,.015,.023], hair, side*.10);
  }
  box([0,1.583,.183], [.055,.065,.052], skin);
  box([0,1.532,.167], [.066,.014,.012], "#854b3d");
  box([.272,1.15,0], [.15,.31,.18], linen, .06);
  box([.291,.974,.016], [.15,.078,.19], "#decca7");
  rounded([.297,.827,.027], [.124,.28,.15], skin);
  const body = finish();

  box([0,-.12,0], [.15,.29,.18], linen);
  box([0,-.252,0], [.156,.075,.187], "#decca7");
  const sleeve = finish();
  rounded([0,-.116,0], [.114,.25,.126], skin);
  rounded([0,-.255,0], [.146,.16,.092], skin);
  rounded([.077,-.237,.006], [.065,.092,.069], skin);
  return { body, sleeve, forearm: finish() };
}

export default function ShopkeeperModel({ wave }) {
  const shoulder = useRef(null);
  const elbow = useRef(null);
  const uniform = useMemo(buildUniform, []);
  useEffect(() => () => Object.values(uniform).forEach(part => part.dispose()), [uniform]);

  useFrame(({clock}) => {
    const t = Math.max(0, wave.current);
    const raised = MathUtils.smoothstep(t, 0, .20) * (1 - MathUtils.smoothstep(t, .74, 1));
    const swing = Math.sin(MathUtils.clamp((t - .18) / .60, 0, 1) * 4 * Math.PI);
    const idle = .016 * Math.sin(clock.elapsedTime * 2);
    shoulder.current.rotation.z = -.09 + idle * (1 - raised) - 1.62 * raised;
    elbow.current.rotation.z = -.08 - (1.15 + .42 * swing) * raised;
  });

  return <group name="Aproned barista" scale-x={-1}>
    <mesh geometry={uniform.body} receiveShadow><meshStandardMaterial vertexColors flatShading/></mesh>
    <group name="Greeting arm" ref={shoulder} position={[-.255,1.302,0]}>
      <mesh geometry={uniform.sleeve} receiveShadow><meshStandardMaterial vertexColors flatShading/></mesh>
      <group name="Waving forearm" ref={elbow} position={[0,-.265,0]}>
        <mesh geometry={uniform.forearm} receiveShadow><meshStandardMaterial vertexColors flatShading/></mesh>
      </group>
    </group>
  </group>;
}

