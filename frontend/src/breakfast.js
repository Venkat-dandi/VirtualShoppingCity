import { products } from "./catalog.js";

export const budget = 900;
export const coffees = ["house-blend", "decaf"];
export const groceries = ["sourdough-loaf", "red-apples"];
export const foods = [...coffees, ...groceries];
export const tablePosition = [2.6, 4.55];
export const outingKey = "market-street.breakfast.v1";
export const emptyOuting = { phase: "new", packed: [] };

export function cost(ids) {
  return ids.reduce((sum, id) => sum + products[id].price, 0);
}

export function ready(ids) {
  return ids.some(id => coffees.includes(id)) && ids.some(id => groceries.includes(id));
}

export function choose(ids, id) {
  if (!foods.includes(id)) return ids;
  if (ids.includes(id)) return ids.filter(item => item !== id);
  const next = coffees.includes(id) ? ids.filter(item => !coffees.includes(item)) : ids;
  const result = [...next, id];
  return cost(result) <= budget ? result : ids;
}

export function restoreOuting(raw) {
  try {
    const value = JSON.parse(raw);
    if (!["shopping", "served"].includes(value.phase) || !Array.isArray(value.packed)) return emptyOuting;
    const ids = value.packed;
    if (ids.some(id => !foods.includes(id)) || new Set(ids).size !== ids.length ||
        ids.filter(id => coffees.includes(id)).length > 1 || cost(ids) > budget ||
        (value.phase === "served" && !ready(ids))) return emptyOuting;
    return {phase: value.phase, packed: ids};
  } catch { return emptyOuting; }
}
