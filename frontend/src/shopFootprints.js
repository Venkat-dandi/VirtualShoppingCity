import {shops} from "./district.js";
import {loomRooms} from "./loomLayout.js";
import {retailFootprint} from "./retailLayout.js";

// Store rotations are 0 or π. Rectangle centres face the same way as the door.
export const shopFootprints=shops.flatMap(shop=>{
  const facing=Math.cos(shop.rotation);
  return (shop.id==="clothing"?loomRooms:[retailFootprint]).map((room,i)=>({
    id:shop.id+i,x:shop.x+facing*(room.left+room.right)/2,z:shop.z+facing*(room.back+room.front)/2,
    width:room.right-room.left,depth:room.front-room.back,height:shop.id==="mall"?5.75:shop.id==="clothing"?4:4.10
  }));
});
