import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, test, expect } from "@jest/globals";
import app from "../src/app.js";
import Product from "../src/models/Product.js";
import Category from "../src/models/Category.js";
import Order from "../src/models/Order.js";
import Cart from "../src/models/Cart.js";
import User from "../src/models/User.js";
import { stripe } from "../src/config/stripe.js";
import { env } from "../src/config/env.js";
import { connectRedis, disconnectRedis, getRedisClient } from "../src/config/redis.js";
import { invalidateCatalog } from "../src/services/cache.service.js";
import { createProduct, updateProduct, deleteProduct } from "../src/services/product.service.js";

let replicaSet;

beforeAll(async () => {
    // A replica set is required for MongoDB transactions.
    replicaSet = await MongoMemoryReplSet.create({
        replSet: { count: 1, storageEngine: "wiredTiger" },
    });
    await mongoose.connect(replicaSet.getUri(), {
        dbName: "ministore_test",
    });

    // Ensure indexes and collections exist before transactions.
    await Promise.all([
        User.init(), Product.init(), Category.init(),
        Order.init(), Cart.init(),
    ]);
}, 300000);

afterAll(async () => {
    await mongoose.disconnect();
    if (replicaSet) await replicaSet.stop();
});

async function registerCustomer(name, email) {
    const res = await request(app)
        .post("/api/auth/register")
        .send({ name, email, password: "TestPassword123!" });
    expect(res.status).toBe(201);
    return res.body.accessToken;
}

test("only one customer can purchase the last unit", async () => {
    // Arrange: create a product with exactly one unit available.
    const category = await Category.create({
        name: "Test Electronics", slug: "test-electronics",
    });
    const product = await Product.create({
        name: "Test Mouse",
        slug: "test-mouse",
        description: "A product for integration testing",
        category: category._id,
        sku: "TEST-MOUSE-001",
        price: 1999,
        stock: 1,
    });

    const tokens = await Promise.all([
        registerCustomer("Alice", "alice@example.com"),
        registerCustomer("Bob", "bob@example.com"),
    ]);

    // Both customers add the same item before checkout.
    for (const token of tokens) {
        const res = await request(app)
            .put("/api/cart/items")
            .set("Authorization", `Bearer ${token}`)
            .send({ productId: String(product._id), quantity: 1 });
        expect(res.status).toBe(200);
    }

    const shippingAddress = {
        line1: "12 Test Street",
        city: "Noida",
        state: "Uttar Pradesh",
        postalCode: "201301",
        country: "India",
    };
    const keys = [randomUUID(), randomUUID()];

    // Act: place both orders concurrently.
    const responses = await Promise.all(tokens.map((token, i) =>
        request(app)
            .post("/api/orders")
            .set("Authorization", `Bearer ${token}`)
            .send({ checkoutKey: keys[i], shippingAddress })
    ));

    // Assert: exactly one succeeds and one receives a conflict.
    expect(responses.map(r => r.status).sort()).toEqual([201, 409]);
    expect((await Product.findById(product._id)).stock).toBe(0);
    expect(await Order.countDocuments()).toBe(1);

    const winnerIndex = responses.findIndex(r => r.status === 201);
    const orderId = responses[winnerIndex].body.order._id;
    const winnerToken = tokens[winnerIndex];

    // Repeating the checkout must return the same order.
    const retry = await request(app)
        .post("/api/orders")
        .set("Authorization", `Bearer ${winnerToken}`)
        .send({ checkoutKey: keys[winnerIndex], shippingAddress });
    expect(retry.status).toBe(201);
    expect(retry.body.order._id).toBe(orderId);
    expect(await Order.countDocuments()).toBe(1);

    // Repeating cancellation must restore exactly one unit.
    for (let i = 0; i < 2; i++) {
        const cancelled = await request(app)
            .post(`/api/orders/${orderId}/cancel`)
            .set("Authorization", `Bearer ${winnerToken}`);
        expect(cancelled.status).toBe(200);
        expect(cancelled.body.order.status).toBe("cancelled");
    }
    expect((await Product.findById(product._id)).stock).toBe(1);
});

const redisTest = process.env.TEST_REDIS_URL ? test : test.skip;

