import { z } from "zod";

export const addressSchema = z.object({
  line1: z.string().trim().min(5).max(200),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().min(2).max(20),
  country: z.string().trim().min(2).max(100)
}).strict();

export const createOrderSchema = z.object({
  checkoutKey: z.string().uuid(),
  shippingAddress: addressSchema
}).strict();