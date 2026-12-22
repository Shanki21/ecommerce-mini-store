import { Router } from "express";
import * as cart from "../controllers/cart.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import {
  cartItemSchema, cartProductParam, mergeCartSchema
} from "../validators/cart.validator.js";

const router = Router();

// All server carts belong to authenticated users.
router.use(requireAuth);

router.get("/", cart.get);
router.put("/items", validate(cartItemSchema), cart.setItem);
router.delete("/items/:productId",
  validate(cartProductParam, "params"), cart.remove);
router.post("/merge", validate(mergeCartSchema), cart.merge);

export default router;