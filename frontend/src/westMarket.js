// Westworks opens off Market Street through a ten-metre-wide service lane.
export const westMarket = {
  id:"westworks", name:"Westworks Market", hint:"Follow Market Street west through the striped gateway.",
  x:-69, z:10, minX:-94, maxX:-46, minZ:-6, maxZ:26
};
// The two seams overlap so a capsule or tyre can cross with a safety margin.
export const westLane = {minX:-47,maxX:-35,minZ:5,maxZ:15};

export function insideWestMarket(x,z,margin=0) {
  return [westMarket,westLane].some(b=>x>=b.minX+margin && x<=b.maxX-margin &&
    z>=b.minZ+margin && z<=b.maxZ-margin);
}

export const westStalls = [
  {id:"print",name:"Kumo Paper",sign:"PAPER BAR",color:"#387f86",x:-57,z:-1,facing:1,
    items:["envelopes","washi","fountain-pen"]},
  {id:"pastry",name:"Honey & Rye",sign:"BAKEHOUSE",color:"#ac5f44",x:-80,z:-1,facing:1,
    items:["lemon-cake","sesame-baguette","choc-cookies"]},
  {id:"plant",name:"Fern House",sign:"THE GLASSHOUSE",color:"#557357",x:-57,z:21,facing:-1,
    items:["aloe","plant-mister","watering-can"]},
  {id:"clay",name:"Luna Ceramics",sign:"KILN & CLAY",color:"#736385",x:-80,z:21,facing:-1,
    items:["terra-bowl","side-plate","sage-teapot"]}
];
export const counterSpacing=2.15;
export function westCounterAt(x,z) {
  for(const stall of westStalls){
    const front=(z-stall.z)*stall.facing;
    if(front<1.8 || front>3.85 || Math.abs(x-stall.x)>counterSpacing*1.5)continue;
    const index=Math.max(0,Math.min(2,Math.round((x-stall.x)/counterSpacing)+1));
    return {id:stall.items[index],name:stall.name};
  }
  return null;
}

export const westBeds=[[-89,-1],[-89,21],[-69,-1],[-69,21],[-49,-1],[-49,21]];
export const westGatePosts=[[-40,4.8],[-40,15.2]];
