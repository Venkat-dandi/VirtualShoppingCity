import React from "react";
import { houseBlend } from "./catalog.js";

export default function CoffeeCard({ onClose }) {
  return <div className="card">
    <div className="product-brand">Alder &amp; Ash Coffee</div>
    <h2 id="product-name">{houseBlend.name}</h2>
    <p>{houseBlend.description}</p>
    <dl><dt>Roast</dt><dd>{houseBlend.roast}</dd><dt>Format</dt><dd>{houseBlend.format}</dd><dt>Bag size</dt><dd>{houseBlend.size}</dd></dl>
    <div className="card-end"><strong>{new Intl.NumberFormat("en-IN", {style:"currency", currency:houseBlend.currency, maximumFractionDigits:0}).format(houseBlend.price)}</strong>
      <button className="primary" onClick={onClose}>Back to shelf</button></div>
  </div>;
}
