import assert from "node:assert/strict";
import test from "node:test";
import { addProduct, loadCart, saveCart, summarizeCart, updateQuantity } from "./cart.js";
import { houseBlend, products } from "./catalog.js";

test("both products resolve by stable ID and use INR catalog prices", () => {
  assert.equal(products["house-blend"], houseBlend);
  const saved = updateQuantity(updateQuantity({}, "decaf", 1), "house-blend", 2);
  assert.deepEqual(summarizeCart(saved), {
    count: 3, total: 1520,
    items: [
      { product: products.decaf, lineId: "decaf", size: null, color: null, quantity: 1 },
      { product: houseBlend, lineId: "house-blend", size: null, color: null, quantity: 2 }
    ]
  });
  assert.deepEqual(updateQuantity(saved, "house-blend", 0), { decaf: 1 });
  assert.equal(saved["house-blend"], 2);
});

test("invalid quantities, unknown products and unsafe totals preserve the cart", () => {
  const current = { decaf: 1 };
  for (const value of [-1, 1.2, Infinity, "2", Number.MAX_SAFE_INTEGER]) {
    assert.equal(updateQuantity(current, "decaf", value), current);
  }
  for (const id of ["missing", "__proto__", "constructor"]) {
    assert.equal(updateQuantity(current, id, 1), current);
  }
});

test("storage round trip, empty cart removal and recovery from corrupted input", t => {
  const data = new Map();
  globalThis.window = { localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key)
  }};
  t.after(() => { delete globalThis.window; });
  saveCart({ decaf: 3 });
  assert.deepEqual(loadCart(), { decaf: 3 });
  const [key] = data.keys();
  data.set(key, '{"decaf":2,"house-blend":-3,"retired":1,"__proto__":9}');
  assert.deepEqual(loadCart(), { decaf: 2 });
  data.set(key, JSON.stringify({
    "clay-tee": 2, "clay-tee:M": 1, "clay-tee:M:Clay": 1, "clay-tee:L": 2,
    "clay-tee:XL": 3, "indigo-tote": 2, "sage-headphones": 1
  }));
  const migrated = loadCart();
  assert.deepEqual(migrated, {
    "clay-tee:M:Clay": 4, "clay-tee:L:Clay": 2, "indigo-tote:Indigo": 2, "sage-headphones:Sage": 1
  });
  saveCart(migrated);
  assert.deepEqual(loadCart(), migrated);
  data.set(key, "broken JSON");
  assert.deepEqual(loadCart(), {});
  saveCart({});
  assert.equal(data.size, 0);
});



test("sizes retain independent quantities, line totals and removal", () => {
  let cart = addProduct({}, "clay-tee", "S");
  cart = addProduct(cart, "clay-tee", "L");
  cart = addProduct(cart, "clay-tee", "S");
  assert.deepEqual(cart, { "clay-tee:S:Clay": 2, "clay-tee:L:Clay": 1 });
  const receipt = summarizeCart(cart);
  assert.equal(receipt.count, 3);
  assert.equal(receipt.total, 2670);
  assert.deepEqual(receipt.items.map(item => item.size), ["S", "L"]);
  const [small, large] = receipt.items;
  cart = updateQuantity(cart, large.lineId, 4);
  cart = updateQuantity(cart, small.lineId, 0);
  assert.deepEqual(cart, { "clay-tee:L:Clay": 4 });
  assert.equal(summarizeCart(cart).total, 3560);
  assert.equal(receipt.items[0].quantity, 2);
});

test("default size and invalid product/size combinations", () => {
  const cart = addProduct({}, "clay-tee");
  assert.deepEqual(cart, { "clay-tee:M:Clay": 1 });
  for (const [id, size] of [["clay-tee", "XL"], ["clay-tee", ""], ["decaf", "L"], ["clay-tee:S", "L"]]) {
    assert.equal(addProduct(cart, id, size), cart);
  }
  assert.equal(updateQuantity(cart, "clay-tee:S:extra", 1), cart);
});

test("the same size in different colors stays separate across quantity edits and removal", () => {
  let cart = addProduct({}, "clay-tee", "L", "Clay");
  cart = addProduct(cart, "clay-tee", "L", "Moss");
  cart = addProduct(cart, "clay-tee", "L", "Moss");
  const summary = summarizeCart(cart);
  assert.deepEqual(summary.items.map(({size, color, quantity}) => [size, color, quantity]), [
    ["L", "Clay", 1], ["L", "Moss", 2]
  ]);
  assert.equal(summary.total, 2670);
  cart = updateQuantity(cart, summary.items[0].lineId, 0);
  assert.deepEqual(cart, {"clay-tee:L:Moss": 2});
});

test("tote and headphone color choices work alongside fixed products", () => {
  let cart = addProduct({}, "indigo-tote", undefined, "Sand");
  cart = addProduct(cart, "sage-headphones", undefined, "Graphite");
  cart = addProduct(cart, "house-blend");
  const summary = summarizeCart(cart);
  assert.deepEqual(summary.items.map(({size, color}) => [size, color]), [
    [null, "Sand"], [null, "Graphite"], [null, null]
  ]);
  assert.equal(summary.total, 3620);
  assert.equal(addProduct(cart, "house-blend", null, "Clay"), cart);
  assert.equal(addProduct(cart, "indigo-tote", "Sand"), cart);
  assert.equal(addProduct(cart, "sage-headphones", null, "Moss"), cart);
});
