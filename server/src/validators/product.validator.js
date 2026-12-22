import { z } from "zod";

export const idSchema = z.object({
  id: z.string().regex(/^[a-fA-F0-9]{24}$/)
}).strict();

export const slugSchema = z.object({
  slug: z.string().min(1).max(150)
}).strict();

export const productQuery = z.object({
  search: z.string().trim().max(120).default(""),
  category: z.string().max(100).optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().nonnegative().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  inStock: z.enum(["true", "false"]).optional(),
  sort: z.enum(["newest", "price-asc", "price-desc", "rating"])
    .default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12)
}).strict().refine(q =>
  q.minPrice === undefined || q.maxPrice === undefined ||
  q.minPrice <= q.maxPrice,
  { message: "Minimum price cannot exceed maximum" }
);

export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(3000),
  price: z.number().int().positive().max(100000000),
  category: z.string().regex(/^[a-fA-F0-9]{24}$/),
  stock: z.number().int().min(0).max(100000),
  sku: z.string().trim().min(1).max(80),
  images: z.array(z.string().url()).max(4).default([])
}).strict();

export const updateProductSchema = createProductSchema
  .omit({ images: true })
  .partial()
  .extend({ images: z.array(z.string().url()).max(4).optional() });