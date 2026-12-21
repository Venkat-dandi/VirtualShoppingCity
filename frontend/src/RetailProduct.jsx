import React, { useEffect, useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import retailUrl from "../../blender/output/retail-products.glb?url";

// One shared download serves both the physical shelves and the inspection viewer.
export function ProductMesh({ url, id, color, ...groupProps }) {
  const {scene} = useLoader(GLTFLoader, url);
  const sample = useMemo(() => {
    const source = scene.getObjectByProperty("name", id);
    if (!source) return null;
    const model = source.clone(true);
    model.position.set(0, 0, 0);
    const tinted = new Map();
    model.traverse(part => {
      if (!part.isMesh) return;
      part.castShadow = true;
      part.receiveShadow = true;
      function applyFinish(material) {
        if (!color || material.name !== "Headphone enamel") return material;
        if (!tinted.has(material)) {
          const copy = material.clone();
          copy.color.set(color);
          tinted.set(material, copy);
        }
        return tinted.get(material);
      }
      part.material = Array.isArray(part.material) ? part.material.map(applyFinish) : applyFinish(part.material);
    });
    return { model, tinted };
  }, [scene, id, color]);
  useEffect(() => () => sample?.tinted.forEach(material => material.dispose()), [sample]);
  if (!sample) return null;
  return <group {...groupProps} dispose={null}><primitive object={sample.model} /></group>;
}

export default function RetailProduct(props) {
  return <ProductMesh {...props} url={retailUrl}/>;
}
