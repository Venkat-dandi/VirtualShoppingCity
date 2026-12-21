import {westCounterAt} from "./westMarket.js";

// Window counters face the pedestrian pavement. Positive facing points south (+Z).
export const arcades = [
  ["Kumo Paper","paper-cranes","Origami Paper Set",180,-31,0,1,"#477a81"],
  ["Honey & Rye","honey-roll","Honey Swirl Roll",95,-24,0,1,"#b57950"],
  ["Needle & Groove","jazz-record","Evening Jazz EP",620,-17,0,1,"#805b72"],
  ["Starling Optics","sky-chart","Pocket Star Chart",240,37,0,1,"#536e90"],
  ["Pocket Planet","comet-pin","Enamel Comet Pin",190,-31,20,-1,"#5d657f"],
  ["Fern House","fern-pot","Potted Maidenhair Fern",340,-24,20,-1,"#587659"],
  ["Ink & Tide","street-print","Market Street Art Print",280,-17,20,-1,"#397981"],
  ["Chai Corner","masala-chai","Masala Chai",65,12,20,-1,"#b46645"],
  ["Luna Ceramics","moon-cup","Moon Glaze Cup",460,23,20,-1,"#667cad"],
  ["Ribbon Room","silk-ribbon","Woven Hair Ribbon",120,30,20,-1,"#b16e82"],
  ["Sundial Books","city-poems","City Poems",320,37,20,-1,"#656e52"]
].map(([name,id,item,price,x,z,facing,color],i)=>({name,id,item,price,x,z,facing,color,levels:1+(i*7)%3}));
export function counterAt(x,z) {
  return arcades.find(s=>Math.abs(x-s.x)<1.65 && (z-s.z)*s.facing>2.75 && (z-s.z)*s.facing<4.8) ?? westCounterAt(x,z);
}

