// Coordinates relative to the rotunda. Store +Z points back towards the atrium.
const ground=[
  null,
  ["Atelier No. 1","style","#894835","clay-tee indigo-tote cream-cap"],
  ["Tide Lanes","bowling","#124258"],
  ["Botanica","plant","#286151","fern-pot aloe watering-can"],
  ["Studio Forma","ceramic","#995b43","moon-cup sage-teapot terra-bowl"],
  ["Wax Club","audio","#762d46","jazz-record mixtape guitar-picks"],
  ["The Bindery","books","#375665","city-poems mystery-novel walking-guide"],
  ["Opal & Silk","style","#90466a","silk-ribbon scrunchie headbands"],
  ["Washrooms","washroom","#264f59"],
  ["Star Atlas","space","#344067","sky-chart telescope moon-print"],
  ["Marigold","ceramic","#975236","amber-vase fig-candle brass-lamp"],
  ["Paper Garden","books","#426558","paper-cranes fountain-pen envelopes"],
  ["The Dye House","books","#195e76","street-print brush-set watercolors"],
  ["Fresh Pick","plant","#507239","red-apples orchard-pears farm-eggs"],
  ["Key Works","audio","#304751","wireless-mouse ivory-keys desk-speaker"],
  ["North Coast","style","#625079","rib-beanie linen-scarf clay-tee"]
];
const upper=[
  ["Drift Coffee","ceramic","#894834","house-blend decaf moon-cup"],
  ["Orbital","space","#353973","comet-pin orbit-stickers rocket-patch"],
  ["Knot & Loop","style","#7e344d","indigo-tote linen-scarf rib-beanie"],
  ["Kitchen Edit","ceramic","#75432d","side-plate terra-bowl moon-cup"],
  ["Studio Ink","books","#0b5c65","linen-notebook washi fountain-pen"],
  ["Chai Social","food","#8a4023","masala-chai samosas ginger-chai"],
  ["Butter Lane","food","#a05130","honey-roll lemon-cake choc-cookies"],
  ["Fruit Bar","food","#437146","orchard-fruit-cup strawberries red-apples"],
  ["Washrooms","washroom","#264f59"],
  ["Bean & Ice","food","#135451","iced-latte cold-brew berry-muffin"],
  ["Crust","food","#81472b","butter-croissant sourdough-loaf sesame-baguette"],
  ["Cocoa Club","food","#8a3850","choc-cookies honey-roll berry-muffin"],
  ["Terra Garden","plant","#405b33","plant-mister watering-can fern-pot"],
  ["Headspace","audio","#244574","sage-headphones pocket-buds desk-speaker"],
  ["Trampoline World","trampoline","#5a3661"],
  ["The Reading Room","books","#79474a","bookmark city-poems walking-guide"]
];
const counters=[[-3,-4.7],[0,-8.3],[3,-4.7]];
export const mallStores=[ground,upper].flatMap((row,level)=>row.flatMap((entry,i)=>{
  if(!entry)return [];
  const [name,kind,color,items=""]=entry;
  const angle=Math.PI/2+i*Math.PI/8, sin=Math.sin(angle),cos=Math.cos(angle);
  const displays=items ? items.split(" ").map((id,j)=>({id,x:counters[j][0],z:counters[j][1]})) : [];
  return [{i,level,name,kind,color,angle,sin,cos,x:-28*sin,z:-28*cos,displays}];
}));

// Keep Little Cosmos and its merchandise at a pop-up beside the entrance.
const kiosk={i:0,level:0,name:"Little Cosmos",kind:"kiosk",color:"#5a3661",
  x:-33,z:-4.7,angle:0,sin:0,cos:1,
  displays:["moon-key","sky-chart","binoculars"].map((id,j)=>({id,x:(j-1)*2.15,z:-.65}))};
mallStores.push(kiosk);

export function mallStoreAt(x,y,z){
  if(y<0 || y>=12 || x*x+z*z<28*28 || x*x+z*z>40*40)return null;
  const i=(Math.round(Math.atan2(z,-x)*8/Math.PI)+16)%16;
  const level=y<6?0:1;
  if(!level && !i)return Math.abs(x-kiosk.x)<3.6 && z>-6.9 && z< -2.8 ? kiosk : null;
  const shop=mallStores[level*16+i-1];
  if(!shop)return null;
  const depth=-x*shop.sin-z*shop.cos;
  return depth>=28 && depth<39 ? shop : null;
}

export function mallProduct(x,y,z){
  const shop=mallStoreAt(x,y,z);
  if(!shop || !shop.displays.length)return null;
  const dx=(x-shop.x)*shop.cos-(z-shop.z)*shop.sin,dz=(x-shop.x)*shop.sin+(z-shop.z)*shop.cos;
  let best=null,range=Infinity;
  for(const d of shop.displays){
    const distance=(dx-d.x)**2+(dz-d.z)**2;
    if(distance<range){best=d.id;range=distance;}
  }
  return best;
}
