import React from "react";
import {ProductMesh} from "./RetailProduct.jsx";
import library from "../../blender/output/arcade-signatures.glb?url";

export default function SpecialtyProduct(props) {
  return <ProductMesh {...props} url={library}/>;
}
