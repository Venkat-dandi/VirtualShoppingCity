import {shops} from "./district.js";
import {insideRetail} from "./retailLayout.js";
import {insideLoom} from "./loomLayout.js";
import {arcades, counterAt} from "./arcades.js";

export const clues = [
  {store:"clothing", product:"clay-tee", color:"Moss", text:"At Loom Studio, find cotton you can wear in the colour of moss."},
  {store:"jazz-record", product:"record-brush", text:"At Needle & Groove, find the wooden-handled tool that keeps vinyl grooves clean."},
  {store:"grocery", product:"wild-honey", text:"At Orchard Market, find the sweet pantry staple made by bees."}
];
export function cluePlace(index) {
  const store=clues[index]?.store;
  return shops.find(place=>place.id===store) ?? arcades.find(place=>place.id===store);
}
export function newHunt(round) {
  return {round,members:[],finds:[]};
}
export function submitFind(hunt, player, pose, body) {
  const index=hunt.finds.length, clue=clues[index];
  if(!clue || body.step!==index || body.round!==hunt.round) return "This clue has already changed.";
  const place=cluePlace(index);
  const atShop=pose && pose.y>=-.3 && pose.y<2 &&
    (place.id==="clothing" ? insideLoom(pose.x-place.x,pose.z-place.z) : place.facing ? (counterAt(pose.x,pose.z)?.id===place.id || (Math.abs(pose.x-place.x)<3.35 && Math.abs(pose.z-place.z)<2.9)) :
      insideRetail((pose.x-place.x)*Math.cos(place.rotation),(pose.z-place.z)*Math.cos(place.rotation)));
  if(!atShop || body.store!==clue.store) return "Visit the shop in the clue and inspect its catalog there.";
  if(body.product!==clue.product || (clue.color && body.color!==clue.color)) return "That find doesn't match the clue yet.";
  hunt.finds.push({name:player.name,product:clue.product});
  return "";
}
