import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import AppError from "../utils/AppError.js";

// Keep shipping rules in one place so cart and checkout agree.
export const shippingFor = subtotal => subtotal >= 10000 || subtotal === 0 ? 0 : 499;

async function ensureCart(userId) {
  // A unique user index guarantees one cart per customer.
  try {
    return await Cart.findOneAndUpdate(
      { user: userId },
      { $setOnInsert: { items: [] } },
      { new: true, upsert: true }
    );
  } catch (error) {
    if (error.code === 11000) return Cart.findOne({ user: userId });
    throw error;
  }
}

async function saveCart(cart) {
  try {
    await cart.save();
  } catch (error) {
    if (error.name === "VersionError") {
      throw new AppError("Cart changed. Please reload and retry.", 409);
    }
    throw error;
  }
}

export async function getCart(userId) {
  const cart = await ensureCart(userId);

  // Load all relevant products in one query.
  const products = await Product.find({
    _id: { $in: cart.items.map(i => i.product) }
  }).lean();

  const lookup = new Map(products.map(p => [String(p._id), p]));

  const items = cart.items.map(item => {
    const product = lookup.get(String(item.product));
    const available = Boolean(
      product && !product.isDeleted && product.stock >= item.quantity
    );

    return {
      productId: String(item.product),
      name: product?.name || "Unavailable product",
      slug: product?.slug,
      image: product?.images?.[0] || null,
      price: product?.price ?? 0,
      stock: product?.stock ?? 0,
      quantity: item.quantity,
      available
    };
  });

  // Never trust totals calculated by the browser.
  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity, 0
  );

  const shipping = shippingFor(subtotal);

  return {
    items,
    subtotal,
    shipping,
    total: subtotal + shipping,
    canCheckout: items.length > 0 && items.every(item => item.available)
  };
}

export async function setQuantity(userId, { productId, quantity }) {
  const product = await Product.findOne({ _id: productId, isDeleted: false });

  if (!product) throw new AppError("Product not found", 404);

  if (quantity > product.stock) {
    throw new AppError("Requested quantity exceeds available stock", 409);
  }

  const cart = await ensureCart(userId);
  const item = cart.items.find(i => String(i.product) === productId);

  if (item) item.quantity = quantity;
  else cart.items.push({ product: productId, quantity });

  await saveCart(cart);
  return getCart(userId);
}

export async function removeItem(userId, productId) {
  const cart = await ensureCart(userId);
  cart.items = cart.items.filter(i => String(i.product) !== productId);
  await saveCart(cart);

  return getCart(userId);
}

export async function mergeGuestCart(userId, { items, mergeId }) {
  const cart = await ensureCart(userId);

  // A retry of the same guest-cart merge must not double quantities.
  if (cart.lastMergeId === mergeId) {
    return { ...(await getCart(userId)), adjustments: [] };
  }

  const products = await Product.find({
    _id: { $in: items.map(i => i.productId) },
    isDeleted: false
  }).lean();

  const lookup = new Map(products.map(p => [String(p._id), p]));
  const adjustments = [];

  for (const incoming of items) {
    const product = lookup.get(incoming.productId);
    const existing = cart.items.find(i =>
      String(i.product) === incoming.productId
    );

    const desired = (existing?.quantity || 0) + incoming.quantity;
    const quantity = Math.min(desired, product?.stock || 0);

    // Report stock adjustments so customers know what changed.
    if (quantity !== desired) {
      adjustments.push({ productId: incoming.productId, quantity });
    }

    if (quantity === 0) {
      cart.items = cart.items.filter(i =>
        String(i.product) !== incoming.productId
      );
    } else if (existing) {
      existing.quantity = quantity;
    } else {
      cart.items.push({ product: incoming.productId, quantity });
    }
  }

  cart.lastMergeId = mergeId;
  await saveCart(cart);

  return { ...(await getCart(userId)), adjustments };
}