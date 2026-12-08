import argon2 from "argon2";
import type { DatabaseHandle } from "./client";

/**
 * The launch catalogue: 24 products built from the twelve existing photographs.
 * Each photo carries two colourways with their own copy and price, which gives
 * a believable range without inventing photography we do not have.
 *
 * Slugs are stable and human-readable; the storefront and the sitemap depend on
 * them, so they must never change once published.
 */

type SeedVariant = { size: string; sku: string; stock: number };

type SeedProduct = {
  slug: string;
  name: string;
  summary: string;
  description: string;
  category: string;
  color: string;
  image: string;
  alt: string;
  priceCents: number;
  salePriceCents?: number;
  featured?: boolean;
  variants: SeedVariant[];
};

const APPAREL = ["XS", "S", "M", "L", "XL", "XXL"];
const OUTER = ["S", "M", "L", "XL", "XXL"];
const TROUSER = ["28", "30", "32", "34", "36"];
const SHOES = ["8", "9", "10", "11", "12"];
const ONE = ["One size"];

function variants(sizes: string[], stock = 12, prefix: string): SeedVariant[] {
  return sizes.map((size, index) => ({
    size,
    sku: `${prefix}-${size.replace(/\s+/g, "").toUpperCase()}-${index + 1}`,
    // A little unevenness so the low-stock and sold-out states are visible.
    stock: index === 0 ? 1 : index === 1 ? 3 : stock,
  }));
}

