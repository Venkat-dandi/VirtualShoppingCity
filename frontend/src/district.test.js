import assert from "node:assert/strict";
import test from "node:test";
import { shops } from "./district.js";
import { products } from "./catalog.js";
import { summarizeCart, updateQuantity } from "./cart.js";

test("each new shop has distinct physical catalog displays with inspection facts", () => {
  const itemIds = shops.flatMap(shop => shop.items);
  assert.equal(new Set(itemIds).size, itemIds.length);
  for (const shop of shops) {
    assert.equal(shop.items.length, shop.id === "clothing" ? 2 : 3);
    for (const id of shop.items) {
      assert.equal(products[id].id, id);
      assert.equal(products[id].currency, "INR");
      const product = products[id];
      assert.ok(product.size || product.sizes?.includes(product.defaultSize));
      assert.ok(product.facts.length > 0);
    }
  }
});

test("coffee and purchases from each new shop share a single subtotal", () => {
  const purchases = ["house-blend", "clay-tee", "desk-speaker", "red-apples", "linen-notebook"];
  const cart = purchases.reduce((quantities, id) => updateQuantity(quantities, id, 1), {});
  const summary = summarizeCart(cart);
  assert.equal(summary.count, 5);
  assert.equal(summary.total, 3640);
});

