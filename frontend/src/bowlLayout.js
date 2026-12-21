import {mallSite} from "./mallSite.js";
import {mallStores} from "./mallStores.js";

export const laneCount=6;
export const laneX=i=>(i-(laneCount-1)/2)*3.8;
export const bowlFloor=88;
export const bowlShop=mallStores.find(s=>s.kind==="bowling");
export const bowlDoor={...bowlShop,id:"bowling",x:mallSite.x+bowlShop.x,z:mallSite.z+bowlShop.z};
export const bowlOrigin=[0,bowlFloor,17];
export const ballColors={10:"#fc497d",12:"#00e6d5",14:"#ffc338"};
