import * as payment from "../services/payment.service.js";
import Order from "../models/Order.js";
import { stripe } from "../config/stripe.js";
import { env } from "../config/env.js";

export async function checkout(req, res) {
  const url = await payment.startPayment(
    req.user._id, req.validated.params.id
  );
  res.json({ success: true, url });
}

export async function cancel(req, res) {
  const order = await payment.cancelOrder(
    req.validated.params.id, req.user._id
  );
  res.json({ success: true, order });
}

export async function webhook(req, res) {
  let event;

  try {
    // Authenticate Stripe against the unparsed raw HTTP body.
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch {
    return res.status(400).json({
      success: false, message: "Invalid webhook signature"
    });
  }

  const session = event.data.object;

  if (event.livemode) {
    return res.status(400).json({
      success: false, message: "Live payments are not supported"
    });
  }

  if (event.type === "checkout.session.completed" &&
      session.payment_status === "paid") {
    await payment.markPaid(session);
  }

  if (event.type === "checkout.session.expired") {
    const order = await Order.findOne({ paymentSessionId: session.id });
    if (order) await payment.releaseStock(order._id, "pending");
  }

  res.json({ received: true });
}