import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import AppError from "../utils/AppError.js";
import { stripe } from "../config/stripe.js";
import { env } from "../config/env.js";
import { invalidateCatalog } from "./cache.service.js";

// Stripe may retry the same webhook. Only pending can become paid.
export async function markPaid(session) {
    const order = await Order.findOne({ paymentSessionId: session.id });

    if (!order) throw new AppError("Order not found for payment", 409);

    if (
        session.payment_status !== "paid" ||
        session.metadata?.orderId !== String(order._id) ||
        session.amount_total !== order.total ||
        session.currency !== order.currency
    ) {
        throw new AppError("Payment does not match order", 409);
    }

    const updated = await Order.findOneAndUpdate(
        { _id: order._id, status: "pending" },
        {
            status: "paid",
            paymentIntentId: session.payment_intent,
            paidAt: new Date()
        },
        { new: true }
    );

    // No second state change on duplicate events.
    return updated || Order.findById(order._id);
}

export async function startPayment(userId, orderId) {
    const order = await Order.findOne({ _id: orderId, user: userId });

    if (!order) throw new AppError("Order not found", 404);

    if (order.status !== "pending" || order.cancellationRequested ||
        order.expiresAt <= new Date()) {
        throw new AppError("Order is not payable", 409);
    }

    if (order.paymentSessionId) {
        const existing = await stripe.checkout.sessions.retrieve(
            order.paymentSessionId
        );

        if (existing.status === "open") return existing.url;

        if (existing.payment_status === "paid") await markPaid(existing);

        throw new AppError("Payment session is no longer open", 409);
    }

    // The price comes from the order snapshot, never from the client.
    const lineItems = order.items.map(item => ({
        quantity: item.quantity,
        price_data: {
            currency: order.currency,
            unit_amount: item.price,
            product_data: { name: item.name }
        }
    }));

    if (order.shipping > 0) {
        lineItems.push({
            quantity: 1,
            price_data: {
                currency: order.currency,
                unit_amount: order.shipping,
                product_data: { name: "Shipping" }
            }
        });
    }

    const session = await stripe.checkout.sessions.create({
        mode: "payment",
        allowed_payment_method_types: ["card"],
        line_items: lineItems,
        metadata: { orderId: String(order._id) },
        client_reference_id: String(order._id),
        success_url: `${env.CLIENT_ORIGIN}/orders/${order._id}?payment=success`,
        cancel_url: `${env.CLIENT_ORIGIN}/orders/${order._id}?payment=cancelled`
    }, {
        // Stripe also prevents duplicate checkout sessions on retry.
        idempotencyKey: `checkout-v2-${order._id}`
    });

    const updated = await Order.findOneAndUpdate(
        {
            _id: order._id,
            status: "pending",
            cancellationRequested: { $ne: true },
            expiresAt: { $gt: new Date() }
        },
        { paymentSessionId: session.id },
        { new: true }
    );

    if (!updated) {
        // Never return a payable session for an already cancelled order.
        if (session.status === "open") {
            await stripe.checkout.sessions.expire(session.id);
        }
        throw new AppError("Order is no longer payable", 409);
    }

    return session.url;
}

// Restore stock and cancel the order atomically, exactly once.
export async function releaseStock(orderId, expectedStatus) {
  const cancelled = await mongoose.connection.transaction(async session => {
    const order = await Order.findOneAndUpdate(
      { _id: orderId, status: expectedStatus },
      { status: "cancelled" },
      { returnDocument: "after", session }
    );
    if (!order) return null;

    for (const item of order.items) {
      await Product.updateOne(
        { _id: item.product },
        { $inc: { stock: item.quantity } },
        { session }
      );
    }
    return order;
  });

  if (cancelled) await invalidateCatalog();
  return cancelled;
}

export async function cancelOrder(orderId, userId, expiryOnly = false) {
    const filter = { _id: orderId };
    if (userId) filter.user = userId;

    // Block new payment sessions and shipment while cancelling.
    let order = await Order.findOneAndUpdate(
        { ...filter, status: { $in: expiryOnly ? ["pending"] : ["pending", "paid"] } },
        { cancellationRequested: true },
        { new: true }
    );

    if (!order) {
        const existing = await Order.findOne(filter);
        if (!existing) throw new AppError("Order not found", 404);
        if (existing.status === "cancelled") return existing;
        throw new AppError("Order cannot be cancelled", 409);
    }

    if (order.status === "pending" && order.paymentSessionId) {
        let payment = await stripe.checkout.sessions.retrieve(order.paymentSessionId);

        if (payment.status === "open") {
            try {
                payment = await stripe.checkout.sessions.expire(payment.id);
            } catch {
                // Recheck: Fay have completed during cancellation.
                payment = await stripe.checkout.sessions.retrieve(payment.id);
            }
        }

        if (payment.payment_status === "paid") {
            order = await markPaid(payment);
        } else if (payment.status !== "expired") {
            throw new AppError("Payment is still processing; retry cancellation", 409);
        }
    }

    if (order.status === "pending") {
        const cancelled = await releaseStock(order._id, "pending");
        if (cancelled) return cancelled;
        order = await Order.findById(order._id);
    }

    if (order.status === "paid") {
        // Refund the test payment before releasing paid-order stock.
        // Expiry jobs reconcile a confirmed payment; only explicit customer
        // cancellation can refund a paid order.
        if (expiryOnly && order.status === "paid") {
            await Order.updateOne({ _id: order._id }, {
                cancellationRequested: false
            });
            return Order.findById(order._id);
        }
        if (!order.paymentIntentId) {
            throw new AppError("Payment details missing", 409);

        }

        const refund = order.refundId
            ? await stripe.refunds.retrieve(order.refundId)
            : await stripe.refunds.create(
                { payment_intent: order.paymentIntentId },
                { idempotencyKey: `refund-${order._id}` }
            );

        await Order.updateOne({ _id: order._id }, { refundId: refund.id });

        if (refund.status !== "succeeded") {
            throw new AppError("Refund processing; retry cancellation later", 409);
        }

        return (await releaseStock(order._id, "paid")) ||
            Order.findById(order._id);
    }

    if (order.status === "cancelled") return order;

    throw new AppError("Order cannot be cancelled", 409);
}