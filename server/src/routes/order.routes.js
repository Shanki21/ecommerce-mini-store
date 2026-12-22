import { Router } from "express";
import * as order from "../controllers/order.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { createOrderSchema } from "../validators/order.validator.js";
import { idSchema } from "../validators/product.validator.js";
import * as payment from "../controllers/payment.controller.js";

const router = Router();
router.use(requireAuth);

router.post("/:id/pay", validate(idSchema, "params"), payment.checkout);
router.post("/:id/cancel", validate(idSchema, "params"), payment.cancel);
router.post("/", validate(createOrderSchema), order.create);
router.get("/", order.list);
router.get("/:id", validate(idSchema, "params"), order.detail);

export default router;