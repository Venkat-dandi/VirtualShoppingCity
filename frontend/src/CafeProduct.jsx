import React from "react";
import {ProductMesh} from "./RetailProduct.jsx";
import cafeUrl from "../../blender/output/cafe-products.glb?url";

export default function CafeProduct(props){
  return <ProductMesh {...props} url={cafeUrl}/>;
}
