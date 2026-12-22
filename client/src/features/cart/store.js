import { create } from "zustand";
import { persist } from "zustand/middleware";
export const useGuestCart = create(persist((set, get) => ({
  items: [],
  mergeId: null,
  setItem: (product, quantity) => {
    const items = get().items.filter(i => i.productId !== product._id);
    if (quantity > 0) items.push({
      productId: product._id, name: product.name, slug: product.slug,
      price: product.price, stock: product.stock, image: product.images?.[0], quantity
    });
    set({ items, mergeId: crypto.randomUUID() });
  },
  remove: id => set({ items: get().items.filter(i => i.productId !== id), mergeId: crypto.randomUUID() }),
  clear: () => set({ items: [], mergeId: null })
}), { name: "mini-store-guest-cart" }));