// Load environment variables from the .env file.
import "dotenv/config";

// Zod validates configuration before the server starts.
import { z } from "zod";

const schema = z.object({
  // Convert the environment string into a valid port number.
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),

  // Identify which environment the application runs in.
  NODE_ENV: z.enum(["development", "production", "test"])
    .default("development"),

  // MongoDB connection string is mandatory.
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  CLIENT_ORIGIN: z.string().url().default("http://localhost:5173")
  });



// Validate the environment and export the configuration.
export const env = schema.parse(process.env);