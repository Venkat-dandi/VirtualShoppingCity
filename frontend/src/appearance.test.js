import test from "node:test";
import assert from "node:assert/strict";
import {loadAppearance, saveAppearance} from "./appearance.js";

test("avatar choice survives a reload and older profiles keep the original avatar", t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  const values = new Map();
  Object.defineProperty(globalThis, "localStorage", {configurable: true, value: {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value),
  }});
  assert.equal(loadAppearance(), "boy");
  saveAppearance("girl");
  assert.equal(loadAppearance(), "girl");
  saveAppearance("boy");
  assert.equal(loadAppearance(), "boy");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, get() { throw new Error("Storage unavailable"); }
  });
  assert.doesNotThrow(() => saveAppearance("girl"));
  assert.equal(loadAppearance(), "boy");
});