export const catalogue: SeedProduct[] = [
  {
    slug: "kessler-parka",
    name: "Kessler Down Parka",
    summary: "A storm-ready down parka rated to minus thirty.",
    description:
      "Built around a 700-fill recycled down core and a three-layer shell, the Kessler is our warmest piece. The removable shearling hood seals out wind, and the long cut keeps the cold off your legs on the walk home.",
    category: "Outerwear",
    color: "Olive / Black",
    image: "/images/products/kessler-parka.jpg",
    alt: "Model in an olive down parka with a shearling-trimmed hood in the snow",
    priceCents: 52000,
    featured: true,
    variants: variants(OUTER, 8, "KES"),
  },
  {
    slug: "kessler-parka-ember",
    name: "Kessler Down Parka — Ember",
    summary: "The Kessler cut in a deep ember colourway.",
    description:
      "The same 700-fill recycled down core and three-layer shell as the Kessler, dyed in a deep ember that reads black indoors and warm outdoors. Fully taped, with the removable shearling hood.",
    category: "Outerwear",
    color: "Ember",
    image: "/images/products/kessler-parka.jpg",
    alt: "Down parka with a shearling hood photographed in snow",
    priceCents: 52000,
    variants: variants(OUTER, 6, "KESEM"),
  },
  {
    slug: "halvard-overcoat",
    name: "Halvard Wool Overcoat",
    summary: "Double-breasted Italian wool, cut long and clean.",
    description:
      "A double-breasted overcoat cut from 620gsm Italian wool melton. Structured at the shoulder, generous in the lapel, and easy enough to wear over a suit or a hoodie without looking like you tried.",
    category: "Outerwear",
    color: "Bone",
    image: "/images/products/halvard-overcoat.jpg",
    alt: "Model in a bone double-breasted wool overcoat on a city street",
    priceCents: 68000,
    featured: true,
    variants: variants(OUTER, 5, "HAL"),
  },
  {
    slug: "halvard-overcoat-char",
    name: "Halvard Wool Overcoat — Charcoal",
    summary: "The Halvard silhouette in a deep charcoal melton.",
    description:
      "Half-canvassed, horn buttoned, and cut from the same 620gsm Italian wool as the bone Halvard, in a charcoal that hides a commute. Cupro lined throughout.",
    category: "Outerwear",
    color: "Charcoal",
    image: "/images/products/halvard-overcoat.jpg",
    alt: "Long double-breasted overcoat worn on a city street",
    priceCents: 68000,
    variants: variants(OUTER, 5, "HALC"),
  },
  {
    slug: "nansen-puffer",
    name: "Nansen Down Puffer",
    summary: "Light enough for the city, warm enough for the mountain.",
    description:
      "Matte recycled ripstop and 650-fill down in a clean, boxy cut. It packs into its own pocket, so it lives in a bag until the temperature drops.",
    category: "Outerwear",
    color: "Black",
    image: "/images/products/nansen-puffer-2.jpg",
    alt: "Model in a matte black quilted down puffer jacket beside a glass facade",
    priceCents: 34000,
    featured: true,
    variants: variants(OUTER, 14, "NAN"),
  },
  {
    slug: "nansen-puffer-sage",
    name: "Nansen Down Puffer — Sage",
    summary: "The packable Nansen in a muted sage.",
    description:
      "650-fill responsible down in a matte recycled shell, finished in a muted sage. Elasticated cuffs and hem, two zipped hand pockets, and it still packs into its own chest pocket.",
    category: "Outerwear",
    color: "Sage",
    image: "/images/products/nansen-puffer-2.jpg",
    alt: "Quilted down puffer jacket against a glass facade",
    priceCents: 34000,
    variants: variants(OUTER, 10, "NANS"),
  },
  {
    slug: "merino-crew",
    name: "Merino Cable Crew",
    summary: "Heavyweight merino cable knit, soft against skin.",
    description:
      "A heavyweight cable-knit crew in extra-fine merino. Dense enough to wear as a mid-layer under a parka, soft enough to wear on its own with nothing underneath.",
    category: "Knitwear",
    color: "Rust",
    image: "/images/products/merino-crew.jpg",
    alt: "Model wearing a rust-coloured cable-knit merino sweater",
    priceCents: 16500,
    featured: true,
    variants: variants(APPAREL, 16, "MER"),
  },
  {
    slug: "merino-crew-oat",
    name: "Merino Cable Crew — Oat",
    summary: "The cable crew in a natural undyed oat.",
    description:
      "Seven-gauge cable knit in mulesing-free extra-fine merino, in an undyed oat that pairs with everything. Ribbed collar, cuffs and hem, fully fashioned shoulders.",
    category: "Knitwear",
    color: "Oat",
    image: "/images/products/merino-crew.jpg",
    alt: "Close view of a cable-knit merino sweater",
    priceCents: 16500,
    variants: variants(APPAREL, 14, "MERO"),
  },
  {
    slug: "kvit-flannel",
    name: "Kvit Brushed Flannel",
    summary: "A muted buffalo check, brushed soft on both sides.",
    description:
      "Brushed cotton flannel in a muted buffalo check. Cut relaxed through the body with a rounded hem, so it works tucked into wool trousers or loose over a tee.",
    category: "Shirts",
    color: "Charcoal check",
    image: "/images/products/kvit-flannel.jpg",
    alt: "Model wearing an open charcoal and cream buffalo check flannel shirt",
    priceCents: 14500,
    variants: variants(APPAREL, 18, "KVI"),
  },
  {
    slug: "kvit-flannel-red",
    name: "Kvit Brushed Flannel — Red Check",
    summary: "The brushed flannel in a warmer red check.",
    description:
      "The same 220gsm double-brushed cotton flannel in a warmer red check. Corozo buttons, a single chest pocket, and a rounded hem that sits well untucked.",
    category: "Shirts",
    color: "Red check",
    image: "/images/products/kvit-flannel.jpg",
    alt: "Buffalo check flannel shirt worn open",
    priceCents: 14500,
    salePriceCents: 11600,
    variants: variants(APPAREL, 10, "KVIR"),
  },
  {
    slug: "ridge-trouser",
    name: "Ridge Wool Trouser",
    summary: "A tapered wool blend with a hidden cargo pocket.",
    description:
      "A tapered wool-blend trouser with a hidden cargo pocket and a clean line to the ankle. Pressed enough for the office, warm enough for the walk home.",
    category: "Trousers",
    color: "Stone",
    image: "/images/products/ridge-trouser.jpg",
    alt: "Detail of stone-coloured tapered wool trousers worn with black boots",
    priceCents: 19500,
    variants: variants(TROUSER, 10, "RID"),
  },
  {
    slug: "ridge-trouser-ink",
    name: "Ridge Wool Trouser — Ink",
    summary: "The tapered wool trouser in a dark ink.",
    description:
      "Wool-blend twill with a brushed hand, tapered to a slight break. Hidden zip cargo pocket, adjustable waist tabs, and an unfinished hem so a tailor can set the length.",
    category: "Trousers",
    color: "Ink",
    image: "/images/products/ridge-trouser.jpg",
    alt: "Tapered wool trousers photographed at the ankle",
    priceCents: 19500,
    variants: variants(TROUSER, 10, "RIDI"),
  },
  {
    slug: "expedition-boot",
    name: "Expedition Winter Boot",
    summary: "Waterproof leather, shearling lining, Vibram lug sole.",
    description:
      "A waterproof leather boot on a Vibram lug sole. Shearling lining, sealed seams and a shock-absorbing midsole for long days on cold ground.",
    category: "Footwear",
    color: "Black",
    image: "/images/products/expedition-boot.jpg",
    alt: "Black leather winter boot with a lug sole standing in snow",
    priceCents: 31000,
    variants: variants(SHOES, 6, "EXP"),
  },
  {
    slug: "expedition-boot-tan",
    name: "Expedition Winter Boot — Tan",
    summary: "The Expedition boot in a tan full-grain leather.",
    description:
      "Sealed seams, a gusseted tongue and Vibram Arctic Grip underfoot, in a tan full-grain leather that scuffs into its own patina. Resoleable.",
    category: "Footwear",
    color: "Tan",
    image: "/images/products/expedition-boot.jpg",
    alt: "Winter boot with a lug sole in snow",
    priceCents: 31000,
    salePriceCents: 24800,
    variants: variants(SHOES, 6, "EXPT"),
  },
  {
    slug: "trapper-beanie",
    name: "Trapper Rib Beanie",
    summary: "Dense lambswool rib with a double-layer cuff.",
    description:
      "A dense ribbed beanie in lambswool, with a double-layer cuff that covers the ears. Worn slouchy or cuffed, it holds its shape through the season.",
    category: "Accessories",
    color: "Pine",
    image: "/images/products/trapper-beanie.jpg",
    alt: "Model wearing a dark ribbed wool beanie in a snowy forest",
    priceCents: 6500,
    variants: variants(ONE, 40, "TRAP"),
  },
  {
    slug: "trapper-beanie-char",
    name: "Trapper Rib Beanie — Charcoal",
    summary: "The lambswool rib beanie in charcoal.",
    description:
      "Knitted in Portugal in a 5x2 rib, with a double-layer folded cuff that covers the ears. One size, worn slouchy or cuffed.",
    category: "Accessories",
    color: "Charcoal",
    image: "/images/products/trapper-beanie.jpg",
    alt: "Ribbed wool beanie in a snowy setting",
    priceCents: 6500,
    variants: variants(ONE, 30, "TRAPC"),
  },
  {
    slug: "svalbard-scarf",
    name: "Svalbard Wool Scarf",
    summary: "A generous lambswool check, wide enough to wrap twice.",
    description:
      "A generous lambswool scarf woven in a muted check. Wide and long enough to wrap twice without bulk at the neck, with hand-knotted fringing.",
    category: "Accessories",
    color: "Grey check",
    image: "/images/products/svalbard-scarf.jpg",
    alt: "Model wrapped in a grey checked wool scarf in falling snow",
    priceCents: 9500,
    variants: variants(ONE, 25, "SVA"),
  },
  {
    slug: "svalbard-scarf-camel",
    name: "Svalbard Wool Scarf — Camel",
    summary: "The Scottish-woven scarf in a warm camel check.",
    description:
      "Woven in Scotland, 200 by 35 centimetres, with hand-knotted fringe. The camel check is warm without being loud.",
    category: "Accessories",
    color: "Camel check",
    image: "/images/products/svalbard-scarf.jpg",
    alt: "Checked wool scarf worn in snow",
    priceCents: 9500,
    variants: variants(ONE, 20, "SVAC"),
  },
  {
    slug: "storm-anorak",
    name: "Storm Shell Anorak",
    summary: "A packable half-zip shell for wet, windy days.",
    description:
      "A packable half-zip anorak in a 2.5-layer waterproof shell. Taped seams, a deep kangaroo pocket, and a hood that cinches with one hand.",
    category: "Outerwear",
    color: "Cobalt",
    image: "/images/products/storm-anorak.jpg",
    alt: "Two models in cobalt blue waterproof shell anoraks on a winter coast",
    priceCents: 29000,
    featured: true,
    variants: variants(OUTER, 9, "STO"),
  },
  {
    slug: "storm-anorak-stone",
    name: "Storm Shell Anorak — Stone",
    summary: "The packable storm shell in a quiet stone.",
    description:
      "Fully taped, half zipped behind a storm flap, and light enough to fold into a jacket pocket. The stone colourway hides city grime.",
    category: "Outerwear",
    color: "Stone",
    image: "/images/products/storm-anorak.jpg",
    alt: "Waterproof anorak on a winter coast",
    priceCents: 29000,
    variants: variants(OUTER, 7, "STOS"),
  },
  {
    slug: "thermo-base",
    name: "Thermo Merino Base Layer",
    summary: "Flatlock merino that regulates heat without bulk.",
    description:
      "A merino-blend base layer with flatlock seams and a brushed interior. Worn alone or under a shell, it regulates heat without the bulk of a second sweater.",
    category: "Knitwear",
    color: "Black",
    image: "/images/products/thermo-base.jpg",
    alt: "Close detail of a black merino base layer fabric at the neck",
    priceCents: 9500,
    variants: variants(APPAREL, 22, "THE"),
  },
  {
    slug: "thermo-base-grey",
    name: "Thermo Merino Base Layer — Grey",
    summary: "The flatlock base layer in a heather grey.",
    description:
      "180gsm merino blend with thumb loops and a brushed interior, in a heather grey that layers under anything. Odour resistant across several wears.",
    category: "Knitwear",
    color: "Heather grey",
    image: "/images/products/thermo-base.jpg",
    alt: "Merino base layer fabric close up",
    priceCents: 9500,
    variants: variants(APPAREL, 20, "THEG"),
  },
  {
    slug: "fjell-fleece",
    name: "Fjell Down Jacket",
    summary: "A featherweight down jacket for in-between weather.",
    description:
      "A featherweight down jacket in a soft matte shell, cut to layer under a shell or wear alone on dry, cold days. Warmth without the bulk.",
    category: "Outerwear",
    color: "Indigo",
    image: "/images/products/fjell-down.jpg",
    alt: "Model in an indigo quilted down jacket in a snowy forest",
    priceCents: 22000,
    variants: variants(OUTER, 12, "FJE"),
  },
  {
    slug: "fjell-fleece-clay",
    name: "Fjell Down Jacket — Clay",
    summary: "The featherweight down jacket in a warm clay.",
    description:
      "600-fill responsible down in a matte recycled shell. Two zipped hand pockets, elasticated cuffs, and it packs into its own pocket.",
    category: "Outerwear",
    color: "Clay",
    image: "/images/products/fjell-down.jpg",
    alt: "Quilted down jacket worn in a snowy forest",
    priceCents: 22000,
    salePriceCents: 17600,
    variants: variants(OUTER, 9, "FJEC"),
  },
];

