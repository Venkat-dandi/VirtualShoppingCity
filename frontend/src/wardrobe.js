import { products } from "./catalog.js";

export const tee = products["clay-tee"];
const wardrobeKey = "market-street.wardrobe.v1";
export const fitScale = { S: .94, M: 1.04, L: 1.18 };

export const variantKey = ({color,size}) => color + "/" + size;
export function teeColor(color) {
  return tee.colors.find(option => option.name === color)?.hex;
}
export function loadWardrobe() {
  try {
    const saved = JSON.parse(localStorage.getItem(wardrobeKey));
    const owned = saved.owned.filter(v => v && tee.sizes.includes(v.size) && teeColor(v.color));
    return {owned, wearing: owned.find(v => variantKey(v) === saved.wearing) ?? null};
  } catch { return {owned:[], wearing:null}; }
}
export function saveWardrobe({owned,wearing}) {
  try { localStorage.setItem(wardrobeKey, JSON.stringify({owned,wearing: wearing && variantKey(wearing)})); }
  catch { /* The wardrobe remains available for this visit. */ }
}
export function purchaseTees(current, lines, preferred) {
  const variants = lines.filter(line => line.product.id === tee.id).map(({size,color}) => ({size,color}));
  if (!variants.length) return current;
  const all = new Map(current.owned.map(v => [variantKey(v),v]));
  for (const v of variants) all.set(variantKey(v),v);
  return {owned:[...all.values()], wearing:variants.find(v => variantKey(v) === preferred) ?? variants[0]};
}
