import React,{useState} from "react";
import {products} from "./catalog.js";
import {merchants,merchantFor,onlineOnly} from "./assortment.js";
import loomPortrait from "../../blender/output/loom-tee.png";
import "./storefront.css";

export const photo = id => id==="clay-tee" ? loomPortrait : import.meta.env.BASE_URL+"catalog/"+id+".jpg";
const rupees = value => "₹"+value.toLocaleString("en-IN");

function ProductCard({product,cart,onInspect,showMerchant,onPacked}){
  const [size,setSize]=useState(product.defaultSize);
  const [color,setColor]=useState(product.defaultColor);
  const [stamp,setStamp]=useState(0);
  const quantity=cart.items.find(line=>line.product.id===product.id &&
    (line.size??undefined)===size && (line.color??undefined)===color)?.quantity??0;
  function pack(){
    cart.add(product.id,size,color);
    setStamp(n=>n+1);
    onPacked(product.name+" added to your backpack.");
  }
  return <article className="merch-card" data-sku={product.id}>
    <button className="merch-picture" aria-label={"View "+product.name} onClick={()=>onInspect(product,size,color)}>
      <img loading="lazy" src={photo(product.id)} alt=""/>
      {quantity>0 && <span key={stamp} className="packed-count">{quantity} packed</span>}
    </button>
    <div className="merch-copy">
      {showMerchant && <small>{merchantFor[product.id].name}</small>}
      <h3>{product.name}</h3><span className="merch-unit">{product.size??product.facts?.[0]}</span>
      {(product.sizes || product.colors) && <div className="merch-options">
        {product.sizes && <label>Size<select value={size} onChange={e=>setSize(e.target.value)}>{product.sizes.map(v=><option key={v}>{v}</option>)}</select></label>}
        {product.colors && <label>Color<select value={color} onChange={e=>setColor(e.target.value)}>{product.colors.map(v=><option key={v.name}>{v.name}</option>)}</select></label>}
      </div>}
      {product.id==="clay-tee" && <button className="merch-fit" onClick={()=>onInspect(product,size,color)}>Inspect garment ↗</button>}
      <div className="merch-buy"><strong>{rupees(product.price)}</strong><button onClick={pack} aria-label={"Add "+product.name+" to backpack"}>＋ Add</button></div>
    </div>
  </article>;
}

export default function StoreCatalog({source,market,cart,onInspect,onCart}){
  const [choice,setChoice]=useState(source.store??"all");
  const [search,setSearch]=useState("");
  const [sort,setSort]=useState("shelf");
  const [limit,setLimit]=useState(16);
  const [message,setMessage]=useState("");
  const online=!source.store;
  const options=merchants.filter(store=>store.id!=="cart"||market);
  const selected=merchants.find(store=>store.id===choice);
  const ids=selected?[...selected.items]:options.flatMap(store=>store.items);
  if(selected?.id==="cart") ids.push("red-apples","orchard-pears");
  const query=search.trim().toLowerCase();
  const items=ids.map(id=>products[id]).filter(p=>[p.name,merchantFor[p.id].name,merchantFor[p.id].category,p.size].join(" ").toLowerCase().includes(query));
  if(sort==="low")items.sort((a,b)=>a.price-b.price);
  if(sort==="high")items.sort((a,b)=>b.price-a.price);
  if(sort==="shelf" && source.anchor)items.sort((a,b)=>Number(b.id===source.anchor)-Number(a.id===source.anchor));
  function select(id){setChoice(id);setLimit(16);setSearch("");setMessage("");}
  return <div className="catalog-browser">
    {online && <div className="online-studios">{merchants.filter(shop=>onlineOnly.has(shop.id)).map(shop=><button key={shop.id} aria-pressed={choice===shop.id} onClick={()=>select(shop.id)}>
      <img src={photo(shop.items[0])} alt=""/><span><small>Online exclusive</small><strong>{shop.name}</strong><small>{shop.category} ↗</small></span>
    </button>)}</div>}
    <div className="catalog-toolbar">
      {online && <label>Store<select value={choice} onChange={e=>select(e.target.value)}><option value="all">All stores</option>{options.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      <label className="catalog-search">Search<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setLimit(16);}} placeholder={selected?"Search this store":"Search products or stores"}/></label>
      <label>Sort<select value={sort} onChange={e=>{setSort(e.target.value);setLimit(16);}}><option value="shelf">On the shelf</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></label>
    </div>
    <div className="shelf-heading"><span>{selected?.category??"All departments"}</span><span>{items.length} {items.length===1?"item":"items"}</span></div>
    {items.length ? <div className="catalog-grid">{items.slice(0,limit).map(p=><ProductCard key={p.id} product={p} cart={cart} onInspect={onInspect} showMerchant={!selected} onPacked={setMessage}/>)}</div> :
      <p>No matches for “{search}”. <button className="shop-text" onClick={()=>setSearch("")}>Clear search</button></p>}
    {items.length>limit && <button className="load-merch" onClick={()=>setLimit(limit+16)}>Show more products</button>}
    <div className="catalog-checkout"><span role="status">{message || (cart.count ? cart.count+" in your shopping pocket" : "Shopping pocket empty")}</span><button onClick={onCart}>Backpack · {rupees(cart.total)} →</button></div>
  </div>;
}
