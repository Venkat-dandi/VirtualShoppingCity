import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, MathUtils } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const looks = [
  {
    coat: "#cd963f", trim: "#b98238", skin: "#986849", trousers: "#43585a", boots: "#544536", height: 1,
    details: () => [
      box([.22,.09,.23], [0,.49,0], "#427361"),
      box([.08,.21,.035], [-.08,.37,-.151], "#427361"),
      round([.44,.23,.42], [0,.84,.018], "#aa5e48"),
      box([.34,.038,.18], [0,.80,-.15], "#aa5e48"),
    ],
  },
  {
    coat: "#447f74", trim: "#325e57", skin: "#b68160", trousers: "#504955", boots: "#463b38", height: .94,
    details: () => [
      round([.42,.30,.40], [0,.85,0], "#693e5a"),
      box([.31,.36,.17], [0,.20,.22], "#ac7549"),
      box([.25,.12,.055], [0,.12,.31], "#8a603d"),
      ...[-1,1].map(side => box([.043,.45,.035], [side*.14,.23,-.154], "#785537")),
    ],
  },
  {
    coat: "#526d8b", trim: "#3f5874", skin: "#81573f", trousers: "#89735b", boots: "#424141", height: 1.045,
    details: () => [
      round([.40,.21,.39], [0,.835,.017], "#443731"),
      round([.19,.20,.19], [0,.95,.11], "#443731"),
      // Strap endpoints follow the cream satchel hanging on the left hip.
      box([.055,.65,.032], [0,0,0], "#cbbb91").rotateZ(-.56).translate(0,.21,-.155),
      box([.23,.24,.13], [-.16,-.014,-.2], "#e6d6ab"),
      box([.24,.075,.04], [-.16,.07,-.263], "#cabb94"),
    ],
  },
  {
    coat: "#975457", trim: "#82464c", skin: "#c79373", trousers: "#384b48", boots: "#614d3d", height: .98,
    details: () => [
      round([.39,.15,.38], [0,.805,.035], "#67544b"),
      round([.58,.06,.52], [0,.815,0], "#d3b983"),
      round([.38,.20,.36], [0,.89,0], "#e2c994"),
      box([.16,.07,.04], [.095,.34,-.155], "#dcb6a1"),
    ],
  },
];

function shape(geometry, size, position, tint) {
  geometry.scale(...size);
  geometry.translate(...position);
  const color = new Color(tint);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) {
    color.toArray(colors, i);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

function box(size, position, tint) {
  return shape(new BoxGeometry().toNonIndexed(), size, position, tint);
}

function round(size, position, tint) {
  return shape(new IcosahedronGeometry(.5, 1), size, position, tint);
}

// Each articulated joint draws all its differently coloured parts as a single mesh.
function joint(parts) {
  const geometry = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return geometry;
}

export default function PedestrianModel({ speed, variant = 0 }) {
  const look = looks[variant % looks.length] ?? looks[0];
  const {coat, trim, skin, trousers, boots, height} = look;
  const torso = useRef(null);
  const arms = useRef([]);
  const legs = useRef([]);
  const phase = useRef(variant * Math.PI / 3);
  const blend = useRef(0);
  const geometry = useMemo(() => ({
    torso: joint([
      box([.45,.55,.30], [0,.19,0], coat),
      box([.47,.09,.31], [0,-.07,0], trim),
      round([.39,.43,.38], [0,.70,0], skin),
      ...look.details(),
      box([.054,.060,.062], [0,.68,-.171], skin),
      ...[-1,1].map(side => box([.028,.028,.027], [side*.071,.726,-.168], "#382d29")),
    ]),
    arm: joint([
      box([.14,.35,.18], [0,-.15,0], coat),
      box([.13,.09,.17], [0,-.34,0], trim),
      round([.12,.15,.14], [0,-.42,0], skin),
    ]),
    leg: joint([
      box([.18,.61,.205], [0,-.29,0], trousers),
      box([.19,.15,.29], [0,-.625,-.034], boots),
    ]),
  }), [look]);
  useEffect(() => () => Object.values(geometry).forEach(part => part.dispose()), [geometry]);

  useFrame(({clock}, delta) => {
    const dt = Math.min(delta, .12);
    const v = Math.abs(speed.current);
    phase.current = (phase.current + v * dt * Math.PI * 2 / (1.38 * height)) % (Math.PI * 2);
    blend.current = MathUtils.damp(blend.current, Math.min(1, v / .9), 10, dt);
    const swing = Math.sin(phase.current) * blend.current;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      legs.current[i].rotation.x = side * swing * .49;
      arms.current[i].rotation.x = -side * swing * .31;
    }
    const breath = .007 * Math.sin(clock.elapsedTime * 2.4 + variant);
    torso.current.position.y = .76 + (1 - blend.current) * breath
      + .015 * blend.current * Math.abs(Math.sin(phase.current));
  });

  return <group name="Market pedestrian" scale={height}>
    <mesh rotation-x={-Math.PI/2} position-y={.007} scale={[.3,.22,1]}>
      <circleGeometry args={[1,12]}/>
      <meshBasicMaterial color="#473e32" transparent opacity={.17} depthWrite={false}/>
    </mesh>
    <group ref={torso} position-y={.76}>
      <mesh geometry={geometry.torso} receiveShadow><meshStandardMaterial vertexColors flatShading/></mesh>
      {[-1,1].map((side,i) => <mesh key={side} ref={mesh => { arms.current[i] = mesh; }}
        geometry={geometry.arm} position={[side*.285,.40,0]} receiveShadow>
        <meshStandardMaterial vertexColors flatShading/>
      </mesh>)}
    </group>
    {[-1,1].map((side,i) => <mesh key={side} ref={mesh => { legs.current[i] = mesh; }}
      geometry={geometry.leg} position={[side*.107,.7,0]} receiveShadow>
      <meshStandardMaterial vertexColors flatShading/>
    </mesh>)}
  </group>;
}

