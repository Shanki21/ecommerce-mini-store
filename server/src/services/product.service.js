import Product from "../models/Product.js";
import Category from "../models/Category.js";
import AppError from "../utils/AppError.js";
import { invalidateCatalog } from "./cache.service.js";

export const listCategories = () => Category.find().sort({ name: 1 });

export async function listProducts(q) {
  // Soft-deleted products are never visible in the storefront.
  const filter = { isDeleted: false };

  if (q.search) filter.$text = { $search: q.search };

  if (q.category) {
    const category = await Category.findOne({ slug: q.category });
    if (!category) {
      return { items: [], total: 0, page: q.page, pages: 0 };
    }
    filter.category = category._id;
  }

  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    filter.price = {};
    if (q.minPrice !== undefined) filter.price.$gte = q.minPrice;
    if (q.maxPrice !== undefined) filter.price.$lte = q.maxPrice;
  }

  if (q.minRating !== undefined) {
    filter.avgRating = { $gte: q.minRating };
  }

  if (q.inStock === "true") filter.stock = { $gt: 0 };

  // Always apply a deterministic secondary sort for pagination.
  const sorts = {
    newest: { createdAt: -1, _id: -1 },
    "price-asc": { price: 1, _id: 1 },
    "price-desc": { price: -1, _id: -1 },
    rating: { avgRating: -1, _id: -1 }
  };

  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate("category", "name slug")
      .sort(sorts[q.sort])
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    Product.countDocuments(filter)
  ]);

  return { items, total, page: q.page, pages: Math.ceil(total / q.limit) };
}

export async function getProduct(slug) {
  const product = await Product.findOne({ slug, isDeleted: false })
    .populate("category", "name slug").lean();

  if (!product) throw new AppError("Product not found", 404);

  const related = await Product.find({
    category: product.category._id,
    _id: { $ne: product._id },
    isDeleted: false
  }).limit(4).lean();

  return { product, related };
}

async function checkCategory(category) {
  if (!(await Category.exists({ _id: category }))) {
    throw new AppError("Category not found", 400);
  }
}

export async function createProduct(data) {
  await checkCategory(data.category);

  const slug = data.name.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  if (!slug) throw new AppError("Invalid product name for slug", 400);

  const product = await Product.create({ ...data, slug });
  await invalidateCatalog();
  return product;
}

export async function updateProduct(id, data) {
  if (data.category) await checkCategory(data.category);

  // Keep the existing slug stable even if the product is renamed.
  const product = await Product.findOneAndUpdate(
    { _id: id, isDeleted: false },
    { $set: data },
    { new: true, runValidators: true }
  );

  if (!product) throw new AppError("Product not found", 404);
  await invalidateCatalog();
  return product;
}

export async function deleteProduct(id) {
  const product = await Product.findOneAndUpdate(
    { _id: id, isDeleted: false },
    { isDeleted: true },
    { returnDocument: "after" }
  );

  if (!product) throw new AppError("Product not found", 404);

  // Invalidate AFTER the soft deletion succeeds.
  await invalidateCatalog();
}