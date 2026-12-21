import { useEffect, useState } from "react";
import { addProduct, loadCart, saveCart, summarizeCart, updateQuantity } from "./cart.js";

export function useCart() {
  const [quantities, setQuantities] = useState(loadCart);
  useEffect(() => saveCart(quantities), [quantities]);

  function add(id, size, color) {
    setQuantities(current => addProduct(current, id, size, color));
  }

  function setQuantity(lineId, quantity) {
    setQuantities(current => updateQuantity(current, lineId, quantity));
  }

  return {
    ...summarizeCart(quantities),
    add,
    setQuantity,
    remove: lineId => setQuantity(lineId, 0),
    clear: () => setQuantities({})
  };
}

