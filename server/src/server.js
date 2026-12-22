import app from "./app.js";
import { connectDB } from "./config/database.js";
import { env } from "./config/env.js";

async function start() {
  try {
    await connectDB();

    app.listen(env.PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${env.PORT}`);
    });
  } catch (error) {
    console.error("Startup failed:", error.name);
    process.exit(1);
  }
}

start();