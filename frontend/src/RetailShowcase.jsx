import React,{Suspense,useState} from "react";
import {Canvas} from "@react-three/fiber";
import RetailProduct from "./RetailProduct.jsx";
import SpecialtyProduct from "./SpecialtyProduct.jsx";
import CafeProduct from "./CafeProduct.jsx";
import {specialtyProducts,cafeProducts} from "./retailLayout.js";

export default function RetailShowcase({product,color,items,onSelect}){
  const [turn,setTurn]=useState(.25);
  const index=items.indexOf(product.id);
  const Model=cafeProducts.has(product.id)?CafeProduct:specialtyProducts.has(product.id)?SpecialtyProduct:RetailProduct;
  const select=step=>onSelect(items[(index+step+items.length)%items.length]);
  return <section className="loom-gallery" aria-label="Product inspection">
    <div className="loom-stage" onPointerDown={e=>{if(e.button===0)e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{if(e.buttons===1 && e.currentTarget.hasPointerCapture(e.pointerId))setTurn(v=>v+e.movementX*.018);}}>
      <Canvas frameloop="demand" dpr={[1,1.5]} camera={{position:[0,.86,2.15],fov:33}} onCreated={({camera})=>camera.lookAt(0,.37,0)}>
        <ambientLight intensity={1.5}/><directionalLight position={[2,4,3]} intensity={2.8}/>
        <directionalLight position={[-2,2,-2]} intensity={1.8}/>
        <Suspense fallback={null}><Model id={product.id} color={color} rotation-y={turn}/></Suspense>
      </Canvas>
    </div>
    {items.length>1 && <div className="loom-stage-controls"><button aria-label="Previous display" onClick={()=>select(-1)}>←</button>
      <span>{index+1} / {items.length}</span><button aria-label="Next display" onClick={()=>select(1)}>→</button></div>}
    <div className="loom-turn-help"><span>Drag to rotate</span><button onClick={()=>setTurn(v=>v+Math.PI)}>Turn 180°</button></div>
  </section>;
}
