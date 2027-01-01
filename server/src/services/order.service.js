import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Cart from "../models/Cart.js";
import AppError from "../utils/AppError.js";
import { shippingFor } from "./cart.service.js";
import { invalidateCatalog } from "./cache.service.js";

export async function createOrder(userId, { checkoutKey, shippingAddress }) {
  // Ensure collection and unique indexes exist before starting the transaction.
  await Order.init();

  try {
    const createdOrder = await mongoose.connection.transaction(async session => {      // Retry protection: return the previous order for the same key.
      const existing = await Order.findOne({
        user: userId, checkoutKey
      }).session(session);

      if (existing) return existing;


      const cart = await Cart.findOne({ user: userId }).session(session);

      if (!cart?.items.length) {
        throw new AppError("Cart is empty", 400);
      }

      const items = [];
      let subtotal = 0;

      for (const item of cart.items) {
        // Condition + decrement run as a single database operation.
        // Only a customer who finds enough stock can reserve it.
        const product = await Product.findOneAndUpdate(
          {
            _id: item.product,
            isDeleted: false,
            stock: { $gte: item.quantity }
          },
          { $inc: { stock: -item.quantity } },
          { session, new: true }
        );

        if (!product) {
          // Throwing aborts the transaction and restores prior changes.
          throw new AppError("One or more items are out of stock", 409);
        }

        items.push({
          product: product._id,
          name: product.name,
          price: product.price,
          quantity: item.quantity
        });

        subtotal += product.price * item.quantity;
      }

      const shipping = shippingFor(subtotal);

      // Save the order and stock reservations in the same transaction.
      const [order] = await Order.create([{
        user: userId,
        checkoutKey,
        items,
        shippingAddress,
        subtotal,
        shipping,
        total: subtotal + shipping,
        status: "pending",
        expiresAt: new Date(Date.now() + 30 * 60 * 1000)
      }], { session });

      // Clear the exact cart we checked out; a conflicting save aborts it.
      cart.items = [];
      await cart.save({ session });

      return order;
    });
    await invalidateCatalog();
    return createdOrder;
  } catch (error) {
    // Recover safely if two requests used the same checkout key.
    if (error.code === 11000) {
      const existing = await Order.findOne({ user: userId, checkoutKey });
      if (existing) return existing;
    }

    if (error.name === "VersionError") {
      throw new AppError("Cart changed. Please try again.", 409);
    }

    throw error;
  }
}

export const listOrders = userId =>
  Order.find({ user: userId }).sort({ createdAt: -1 }).lean();

export async function getOrder(userId, id) {
  // Include the user filter to prevent accessing another customer's orders.
  const order = await Order.findOne({ _id: id, user: userId });

  if (!order) throw new AppError("Order not found", 404);
  return order;
}