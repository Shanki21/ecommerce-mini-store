import { createHash, randomUUID } from "node:crypto";
import { getRedisClient } from "../config/redis.js";

const VERSION_KEY = "ministore:catalog:version";
const TTL = 60;

export async function cacheAside(resource, params, load) {
  const redis = getRedisClient();
  if (!redis) return load();

  let key;

  try {
    // A new generation makes all previous catalog keys obsolete.
    let version = await redis.get(VERSION_KEY);
    if (!version) {
      await redis.set(VERSION_KEY, randomUUID(), { NX: true });
      version = await redis.get(VERSION_KEY);
    }

    // Different filters and page numbers get different cache keys.
    const normalized = JSON.stringify(Object.entries(params).sort());
    const hash = createHash("sha256").update(normalized).digest("hex");
    key = `ministore:catalog:${version}:${resource}:${hash}`;

    const cached = await redis.get(key);
    if (cached !== null) {
      console.log("Cache HIT:", resource);
      return JSON.parse(cached);
    }
  } catch {
    // Cache errors must not break normal API reads.
    return load();
  }

  // Cache miss: query MongoDB using the existing service.
  const data = await load();
  try {
    await redis.set(key, JSON.stringify(data), { EX: TTL });
    console.log("Cache MISS:", resource);
  } catch {
    // The database result is still usable.
  }
  return data;
}

export async function invalidateCatalog() {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    // Old generation keys expire automatically after 60 seconds.
    await redis.set(VERSION_KEY, randomUUID());
  } catch {
    console.warn("Catalog invalidation failed; TTL will expire cache");
  }
}