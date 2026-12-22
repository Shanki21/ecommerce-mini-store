import { createClient } from "redis";
import { env } from "./env.js";


let client;

export async function connectRedis() {
  // Redis is optional: MongoDB remains the source of truth.
  if (!env.REDIS_URL) return;

  try {
    client = createClient({
      url: env.REDIS_URL,
      socket: {
        connectTimeout: 1500,
        reconnectStrategy: false,
      },
      disableOfflineQueue: true,
    });

    client.on("error", error => {
      console.warn("Redis error:", error.name);
    });

    await client.connect();
    console.log("Redis connected");
  } catch {
    // Don't prevent API startup if the optional cache is down.
    console.warn("Redis unavailable; using MongoDB directly");
  }
}

export async function disconnectRedis() {
  if (client?.isOpen) await client.close();
  client = undefined;
}

export function getRedisClient() {
  return client?.isReady ? client : null;
}