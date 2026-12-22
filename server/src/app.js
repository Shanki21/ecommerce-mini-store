import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import authRoutes from "./routes/auth.routes.js";
import errorHandler from "./middlewares/errorHandler.js";
import { env } from "./config/env.js";
import productRoutes from "./routes/product.routes.js";
import cartRoutes from "./routes/cart.routes.js";
import orderRoutes from "./routes/order.routes.js";
import { webhook } from "./controllers/payment.controller.js";
import reviewRoutes from "./routes/review.routes.js";
import userRoutes from "./routes/user.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import path from "node:path";

const app = express();

if (env.NODE_ENV === "production") app.set("trust proxy", 1);

// Structured logs without request headers, bodies or query values.
app.use(pinoHttp({
  serializers: {
    req: req => ({
      id: req.id,
      method: req.method,
      url: req.url?.split("?")[0]
    }),
    res: res => ({ statusCode: res.statusCode })
  }
}));

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      "img-src": ["'self'", "data:", "https://res.cloudinary.com"]
    }
  }
}));

// Allow only the configured frontend origin.
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));

// Stripe's raw-body webhook will be mounted BEFORE express.json later.
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  webhook
);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "API is running" });
});

app.use("/api/auth", authRoutes);

// More feature routes will go here, above the error handler.
app.use("/api/reviews", reviewRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/products", productRoutes);
// Return JSON for unknown API endpoints.
app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found"
  });
});

// Serve the production React build from Express.
if (env.NODE_ENV === "production") {
  const dist = path.resolve(import.meta.dirname, "../../client/dist");

  app.use(express.static(dist));

  // Support refreshing React Router pages directly.
  app.get("/{*splat}", (req, res) => {
    res.sendFile(path.join(dist, "index.html"));
  });
}
app.use(errorHandler);

export default app;