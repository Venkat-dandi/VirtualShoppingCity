import React, { useLayoutEffect, useRef, useState } from "react";
import "./shop.css";
import cartPortrait from "../../blender/output/orchard-cart.png";
import recordPortrait from "../../blender/output/needle-gramophone.png";
import StoreCatalog,{photo} from "./StoreCatalog.jsx";
import {merchants,merchantFor} from "./assortment.js";
import LoomShowcase from "./LoomShowcase.jsx";
import RetailShowcase from "./RetailShowcase.jsx";
import {modeledProducts} from "./retailLayout.js";
import {products} from "./catalog.js";
import { tee, variantKey } from "./wardrobe.js";
import { Breakfast, Dish, PackIcon, nextStop } from "./Breakfast.jsx";
import { foods } from "./breakfast.js";

const prices = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0
});

function OrderLines({ items, cart, onRemove }) {
  return (
    <ul className="shop-lines">
      {items.map(({ lineId, product, quantity, size, color }) => {
        const lineName = [product.name, size && `size ${size}`, color].filter(Boolean).join(", ");
        const details = [size ? `Size ${size}` : product.size, color, `${prices.format(product.price)} each`];
        return (
          <li key={lineId}>
            <div className="shop-line-top">
              <img className="order-thumbnail" src={photo(product.id)} alt="" loading="lazy"/>
              <div>
                <strong>{product.name}</strong>
                <p>{merchantFor[product.id]?.name} · {details.filter(Boolean).join(" · ")}</p>
              </div>
              <strong>{prices.format(product.price * quantity)}</strong>
            </div>
            {cart ? (
              <div className="shop-line-controls">
                <div className="quantity-stepper" role="group" aria-label={lineName + " quantity"}>
                  <button aria-label={"Decrease quantity of " + lineName} aria-disabled={quantity <= 1}
                    onClick={() => { if (quantity > 1) cart.setQuantity(lineId, quantity - 1); }}>−</button>
                  <output aria-label={lineName + " quantity"}>{quantity}</output>
                  <button aria-label={"Increase quantity of " + lineName}
                    onClick={() => cart.setQuantity(lineId, quantity + 1)}>+</button>
                </div>
                <button className="shop-text" aria-label={"Remove " + lineName}
                  onClick={() => onRemove(lineId)}>Remove</button>
              </div>
            ) : <p className="shop-quantity">Quantity {quantity}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function ProductDetails({ hunt,store, initialVariant, fitting, showcase,onInspect, appearance, product, cart, onView, onClose, onPreviewColor }) {
  const [packCount,setPackCount] = useState(0);
  const [selectedSize, setSelectedSize] = useState(initialVariant?.size ?? product.defaultSize ?? product.sizes?.[0]);
  const [selectedColor, setSelectedColor] = useState(initialVariant?.color ?? product.defaultColor ?? product.colors?.[0]?.name);
  const inCart = cart.items.find(item => item.product.id === product.id
    && (item.size ?? undefined) === selectedSize && (item.color ?? undefined) === selectedColor)?.quantity ?? 0;
  const details = product.facts ?? [product.format, product.roast];
  const facts = product.sizes?.length ? details : [product.size, ...details];
  function chooseColor(color){
    setSelectedColor(color.name);
    onPreviewColor?.(product.id,color.hex);
  }

  return (
    <>
      {product.id === "orchard-fruit-cup" && <img src={cartPortrait} alt="Orchard’s striped fruit cart with crates of apples, pears and oranges" style={{width:"100%",maxHeight:"8rem",objectFit:"contain",background:"#354d4e",borderRadius:8}}/>}
      {product.id === "jazz-record" && !showcase && <img src={recordPortrait} alt="Needle & Groove’s fluted brass gramophone" style={{width:"100%",maxHeight:"8rem",objectFit:"contain",background:"#483e50",borderRadius:8}}/>}
      {fitting && <LoomShowcase product={product} appearance={appearance} size={selectedSize} color={selectedColor} onColor={chooseColor}/>}
      {showcase && <RetailShowcase product={product} color={product.colors?.find(c=>c.name===selectedColor)?.hex}
        items={merchantFor[product.id].items.filter(id=>modeledProducts.has(id))} onSelect={id=>onInspect(products[id])}/>}
      <div className={fitting || showcase ? "loom-product-info" : undefined}>
      {!fitting && !showcase && !["orchard-fruit-cup","jazz-record"].includes(product.id) && <img className="catalog-detail-image" src={photo(product.id)} alt={product.name}/> }
      <p>{product.description}</p>
      {(fitting || showcase) && product.specifications ? <dl className="loom-specs">
        {product.specifications.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl> : <div className="product-facts">{facts.join(" · ")}</div>}
      {product.sizes?.length > 0 && (
        <fieldset className="shop-size-picker">
          <legend>Size</legend>
          <div>
            {product.sizes.map(size => (
              <label key={size}>
                <input type="radio" name="product-size" value={size} checked={selectedSize === size}
                  onChange={() => setSelectedSize(size)}/>
                {size}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {product.colors?.length > 0 && (
        <fieldset className="shop-size-picker shop-color-picker">
          <legend>Color</legend>
          <div>
            {product.colors.map(color => (
              <label key={color.name}>
                <input type="radio" name="product-color" value={color.name} checked={selectedColor === color.name}
                  onChange={() => chooseColor(color)}/>
                <span className="shop-swatch" style={{backgroundColor: color.hex}} aria-hidden="true"/>
                {color.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {hunt?.clue && store && <section className="hunt-card">
        <strong>Scavenger clue {hunt.hunt.finds.length+1}</strong><p>{hunt.clue.text}</p>
        <button className="shop-secondary" onClick={()=>hunt.act("check",{store,product:product.id,color:selectedColor})}>Check this find</button>
        {hunt.message && <p role="status">{hunt.message}</p>}
      </section>}
      {hunt?.hunt && !hunt.clue && <p role="status">Hunt complete! All three finds collected.</p>}
      <div className="shop-purchase">
        <strong>{prices.format(product.price)}</strong>
        <button className="primary" onClick={() => {cart.add(product.id, selectedSize, selectedColor); setPackCount(n=>n+1);}}>Pack in backpack</button>
      </div>
      {packCount > 0 && <div className="pack-animation" key={packCount} aria-hidden="true">{foods.includes(product.id) && <Dish id={product.id}/>}<PackIcon/></div>}
      <p className="shop-status" role="status" aria-atomic="true">{inCart > 0 && (
        [selectedSize && `Size ${selectedSize}`, selectedColor, `${inCart} in backpack`].filter(Boolean).join(" · ")
      )}</p>
      <div className="shop-actions">
        <button className="shop-text" onClick={()=>onView("catalog")}>Back to catalog</button>
        <button className="shop-secondary" onClick={() => onView("cart")}>View backpack</button>
      </div>
      </div>
    </>
  );
}

function Total({ label, value }) {
  return <div className="shop-total"><span>{label}</span><strong>{prices.format(value)}</strong></div>;
}

export default function ShopPanel({ hunt,appearance, source, market, initialVariant, onInspect, wardrobe, wear, outing, setOuting, station, onPocket, panel, view, product, cart, order, onView, onClose, onConfirm, onPreviewColor }) {

  const title = useRef(null);
  const confirming = useRef(false);
  const [preference,setPreference] = useState(null);
  const tees = cart.items.filter(line=>line.product.id === tee.id);
  const preferred = tees.some(v=>variantKey(v) === preference) ? preference : tees.length ? variantKey(tees[0]) : null;

  useLayoutEffect(() => {
    const element = panel.current;
    if (view) {
      const modal = view !== "product";
      if (element.open && element.matches(":modal") !== modal) element.close();
      if (!element.open) {
        if (modal) element.showModal();
        else element.show();
      }
      title.current?.focus({preventScroll: true});
      element.scrollTop = 0;
      confirming.current = false;
    } else if (element.open) {
      element.close();
    }
  }, [view]);

  const titles = { catalog:merchants.find(s=>s.id===source?.store)?.name??"Market Street Online", showcase:product?.name, item:product?.name, mirror: product?.name, product: product?.name, breakfast: "Breakfast for two", cart: "Your backpack", review: "Review your order", confirmation: "Demo order complete" };
  function confirmOrder() {
    if (confirming.current || !cart.items.length) return;
    confirming.current = true;
    onConfirm(preferred);
    setPreference(null);
  }
  function dismiss() {
    if(["mirror","showcase","item"].includes(view) && source?.via==="display")onClose();
    else if (view === "item" || view === "showcase" || view === "mirror") onView("catalog");
    else if (view === "review") onView("cart");
    else onClose();
  }

  return (
    <dialog className={"shop-panel" + (view === "catalog" ? " catalog-dialog" : view === "product" ? " floating-product" : (view==="mirror" || view==="showcase") ? " loom-product-dialog" : "")} ref={panel} aria-labelledby="shop-title"
      onCancel={event => { event.preventDefault(); dismiss(); }}>
      <div className="shop-body">
        <div className="shop-masthead"><span>{view==="mirror" ? "Loom Studio" : view==="showcase" ? merchantFor[product.id].name : "Market Street"}</span>
          <button className="shop-close" aria-label={view === "review" ? "Cancel order review" : "Close panel"}
            onClick={dismiss}>×</button>
        </div>
        <h2 ref={title} tabIndex={-1} id="shop-title">{titles[view]}</h2>

        {source && <div hidden={view!=="catalog"}><StoreCatalog source={source} market={market} cart={cart} onInspect={onInspect} onCart={()=>onView("cart")}/></div>}
        {view === "breakfast" && <Breakfast outing={outing} setOuting={setOuting} station={station} onClose={onClose}/>}
        {view === "cart" && source && <button className="shop-text" onClick={()=>onView("catalog")}>← Back to catalog</button>}
        {view === "cart" && <button className="backpack-pocket" onClick={onPocket}><strong>Breakfast for two · Outing pocket</strong><small>{nextStop(outing)}</small></button>}
        {view === "cart" && wardrobe.owned.length > 0 && <fieldset className="wardrobe-picker"><legend>Your wardrobe</legend>{wardrobe.owned.map(v=><button key={variantKey(v)} aria-pressed={wardrobe.wearing && variantKey(wardrobe.wearing) === variantKey(v)} onClick={()=>wear(v)}>{v.color} · {v.size}</button>)}</fieldset>}
        {(view === "item" || view === "showcase" || view === "mirror" || view === "product") && product && (
          <ProductDetails showcase={view==="showcase"} onInspect={onInspect} hunt={hunt} store={source?.store} appearance={appearance} initialVariant={initialVariant} fitting={view === "mirror"} key={product.id} product={product} cart={cart} onView={onView} onClose={onClose}
            onPreviewColor={onPreviewColor}/>
        )}

        {view === "cart" && (cart.items.length ? <>
          <OrderLines items={cart.items} cart={cart} onRemove={id => { cart.remove(id); title.current.focus({preventScroll: true}); }}/>
          <div role="status" aria-atomic="true"><Total label="Subtotal" value={cart.total}/></div>
          <div className="shop-actions">
            <button className="shop-text" onClick={onClose}>Continue shopping</button>
            <button className="primary" onClick={() => onView("review")}>Review order</button>
          </div>
        </> : <>
          <p>Your shopping pocket is empty. Inspect an item in a shop to pack it.</p>
          <div className="shop-actions"><button className="primary" onClick={onClose}>Continue shopping</button></div>
        </>)}

        {view === "review" && <>
          <p>Demo checkout. Place a practice order on this device.</p>
          {tees.length > 1 && <fieldset className="wardrobe-picker"><legend>Wear out of the shop</legend>{tees.map(v=><label key={v.lineId}><input type="radio" name="wear" checked={preferred === variantKey(v)} onChange={()=>setPreference(variantKey(v))}/>{v.color} · {v.size}</label>)}</fieldset>}
          {tees.length === 1 && <p>Wear after checkout · {tees[0].color}, size {tees[0].size}</p>}
          <OrderLines items={cart.items}/>
          <Total label="Order total" value={cart.total}/>
          <div className="shop-actions">
            <button className="shop-text" onClick={() => onView("cart")}>Back to backpack</button>
            <button className="primary" disabled={!cart.items.length} onClick={confirmOrder}>Place demo order</button>
          </div>
        </>}

        {view === "confirmation" && order && <>
          {order.items.some(line=>line.product.id === tee.id) && wardrobe.wearing && <p role="status">Now wearing the {wardrobe.wearing.color} tee in size {wardrobe.wearing.size}.</p>}
          <OrderLines items={order.items}/>
          <Total label="Demo order total" value={order.total}/>
          <div className="shop-actions"><button className="primary" onClick={onClose}>Return to shopping</button></div>
        </>}
      </div>
    </dialog>
  );
}



