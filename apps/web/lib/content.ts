/**
 * Editorial and policy copy.
 *
 * This lives in the repo so it is versioned and reviewable, and so the owner
 * can change a word without a CMS. Legal pages carry a last-updated date and a
 * clear note that they are templates pending professional review.
 */

export const LEGAL_REVIEWED = "December 2025";

export type JournalEntry = {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  body: string[];
};

export const journal: JournalEntry[] = [
  {
    slug: "how-we-test-for-minus-thirty",
    title: "How we test for minus thirty",
    date: "2025-11-18",
    excerpt:
      "A parka is only as good as the week you wear it in. Here is the protocol we use before anything goes on sale.",
    body: [
      "Every shell we make spends two weeks in Tromsø in February before it is approved. Two people, one coat each, the same route: a morning walk to the water, a long afternoon outside, a cold night in a tent that is deliberately under-insulated.",
      "We measure three things. Whether the wearer is still warm at the end of the day without adding layers. Whether any seam has wicked moisture inward. And whether the fabric has gone stiff at the fold lines, which is the first sign of a shell that will crack within two seasons.",
      "Anything that fails is either fixed or dropped. In the last cycle we dropped a shell because the hood cinch froze at minus eighteen. It was a beautiful jacket. It was not a winter jacket.",
    ],
  },
  {
    slug: "why-we-repair-instead-of-replace",
    title: "Why we repair instead of replace",
    date: "2025-10-02",
    excerpt:
      "The most sustainable jacket is the one you already own. Our repair bench exists to keep it that way.",
    body: [
      "A down jacket is mostly air and a thin shell. When it fails, it is almost never the down. It is a zip, a seam, a cuff that has worn through where it rubs against a bag strap.",
      "Those are all fixable. We keep spare zips for every style we have made, which is why we can still repair a jacket from our first run. Send it in, we fix it, we send it back. No receipt needed.",
      "We would rather repair a ten-year-old coat than sell you a new one. That is not a marketing position; it is simply how a winter wardrobe should work.",
    ],
  },
  {
    slug: "a-note-on-merino",
    title: "A note on merino",
    date: "2025-09-14",
    excerpt:
      "Why our base layers are merino and not synthetic, and what mulesing-free actually means.",
    body: [
      "Merino regulates heat in both directions: it holds warmth when you stop moving, and it moves moisture away when you do not. Synthetics only do the second, which is why they feel cold the moment you slow down.",
      "All of our merino is mulesing-free. That is a minimum, not a selling point. We also specify the gauge and the yarn count, because a heavy merino that pills in a month is not better than a cheap one.",
      "Wash it less than you think. Air it overnight and it will be ready again in the morning.",
    ],
  },
];

export const materials = [
  {
    title: "Recycled down",
    body: "700 and 650 fill, traced from origin and tested to minus thirty. Recycled down performs like virgin down when it is properly cleaned, and it keeps a waste stream out of landfill.",
  },
  {
    title: "Italian wool",
    body: "620gsm melton from a mill outside Biella that has been weaving the same way for four generations. It is dense, it drapes, and it resists pilling.",
  },
  {
    title: "Recycled shells",
    body: "Our waterproof shells are recycled polyester with a PFC-free DWR finish. No PFAS, no fluorocarbons, and the finish can be reactivated in a tumble dryer.",
  },
  {
    title: "Mulesing-free merino",
    body: "Extra-fine merino, specified by gauge and yarn count. Soft enough to wear against skin, dense enough to be a mid-layer.",
  },
];

export const repairs = [
  {
    title: "What we fix",
    body: "Zips, seams, cuffs, hem repairs, down replenishment, and patching a tear in the shell. If it is a fault in how the garment was made, it is free. If it is wear from use, we charge for materials only.",
  },
  {
    title: "How to send it",
    body: "Write to care@rime.studio with a photo and a short description. We will send a prepaid label. Turnaround is usually two to three weeks including shipping.",
  },
  {
    title: "How long we keep parts",
    body: "We keep spare zips, buttons and fabric for every style we have made. That is the whole point: a repair should be possible in year ten, not just year one.",
  },
];

export const faqs = [
  {
    q: "When will my order ship?",
    a: "Orders leave Oslo within one to two business days. Delivery is three to six business days depending on the destination.",
  },
  {
    q: "How much is shipping?",
    a: "Free on orders over $200. Otherwise a flat $15, regardless of how many pieces are in the bag.",
  },
  {
    q: "Can I return something?",
    a: "Yes. Return unworn pieces within 30 days for a full refund. Write to care@rime.studio and we will send a return label.",
  },
  {
    q: "Do you repair outside the warranty?",
    a: "Yes. Repairs for wear and tear are charged for materials only. We would rather fix a coat than sell you another one.",
  },
  {
    q: "Do you have a physical store?",
    a: "Not yet. Rime is online-only, and we sell directly so there is no retail margin in the price.",
  },
  {
    q: "How do I know my size?",
    a: "Every product page links to our size guide, which lists measurements for each size rather than just S, M and L. If you are between sizes, size up for outerwear and true to size for knitwear.",
  },
  {
    q: "Do you ship outside Europe?",
    a: "Yes, to the US, Canada, Australia, and the UK, alongside the EU and Norway. Duties are calculated at checkout where they apply.",
  },
  {
    q: "Will sold-out sizes come back?",
    a: "Usually. We make in small runs, and a popular size can sell out for a few weeks. Join the newsletter and we will tell you when it returns.",
  },
];

