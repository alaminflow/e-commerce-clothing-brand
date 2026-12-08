export type Category =
  | "Outerwear"
  | "Knitwear"
  | "Shirts"
  | "Trousers"
  | "Footwear"
  | "Accessories";

export type Product = {
  slug: string;
  name: string;
  price: number;
  category: Category;
  color: string;
  image: string;
  alt: string;
  badge?: string;
  summary: string;
  description: string;
  details: string[];
  materials: string;
  care: string;
  sizes: string[];
  featured?: boolean;
};

export const categories: Category[] = [
  "Outerwear",
  "Knitwear",
  "Shirts",
  "Trousers",
  "Footwear",
  "Accessories",
];

export const products: Product[] = [
  {
    slug: "kessler-parka",
    name: "Kessler Down Parka",
    price: 52000,
    category: "Outerwear",
    color: "Olive / Black",
    image: "/images/products/kessler-parka.jpg",
    alt: "Model in an olive down parka with a shearling-trimmed hood in the snow",
    badge: "New",
    summary: "A storm-ready down parka rated to minus thirty.",
    description:
      "Built around a 700-fill recycled down core and a three-layer shell, the Kessler is our warmest piece. The removable shearling hood seals out wind, and the long cut keeps the cold off your legs on the walk home.",
    details: [
      "Three-layer 20K/20K waterproof shell",
      "700-fill recycled down",
      "Removable shearling-trimmed hood",
      "Two-way storm zip with internal draft tube",
      "Four fleece-lined pockets",
    ],
    materials:
      "Shell: 100% recycled nylon. Lining: 100% recycled polyester. Fill: 700-fill recycled down.",
    care: "Machine wash cold on a gentle cycle. Tumble dry low with dryer balls to restore loft.",
    sizes: ["S", "M", "L", "XL", "XXL"],
    featured: true,
  },
  {
    slug: "halvard-overcoat",
    name: "Halvard Wool Overcoat",
    price: 68000,
    category: "Outerwear",
    color: "Bone",
    image: "/images/products/halvard-overcoat.jpg",
    alt: "Model in a bone double-breasted wool overcoat on a city street",
    summary: "Double-breasted Italian wool, cut long and clean.",
    description:
      "A double-breasted overcoat cut from 620gsm Italian wool melton. Structured at the shoulder, generous in the lapel, and easy enough to wear over a suit or a hoodie without looking like you tried.",
    details: [
      "620gsm Italian wool melton",
      "Double-breasted with horn buttons",
      "Half-canvassed construction",
      "Two welt pockets and one interior pocket",
      "Fully lined in cupro",
    ],
    materials: "Shell: 80% wool, 20% recycled polyamide. Lining: 100% cupro.",
    care: "Dry clean only. Brush after wear and hang on a wide shoulder.",
    sizes: ["S", "M", "L", "XL", "XXL"],
    featured: true,
  },
  {
    slug: "nansen-puffer",
    name: "Nansen Down Puffer",
    price: 34000,
    category: "Outerwear",
    color: "Black",
    image: "/images/products/nansen-puffer-2.jpg",
    alt: "Model in a matte black quilted down puffer jacket beside a glass facade",
    summary: "Light enough for the city, warm enough for the mountain.",
    description:
      "Matte recycled ripstop and 650-fill down in a clean, boxy cut. It packs into its own pocket, so it lives in a bag until the temperature drops.",
    details: [
      "650-fill responsible down",
      "Matte recycled ripstop shell",
      "Packs into its own chest pocket",
      "Elasticated cuffs and hem",
      "Two zipped hand pockets",
    ],
    materials: "Shell: 100% recycled polyester. Fill: 650-fill responsible down.",
    care: "Machine wash cold. Tumble dry low with dryer balls.",
    sizes: ["S", "M", "L", "XL", "XXL"],
    featured: true,
  },
  {
    slug: "merino-crew",
    name: "Merino Cable Crew",
    price: 16500,
    category: "Knitwear",
    color: "Rust",
    image: "/images/products/merino-crew.jpg",
    alt: "Model wearing a rust-coloured cable-knit merino sweater",
    summary: "Heavyweight merino cable knit, soft against skin.",
    description:
      "A heavyweight cable-knit crew in extra-fine merino. Dense enough to wear as a mid-layer under a parka, soft enough to wear on its own with nothing underneath.",
    details: [
      "100% extra-fine merino wool",
      "7-gauge cable knit",
      "Ribbed collar, cuffs and hem",
      "Fully fashioned shoulders",
      "Mulesing-free yarn",
    ],
    materials: "100% extra-fine merino wool, mulesing-free.",
    care: "Hand wash cold or wool cycle. Dry flat away from heat.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    featured: true,
  },
  {
    slug: "kvit-flannel",
    name: "Kvit Brushed Flannel",
    price: 14500,
    category: "Shirts",
    color: "Charcoal check",
    image: "/images/products/kvit-flannel.jpg",
    alt: "Model wearing an open charcoal and cream buffalo check flannel shirt",
    summary: "A muted buffalo check, brushed soft on both sides.",
    description:
      "Brushed cotton flannel in a muted buffalo check. Cut relaxed through the body with a rounded hem, so it works tucked into wool trousers or loose over a tee.",
    details: [
      "220gsm brushed cotton flannel",
      "Relaxed fit with a rounded hem",
      "Corozo buttons",
      "Single chest pocket",
      "Double-brushed on both faces",
    ],
    materials: "100% organic cotton.",
    care: "Machine wash cold with like colours. Hang dry.",
    sizes: ["S", "M", "L", "XL", "XXL"],
  },
  {
    slug: "ridge-trouser",
    name: "Ridge Wool Trouser",
    price: 19500,
    category: "Trousers",
    color: "Stone",
    image: "/images/products/ridge-trouser.jpg",
    alt: "Detail of stone-coloured tapered wool trousers worn with black boots",
    summary: "A tapered wool blend with a hidden cargo pocket.",
    description:
      "A tapered wool-blend trouser with a hidden cargo pocket and a clean line to the ankle. Pressed enough for the office, warm enough for the walk home.",
    details: [
      "Wool-blend twill with a brushed hand",
      "Tapered leg with a slight break",
      "Hidden zip cargo pocket",
      "Adjustable waist tabs",
      "Unfinished hem for tailoring",
    ],
    materials: "62% wool, 34% recycled polyester, 4% elastane.",
    care: "Dry clean. Steam to release creases.",
    sizes: ["28", "30", "32", "34", "36"],
  },
  {
    slug: "expedition-boot",
    name: "Expedition Winter Boot",
    price: 31000,
    category: "Footwear",
    color: "Black",
    image: "/images/products/expedition-boot.jpg",
    alt: "Black leather winter boot with a lug sole standing in snow",
    summary: "Waterproof leather, shearling lining, Vibram lug sole.",
    description:
      "A waterproof leather boot on a Vibram lug sole. Shearling lining, sealed seams and a shock-absorbing midsole for long days on cold ground.",
    details: [
      "Waterproof full-grain leather",
      "Shearling lining",
      "Vibram Arctic Grip lug sole",
      "Sealed seams and a gusseted tongue",
      "Resoleable construction",
    ],
    materials: "Upper: full-grain leather. Lining: shearling. Sole: Vibram rubber.",
    care: "Wipe clean and treat leather with a wax conditioner each season.",
    sizes: ["8", "9", "10", "11", "12"],
  },
  {
    slug: "trapper-beanie",
    name: "Trapper Rib Beanie",
    price: 6500,
    category: "Accessories",
    color: "Pine",
    image: "/images/products/trapper-beanie.jpg",
    alt: "Model wearing a dark ribbed wool beanie in a snowy forest",
    summary: "Dense lambswool rib with a double-layer cuff.",
    description:
      "A dense ribbed beanie in lambswool, with a double-layer cuff that covers the ears. Worn slouchy or cuffed, it holds its shape through the season.",
    details: [
      "100% lambswool",
      "Double-layer folded cuff",
      "5x2 rib knit",
      "One size fits most",
      "Knitted in Portugal",
    ],
    materials: "100% lambswool.",
    care: "Hand wash cold. Dry flat.",
    sizes: ["One size"],
  },
  {
    slug: "svalbard-scarf",
    name: "Svalbard Wool Scarf",
    price: 9500,
    category: "Accessories",
    color: "Grey check",
    image: "/images/products/svalbard-scarf.jpg",
    alt: "Model wrapped in a grey checked wool scarf in falling snow",
    summary: "A generous lambswool check, wide enough to wrap twice.",
    description:
      "A generous lambswool scarf woven in a muted check. Wide and long enough to wrap twice without bulk at the neck, with hand-knotted fringing.",
    details: [
      "100% lambswool",
      "200 x 35 cm",
      "Hand-knotted fringe",
      "Woven in Scotland",
      "Muted two-tone check",
    ],
    materials: "100% lambswool.",
    care: "Dry clean or hand wash cold. Dry flat.",
    sizes: ["One size"],
  },
  {
    slug: "storm-anorak",
    name: "Storm Shell Anorak",
    price: 29000,
    category: "Outerwear",
    color: "Cobalt",
    image: "/images/products/storm-anorak.jpg",
    alt: "Two models in cobalt blue waterproof shell anoraks on a winter coast",
    summary: "A packable half-zip shell for wet, windy days.",
    description:
      "A packable half-zip anorak in a 2.5-layer waterproof shell. Taped seams, a deep kangaroo pocket, and a hood that cinches with one hand.",
    details: [
      "2.5-layer 20K waterproof shell",
      "Fully taped seams",
      "Half zip with a storm flap",
      "Deep kangaroo pocket",
      "Packs into its own pocket",
    ],
    materials: "100% recycled polyester with a PFC-free DWR finish.",
    care: "Machine wash cold. Tumble dry low to reactivate the DWR.",
    sizes: ["S", "M", "L", "XL", "XXL"],
  },
  {
    slug: "thermo-base",
    name: "Thermo Merino Base Layer",
    price: 9500,
    category: "Knitwear",
    color: "Black",
    image: "/images/products/thermo-base.jpg",
    alt: "Close detail of a black merino base layer fabric at the neck",
    summary: "Flatlock merino that regulates heat without bulk.",
    description:
      "A merino-blend base layer with flatlock seams and a brushed interior. Worn alone or under a shell, it regulates heat without the bulk of a second sweater.",
    details: [
      "180gsm merino blend",
      "Flatlock seams to prevent chafe",
      "Brushed interior",
      "Thumb loops at the cuff",
      "Odour resistant",
    ],
    materials: "84% merino wool, 12% recycled nylon, 4% elastane.",
    care: "Machine wash cold on a wool cycle. Dry flat.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  },
  {
    slug: "fjell-fleece",
    name: "Fjell Down Jacket",
    price: 22000,
    category: "Outerwear",
    color: "Indigo",
    image: "/images/products/fjell-down.jpg",
    alt: "Model in an indigo quilted down jacket in a snowy forest",
    summary: "A featherweight down jacket for in-between weather.",
    description:
      "A featherweight down jacket in a soft matte shell, cut to layer under a shell or wear alone on dry, cold days. Warmth without the bulk.",
    details: [
      "600-fill responsible down",
      "Matte recycled shell",
      "Two zipped hand pockets",
      "Elasticated cuffs",
      "Packs into its own pocket",
    ],
    materials: "Shell: 100% recycled polyester. Fill: 600-fill responsible down.",
    care: "Machine wash cold. Tumble dry low with dryer balls.",
    sizes: ["S", "M", "L", "XL", "XXL"],
  },
];

export const featuredProducts = products.filter((product) => product.featured);

export function getProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

export function relatedProducts(product: Product, limit = 4): Product[] {
  return products
    .filter((item) => item.slug !== product.slug && item.category === product.category)
    .concat(products.filter((item) => item.slug !== product.slug && item.category !== product.category))
    .slice(0, limit);
}