redisTest("caches catalog reads and invalidates after product changes", async () => {
  await connectRedis();
  try {
    expect(getRedisClient()).not.toBeNull();
    await invalidateCatalog();

    const getProducts = () => request(app)
      .get("/api/products?search=CacheProbe");
    const getCategories = () => request(app)
      .get("/api/products/categories");

    // Cache an empty search result and the current category list.
    const initial = await getProducts();
    expect(initial.status).toBe(200);
    expect(initial.body.items).toHaveLength(0);
    const before = await getCategories();
    expect(before.status).toBe(200);

    const category = await Category.create({
      name: "Cache Test", slug: "cache-test",
    });
    const cachedCategories = await getCategories();
    expect(cachedCategories.body.items).toEqual(before.body.items);

    // Creating a product invalidates both cached endpoints.
    const product = await createProduct({
      name: "CacheProbe Product", description: "Test product",
      price: 1000, stock: 5, category: category._id,
      sku: "CACHE-PROBE-001", images: [],
    });
    const created = await getProducts();
    expect(created.body.items[0].stock).toBe(5);
    expect((await getCategories()).body.items.some(c => c.slug === "cache-test")).toBe(true);

    // Write directly to the isolated DB to demonstrate a cache hit.
    await Product.updateOne({ _id: product._id }, { stock: 4 });
    expect((await getProducts()).body.items[0].stock).toBe(5);

    // Normal service update invalidates the stale cached result.
    await updateProduct(product._id, { stock: 3 });
    expect((await getProducts()).body.items[0].stock).toBe(3);

    await deleteProduct(product._id);
    expect((await getProducts()).body.items).toHaveLength(0);
  } finally {
    await disconnectRedis();
  }
});

test("verifies Stripe signatures and processes payment only once", async () => {
        const category = await Category.create({
            name: "Payment Test", slug: "payment-test",
        });
        const product = await Product.create({
            name: "Test Keyboard", slug: "test-keyboard",
            description: "Payment test fixture",
            category: category._id, sku: "TEST-KEY-001",
            price: 2999, stock: 1,
        });
        const token = await registerCustomer("Charlie", "charlie@example.com");

        const cart = await request(app)
            .put("/api/cart/items")
            .set("Authorization", `Bearer ${token}`)
            .send({ productId: String(product._id), quantity: 1 });
        expect(cart.status).toBe(200);

        const checkout = await request(app)
            .post("/api/orders")
            .set("Authorization", `Bearer ${token}`)
            .send({
                checkoutKey: randomUUID(),
                shippingAddress: {
                    line1: "12 Test Street", city: "Noida",
                    state: "UP", postalCode: "201301", country: "India",
                },
            });
        expect(checkout.status).toBe(201);
        const order = checkout.body.order;

        // Associate a fake Stripe session with the pending test order.
        await Order.updateOne({ _id: order._id }, {
            paymentSessionId: "cs_test_mock_payment",
        });

        const payload = JSON.stringify({
            id: "evt_test_checkout_completed",
            object: "event",
            type: "checkout.session.completed",
            livemode: false,
            data: {
                object: {
                    id: "cs_test_mock_payment",
                    payment_status: "paid",
                    payment_intent: "pi_test_mock_payment",
                    amount_total: order.total,
                    currency: order.currency,
                    metadata: { orderId: order._id },
                }
            },
        });

        const sendWebhook = signature => request(app)
            .post("/api/payments/webhook")
            .set("Content-Type", "application/json")
            .set("Stripe-Signature", signature)
            .send(payload);

        // A forged signature must never update the order.
        const invalid = await sendWebhook("invalid-signature");
        expect(invalid.status).toBe(400);
        expect((await Order.findById(order._id)).status).toBe("pending");

        // Generate a valid signature locally using the dummy test secret.
        const signature = stripe.webhooks.generateTestHeaderString({
            payload, secret: env.STRIPE_WEBHOOK_SECRET,
        });
        expect((await sendWebhook(signature)).status).toBe(200);
        const first = await Order.findById(order._id);
        expect(first.status).toBe("paid");
        expect(first.paymentIntentId).toBe("pi_test_mock_payment");
        expect(first.paidAt).toBeInstanceOf(Date);

        // Re-deliver the very same event.
        expect((await sendWebhook(signature)).status).toBe(200);
        const replay = await Order.findById(order._id);
        expect(replay.status).toBe("paid");
        expect(replay.paidAt.getTime()).toBe(first.paidAt.getTime());
        expect((await Product.findById(product._id)).stock).toBe(0);
    });