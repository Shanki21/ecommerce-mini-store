import app from "./app.js";
import { connectDB } from "./config/database.js";
import { env } from "./config/env.js";
import { startExpiryJob } from "./jobs/expireOrders.js";
import { connectRedis } from "./config/redis.js";

async function start() {
  try {
    await connectDB();
    await connectRedis();
    startExpiryJob();

    app.listen(env.PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${env.PORT}`);
    });
  } catch (error) {
  console.error("Startup failed:", error.name);
  console.error("Reason:", error.message);
  process.exit(1);
}
}

start();