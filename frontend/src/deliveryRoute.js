export const deliveryPickup = {
  id:"delivery-pickup", name:"Alder & Ash dispatch", x:2, z:4.8, color:"#91552e",
  hint:"Collect two coffees for a solo delivery or a head-to-head race."
};
export const deliveryStops = [
  {id:"delivery-records", name:"Needle & Groove", order:"Oat flat white", x:-15.2, z:4.4, color:"#91552e"},
  {id:"delivery-books", name:"Sundial Books", order:"Long black", x:38.8, z:15.8, color:"#91552e"}
];

export function nearDelivery(pose, place) {
  return Boolean(pose && place && Number.isFinite(pose.y) && pose.y >= -.3 && pose.y < 1.95 &&
    Math.hypot(pose.x-place.x, pose.z-place.z) < 2.1);
}

export function deliveryTime(ms) {
  const tenths = Math.floor(Math.max(0,ms) / 100);
  const seconds = Math.floor(tenths/10);
  return Math.floor(seconds/60) + ":" + String(seconds%60).padStart(2,"0") + "." + tenths%10;
}