/**
 * Creates the first admin account from ADMIN_EMAIL and ADMIN_PASSWORD.
 *
 * Refuses to run without both, so no default credential ends up in a database.
 * Safe to run repeatedly: an existing admin is left untouched.
 */
export async function seedAdmin(handle: DatabaseHandle) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.log("ADMIN_EMAIL or ADMIN_PASSWORD missing; skipping admin seed.");
    return false;
  }
  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  }

  const existing = await handle.execute("select id from users where email = $1", [email]);
  if (existing.length > 0) {
    console.log("Admin account already exists; left unchanged.");
    return false;
  }

  const hash = await argon2.hash(password, { type: argon2.argon2id });
  await handle.execute(
    `insert into users (email, password_hash, role, first_name, last_name)
     values ($1, $2, 'admin', $3, $4)`,
    [email, hash, process.env.ADMIN_FIRST_NAME ?? "Rime", process.env.ADMIN_LAST_NAME ?? "Owner"],
  );
  console.log(`Created admin account for ${email}.`);
  return true;
}

/**
 * Inserts the launch catalogue. Skips any product whose slug already exists, so
 * re-running never duplicates stock or resets counts.
 */
export async function seedCatalogue(handle: DatabaseHandle) {
  let created = 0;

  for (const product of catalogue) {
    const existing = await handle.execute("select id from products where slug = $1", [
      product.slug,
    ]);
    if (existing.length > 0) continue;

    const inserted = await handle.execute(
      `insert into products
         (slug, name, summary, description, category, color, image, alt,
          price_cents, sale_price_cents, status, featured)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'published',$11)
       returning id`,
      [
        product.slug,
        product.name,
        product.summary,
        product.description,
        product.category,
        product.color,
        product.image,
        product.alt,
        product.priceCents,
        product.salePriceCents ?? null,
        product.featured ?? false,
      ],
    );

    const productId = String(inserted[0].id);
    for (const variant of product.variants) {
      await handle.execute(
        `insert into product_variants (product_id, size, sku, stock)
         values ($1,$2,$3,$4)`,
        [productId, variant.size, variant.sku, variant.stock],
      );
    }
    created += 1;
  }

  console.log(`Seeded ${created} new products (${catalogue.length} in the catalogue).`);
  return created;
}
