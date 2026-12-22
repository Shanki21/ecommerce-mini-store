import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import authRoutes from "./routes/auth.routes.js";
import errorHandler from "./middlewares/errorHandler.js";
import { env } from "./config/env.js";
import productRoutes from "./routes/product.routes.js";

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

app.use(helmet());

// Allow only the configured frontend origin.
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));

// Stripe's raw-body webhook will be mounted BEFORE express.json later.
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "API is running" });
});

app.use("/api/auth", authRoutes);

// More feature routes will go here, above the error handler.
app.use("/api/products", productRoutes);
app.use(errorHandler);

export default app;