export const careGuide = [
  {
    title: "Down",
    body: "Wash cold on a gentle cycle with a down-specific detergent. Tumble dry low with dryer balls, and keep going until it is completely dry — damp down clumps and loses loft. Never dry clean down.",
  },
  {
    title: "Wool and merino",
    body: "Hand wash cold or use a wool cycle. Do not wring. Dry flat, away from heat. Air between wears and you will need to wash far less often.",
  },
  {
    title: "Waterproof shells",
    body: "Machine wash cold with a technical detergent, no fabric softener. Tumble dry low to reactivate the water-repellent finish. Wash when the fabric stops beading, not on a schedule.",
  },
  {
    title: "Leather",
    body: "Wipe clean and treat with a wax conditioner each season. Let wet leather dry at room temperature, never on a radiator.",
  },
];

export const shippingPolicy = {
  intro:
    "We ship from Oslo. Every order is packed by hand and leaves within one to two business days.",
  rows: [
    { label: "Norway", detail: "1–3 business days", price: "Free over $200, else $15" },
    { label: "Europe", detail: "3–5 business days", price: "Free over $200, else $15" },
    { label: "United Kingdom", detail: "3–6 business days", price: "Free over $200, else $15" },
    { label: "United States and Canada", detail: "4–7 business days", price: "Free over $200, else $15" },
    { label: "Australia", detail: "5–8 business days", price: "Free over $200, else $15" },
  ],
  notes: [
    "Duties and taxes are calculated at checkout where they apply.",
    "Every order is tracked. You will receive an email when it leaves Oslo.",
    "If a parcel arrives damaged, write to care@rime.studio with a photo and we will replace it.",
  ],
};

export const returnsPolicy = {
  intro:
    "If it is not right, send it back. Unworn pieces can be returned within 30 days for a full refund.",
  sections: [
    {
      title: "What can be returned",
      body: "Anything unworn with its tags, within 30 days of delivery. Try things on indoors, the way you would in a shop, and keep the packaging until you are sure.",
    },
    {
      title: "What cannot",
      body: "Pieces that have been worn, washed or altered, and anything bought on final sale. If a piece has a fault, that is a repair or replacement rather than a return, and it is free.",
    },
    {
      title: "How to start one",
      body: "Write to care@rime.studio with your order number. We will send a prepaid label. Refunds are processed within five business days of the parcel arriving back with us.",
    },
    {
      title: "Exchanges",
      body: "The quickest way to change size or colour is to return the original and place a new order, which reserves the piece you want straight away.",
    },
  ],
};

export const sizeGuide = {
  intro:
    "Measurements are in centimetres, taken flat. If you are between sizes, size up for outerwear and stay true to size for knitwear.",
  tables: [
    {
      title: "Outerwear and knitwear",
      columns: ["Size", "Chest", "Waist", "Sleeve"],
      rows: [
        ["XS", "86–91", "71–76", "81"],
        ["S", "91–97", "76–81", "83"],
        ["M", "97–102", "81–86", "85"],
        ["L", "102–107", "86–91", "87"],
        ["XL", "107–112", "91–97", "89"],
        ["XXL", "112–119", "97–104", "91"],
      ],
    },
    {
      title: "Trousers",
      columns: ["Size", "Waist", "Inseam"],
      rows: [
        ["28", "71", "76"],
        ["30", "76", "78"],
        ["32", "81", "80"],
        ["34", "86", "81"],
        ["36", "91", "82"],
      ],
    },
    {
      title: "Footwear",
      columns: ["EU", "UK", "US"],
      rows: [
        ["41", "7", "8"],
        ["42", "8", "9"],
        ["43", "9", "10"],
        ["44", "10", "11"],
        ["45", "11", "12"],
      ],
    },
  ],
};

export const aboutStory = [
  "Rime started with a problem: every winter coat we liked was either beautiful and useless, or technical and ugly. We wanted one that was neither.",
  "We design in Oslo, where the winter is long and the light is short. That shapes everything. A hood is not a detail; it is the difference between a good walk and a bad one. A zip that freezes is not a small flaw; it is a coat you cannot wear.",
  "We make in small runs, in factories we have visited, with mills we have used for years. We sell directly, which is why a coat that would cost considerably more in a shop costs what it does here.",
  "And we repair. For the life of the garment, no questions, no receipt needed. It is the only honest way to sell something meant to last a decade.",
];
