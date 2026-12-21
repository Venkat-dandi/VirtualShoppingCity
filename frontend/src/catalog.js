import {extraProducts} from "./assortment.js";
import {arcades} from "./arcades.js";

export const houseBlend = {
  id: "house-blend", name: "House Blend", size: "250 g", price: 480,
  currency: "INR", format: "Whole bean", roast: "Medium roast",
  description: "A mellow everyday coffee with notes of toasted almond and cocoa."
};

const decaf = {
  id: "decaf", name: "Evening Decaf", size: "250 g", price: 560,
  currency: "INR", format: "Whole bean", roast: "Medium-dark roast",
  description: "A rounded decaf with notes of dark chocolate and caramel."
};

const districtProducts = [
  ...arcades.map(shop=>({id:shop.id,name:shop.item,price:shop.price,size:"One item",facts:[shop.name,"Gallery collection"],description:shop.item+ " from the collection at "+shop.name+"."})),
  {id:"orchard-fruit-cup",name:"Orchard Sunset Cup",price:85,size:"One cup",facts:["Apple, pear and orange","Night market"],description:"Fresh fruit from the striped Orchard cart, cut to order for an evening walk."},
  {
    id: "clay-tee", name: "Clay Cotton Tee", sizes: ["S", "M", "L"], defaultSize: "M", price: 890,
    defaultColor: "Clay", colors: [{ name: "Clay", hex: "#c47861" }, { name: "Indigo", hex: "#405779" }, { name: "Moss", hex: "#778469" }],
    facts: ["Cotton jersey", "Relaxed fit"],
    specifications: [
      ["Fabric","100% cotton jersey"],["Weight","200 g/m²"],["Fit","Relaxed, dropped shoulder"],
      ["Construction","Ribbed crewneck, twin-needle hems"],["Care","Cold wash inside out, line dry"]
    ],
    description: "A cotton crewneck with a soft ribbed collar and dropped shoulders."
  },
  {
    id: "indigo-tote", name: "Indigo Canvas Tote", size: "12 L", price: 650,
    defaultColor: "Indigo", colors: [{ name: "Indigo", hex: "#405779" }, { name: "Sand", hex: "#c8ae87" }],
    facts: ["Cotton canvas", "Inside pocket"],
    description: "A canvas carryall with long shoulder straps and a pocket for small essentials."
  },
  {
    id: "sage-headphones", name: "Studio Headphones", size: "Over-ear", price: 2490,
    defaultColor: "Sage", colors: [{ name: "Sage", hex: "#738e7f" }, { name: "Graphite", hex: "#485058" }],
    facts: ["Wireless", "Adjustable headband"],
    description: "Padded ear cups and an adjustable headband for listening at your desk."
  },
  {
    id: "desk-speaker", name: "Desk Speaker", size: "One speaker", price: 1790,
    facts: ["USB powered", "Bluetooth audio"],
    description: "A compact tabletop speaker with a dark woven grille."
  },
  {
    id: "red-apples", name: "Orchard Apples", size: "1 kg", price: 160,
    facts: ["Red apples", "Fresh fruit"],
    description: "Firm, sweet apples packed together for lunch boxes or a baked crumble."
  },
  {
    id: "sourdough-loaf", name: "Country Sourdough", size: "500 g loaf", price: 220,
    facts: ["Wheat flour", "Naturally leavened"],
    description: "A round golden loaf with a crisp crust and a lightly tangy crumb."
  },
  {
    id: "amber-vase", name: "Amber Bud Vase", size: "16 cm tall", price: 740,
    facts: ["Amber glass", "Hand wash"],
    description: "A small amber vessel with a narrow neck for a single flower stem."
  },
  {
    id: "linen-notebook", name: "Linen Notebook", size: "A5", price: 320,
    facts: ["160 ruled pages", "Clothbound"],
    description: "A sage linen cover wraps cream pages for notes and daily lists."
  }
];

const specifications={
  "sage-headphones":[["Style","Over-ear"],["Connection","Wireless"],["Construction","Padded ear cups, adjustable headband"]],
  "desk-speaker":[["Placement","Tabletop"],["Audio","Bluetooth"],["Power","USB"],["Finish","Woven grille"]],
  "wireless-mouse":[["Profile","Low arch"],["Connection","Wireless"],["Controls","Scroll wheel"],["Finish","Matte slate"]],
  "red-apples":[["Quantity","1 kg"],["Produce","Fresh red apples"],["Flavour","Firm and sweet"]],
  "sourdough-loaf":[["Weight","500 g"],["Flour","Wheat"],["Method","Natural leaven"],["Crust","Crisp, golden"]],
  "wild-honey":[["Net weight","250 g"],["Variety","Wildflower"],["Pack","Pantry jar"]],
  "amber-vase":[["Height","16 cm"],["Material","Amber glass"],["Opening","Single-stem neck"],["Care","Hand wash"]],
  "linen-notebook":[["Format","A5"],["Paper","160 ruled pages"],["Binding","Clothbound"],["Cover","Sage linen"]],
  "brass-lamp":[["Height","32 cm"],["Placement","Reading table"],["Finish","Warm brass"],["Shade","Angled"]]
};

export const products = Object.fromEntries([
  houseBlend, decaf, ...extraProducts, ...districtProducts.map(product => ({ currency: "INR", ...product }))
].map(product => [product.id, specifications[product.id] ? {...product,specifications:specifications[product.id]} : product]));

