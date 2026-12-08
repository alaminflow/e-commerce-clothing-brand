import { z } from "zod";

/**
 * Validation lives here so the web app and the API agree on what a valid
 * request looks like. Every API body is parsed with one of these before it
 * touches the database.
 */

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(254);

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(200, "That password is too long")
  .regex(/[a-zA-Z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(120);

export const optionalNameSchema = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((value) => (value ? value : undefined));

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  firstName: optionalNameSchema,
  lastName: optionalNameSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

export const addressSchema = z.object({
  name: nameSchema,
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(120),
  region: z.string().trim().max(120).optional(),
  postalCode: z.string().trim().min(1).max(24),
  country: z.string().trim().length(2, "Use a two letter country code"),
  phone: z.string().trim().max(40).optional(),
  isDefault: z.boolean().optional(),
});

export const cartLineSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20),
});

export const checkoutSchema = z.object({
  lines: z.array(cartLineSchema).min(1).max(50),
  email: emailSchema,
  customerName: optionalNameSchema,
  discountCode: z.string().trim().max(64).optional(),
  redeemPoints: z.number().int().min(0).optional(),
  address: addressSchema.optional(),
});

export const reviewSchema = z.object({
  productId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(10, "Say a little more").max(2000),
});

export const discountCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Letters, numbers, dashes and underscores only"),
  kind: z.enum(["percent", "fixed"]),
  value: z.number().int().positive(),
  minSubtotalCents: z.number().int().min(0).optional(),
  expiresAt: z.string().datetime().optional(),
  usageLimit: z.number().int().positive().optional(),
  active: z.boolean().optional(),
});

export const productSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase words separated by dashes"),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(4000),
  summary: z.string().trim().min(10).max(300),
  category: z.enum([
    "Outerwear",
    "Knitwear",
    "Shirts",
    "Trousers",
    "Footwear",
    "Accessories",
  ]),
  color: z.string().trim().min(1).max(80),
  image: z.string().trim().min(1).max(400),
  alt: z.string().trim().min(1).max(300),
  priceCents: z.number().int().min(0),
  salePriceCents: z.number().int().min(0).optional(),
  saleEndsAt: z.string().datetime().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  featured: z.boolean().optional(),
  variants: z
    .array(
      z.object({
        size: z.string().trim().min(1).max(24),
        sku: z.string().trim().min(1).max(64),
        stock: z.number().int().min(0),
      }),
    )
    .min(1),
});

export const newsletterSchema = z.object({
  email: emailSchema,
});

export const contactSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  message: z.string().trim().min(10).max(4000),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type DiscountCodeInput = z.infer<typeof discountCodeSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;
