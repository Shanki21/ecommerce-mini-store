import * as service from "../services/order.service.js";

export async function create(req, res) {
  const order = await service.createOrder(req.user._id, req.validated.body);
  res.status(201).json({ success: true, order });
}

export async function list(req, res) {
  const orders = await service.listOrders(req.user._id);
  res.json({ success: true, orders });
}

export async function detail(req, res) {
  const order = await service.getOrder(req.user._id, req.validated.params.id);
  res.json({ success: true, order });
}