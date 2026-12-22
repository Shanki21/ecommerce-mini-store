import cron from "node-cron";
import Order from "../models/Order.js";
import { cancelOrder } from "../services/payment.service.js";

let running = false;

async function expireOrders() {
  // Prevent overlapping jobs in this process.
  if (running) return;
  running = true;

  try {
    const orders = await Order.find({
      status: "pending",
      expiresAt: { $lte: new Date() }
    }).select("_id").limit(100);

    for (const order of orders) {
      try {
        await cancelOrder(order._id, undefined, true);
      } catch {
        // Retry on the next scheduled run.
        console.error("Could not expire order:", String(order._id));
      }
    }
  } catch {
    console.error("Order expiry check failed");
  } finally {
    running = false;
  }
}

export function startExpiryJob() {
  // Recover expired orders after a server restart too.
  void expireOrders();

  // Run once per minute.
  cron.schedule("* * * * *", expireOrders);
}