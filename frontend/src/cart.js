import { products } from "./catalog.js";

const storageKey = "alder-ash.cart.v1";
const catalogLines = new Map();
const legacyLineIds = new Map();

function makeLineId(id, size, color) {
  return [id, size, color].filter(value => value != null).join(":");
}

for (const product of Object.values(products)) {
  const colors = product.colors?.map(option => option.name) ?? [null];
  for (const size of product.sizes ?? [null]) {
    for (const color of colors) {
      const lineId = makeLineId(product.id, size, color);
      catalogLines.set(lineId, { product, size, color, lineId });
    }
    // Phase 7A encoded the size alone. Earlier carts stored only a product ID.
    legacyLineIds.set(makeLineId(product.id, size), makeLineId(product.id, size, product.defaultColor));
  }
  legacyLineIds.set(product.id, makeLineId(product.id, product.defaultSize, product.defaultColor));
}

function resolveLineId(id) {
  return catalogLines.has(id) ? id : legacyLineIds.get(id);
}

export function summarizeCart(quantities) {
  const items = Object.entries(quantities).map(([lineId, quantity]) => ({
    ...catalogLines.get(lineId),
    quantity
  }));
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  return { items, count, total };
}

export function updateQuantity(quantities, id, quantity) {
  const lineId = resolveLineId(id);
  if (!lineId || !Number.isSafeInteger(quantity) || quantity < 0) return quantities;
  if ((quantities[lineId] ?? 0) === quantity) return quantities;
  const next = { ...quantities, [lineId]: quantity };
  if (quantity === 0) delete next[lineId];
  return Number.isSafeInteger(summarizeCart(next).total) ? next : quantities;
}

export function addProduct(quantities, id, size, color) {
  if (typeof id !== "string" || !Object.hasOwn(products, id)) return quantities;
  const product = products[id];
  const selectedSize = size ?? product.defaultSize ?? null;
  const selectedColor = color ?? product.defaultColor ?? null;
  if (selectedSize !== null && !product.sizes?.includes(selectedSize)) return quantities;
  if (selectedColor !== null && !product.colors?.some(option => option.name === selectedColor)) return quantities;
  const lineId = makeLineId(id, selectedSize, selectedColor);
  return updateQuantity(quantities, lineId, (quantities[lineId] ?? 0) + 1);
}

export function loadCart() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey));
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    let quantities = {};
    for (const [id, quantity] of Object.entries(saved)) {
      if (!Number.isSafeInteger(quantity) || quantity <= 0) continue;
      const lineId = resolveLineId(id);
      if (lineId) quantities = updateQuantity(quantities, lineId, (quantities[lineId] ?? 0) + quantity);
    }
    return quantities;
  } catch {
    return {};
  }
}

export function saveCart(quantities) {
  try {
    if (Object.keys(quantities).length) {
      window.localStorage.setItem(storageKey, JSON.stringify(quantities));
    } else {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    // The active cart remains usable when browser storage is unavailable.
  }
}
