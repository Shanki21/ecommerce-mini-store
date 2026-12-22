import { Router } from "express";
import * as product from "../controllers/product.controller.js";
import { requireAuth, requireAdmin } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import {
  idSchema, slugSchema, productQuery,
  createProductSchema, updateProductSchema
} from "../validators/product.validator.js";

const router = Router();

// Public routes. Put /categories before the dynamic :slug.
router.get("/categories", product.categories);
router.get("/", validate(productQuery, "query"), product.list);
router.get("/:slug", validate(slugSchema, "params"), product.detail);

// Only an authenticated admin can modify the catalog.
router.post("/", requireAuth, requireAdmin,
  validate(createProductSchema), product.create);

router.patch("/:id", requireAuth, requireAdmin,
  validate(idSchema, "params"),
  validate(updateProductSchema), product.update);

router.delete("/:id", requireAuth, requireAdmin,
  validate(idSchema, "params"), product.remove);

export default router;