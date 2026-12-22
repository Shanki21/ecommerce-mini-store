import * as service from "../services/cart.service.js";

export async function get(req, res) {
  const cart = await service.getCart(req.user._id);
  res.json({ success: true, ...cart });
}

export async function setItem(req, res) {
  const cart = await service.setQuantity(req.user._id, req.validated.body);
  res.json({ success: true, ...cart });
}

export async function remove(req, res) {
  const cart = await service.removeItem(
    req.user._id, req.validated.params.productId
  );
  res.json({ success: true, ...cart });
}

export async function merge(req, res) {
  const cart = await service.mergeGuestCart(req.user._id, req.validated.body);
  res.json({ success: true, ...cart });
}