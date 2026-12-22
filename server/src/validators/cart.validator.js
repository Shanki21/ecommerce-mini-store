import { z } from "zod";

const productId = z.string().regex(/^[a-fA-F0-9]{24}$/);

export const cartItemSchema = z.object({
  productId,
  quantity: z.number().int().min(1).max(100000)
}).strict();

export const cartProductParam = z.object({ productId }).strict();

export const mergeCartSchema = z.object({
  mergeId: z.string().uuid(),
  items: z.array(cartItemSchema).max(100)
}).strict();