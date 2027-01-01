// Test-only configuration. Never use production credentials.
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/ministore_test";
process.env.JWT_SECRET = "test-secret-at-least-32-characters-long";
process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_dummy";
process.env.CLIENT_ORIGIN = "http://localhost:5173";
process.env.CLOUDINARY_CLOUD_NAME = "";
process.env.CLOUDINARY_API_KEY = "";
process.env.CLOUDINARY_API_SECRET = "";
// Never use the Redis URL from the real server .env during tests.
process.env.REDIS_URL = process.env.TEST_REDIS_URL || "redis://127.0.0.1:1";