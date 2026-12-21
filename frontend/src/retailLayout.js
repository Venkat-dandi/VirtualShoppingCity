import {shops} from "./district.js";
import {arcades} from "./arcades.js";

export const retailFootprint={left:-3.9,right:3.9,back:-7.8,front:3};
export const retailStores=shops.filter(shop=>shop.id!=="clothing");
export const cafeDisplays=[
  {id:"house-blend",x:0,z:-.46},{id:"decaf",x:2.25,z:-.46},
  {id:"butter-croissant",x:.78,z:-.46},{id:"berry-muffin",x:1.51,z:-.46}
];
export const specialtyProducts=new Set(arcades.map(shop=>shop.id));
export const cafeProducts=new Set(cafeDisplays.map(slot=>slot.id));
export const modeledProducts=new Set([...retailStores.flatMap(shop=>shop.items),...specialtyProducts,...cafeProducts]);
export function retailDisplays(shop){
  return shop.items.map((id,i)=>({id,x:(i-1)*2.35,z:-5.8}));
}
export function insideRetail(x,z){
  const r=retailFootprint;
  return x>r.left && x<r.right && z>r.back && z<=r.front;
}
