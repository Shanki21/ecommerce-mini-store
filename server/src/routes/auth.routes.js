import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import * as auth from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.js";
import { requireAuth } from "../middlewares/auth.js";
import { registerSchema, loginSchema } from "../validators/auth.validator.js";

const router = Router();

// Protect authentication endpoints from excessive requests.
router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  message: { success: false, message: "Too many requests. Try again later." }
}));

router.post("/register", validate(registerSchema), auth.register);
router.post("/login", validate(loginSchema), auth.login);
router.post("/refresh", auth.refresh);
router.post("/logout", auth.logout);
router.get("/me", requireAuth, auth.me);

export default router;