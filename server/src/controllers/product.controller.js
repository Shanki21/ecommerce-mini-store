import * as service from "../services/product.service.js";
import { cacheAside } from "../services/cache.service.js";

// Controllers translate HTTP requests into service calls.
export async function categories(req, res) {
  const items = await cacheAside("categories", {}, () =>
    service.listCategories()
  );
  res.json({ success: true, items });
}

export async function list(req, res) {
  const query = req.validated.query;
  const result = await cacheAside("products", query, () =>
    service.listProducts(query)
  );
  res.json({ success: true, ...result });
}

export async function detail(req, res) {
  const result = await service.getProduct(req.validated.params.slug);
  res.json({ success: true, ...result });
}

export async function create(req, res) {
  const product = await service.createProduct(req.validated.body);
  res.status(201).json({ success: true, product });
}

export async function update(req, res) {
  const product = await service.updateProduct(
    req.validated.params.id,
    req.validated.body
  );
  res.json({ success: true, product });
}

export async function remove(req, res) {
  await service.deleteProduct(req.validated.params.id);
  res.json({ success: true, message: "Product deleted" });
}