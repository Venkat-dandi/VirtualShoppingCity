import { blocks } from "./cityExpansion.js";

const plot = blocks.find(block => block.id === "north-0-1");

export const basketballCourt = {
  id:"basketball", name:"Finch Park Hoops", blockId:plot.id,
  x:plot.x, z:plot.z, width:13, depth:20, color:"#548c86",
  hint:"Enter the court in Station Quarter to shoot hoops. Drag to aim and release to shoot."
};
