// @vitest-environment jsdom
import { beforeEach, afterEach, describe, test, expect } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Cart from "./Cart.jsx";
import { useAuth } from "../auth/store";
import { useGuestCart } from "./store";

const product = {
  _id: "test-product",
  name: "Test Mouse",
  slug: "test-mouse",
  price: 1999,
  stock: 2,
  images: [],
};

function renderCart() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter><Cart /></MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  // Reset stores so every test starts independently.
  useAuth.getState().clear();
  useGuestCart.getState().clear();
});

afterEach(cleanup);

describe("Guest cart", () => {
  test("shows the empty cart message", () => {
    renderCart();
    expect(screen.getByText(/Your cart is empty/)).toBeInTheDocument();
  });

  test("updates totals and prevents exceeding stock", async () => {
    useGuestCart.getState().setItem(product, 1);
    renderCart();
    const user = userEvent.setup();

    expect(screen.getByText("$24.98")).toBeInTheDocument();
    const increase = screen.getByRole("button", { name: "Increase quantity" });
    await user.click(increase);

    expect(screen.getByText("$44.97")).toBeInTheDocument();
    expect(increase).toBeDisabled();
  });

  test("removes a product from the cart", async () => {
    useGuestCart.getState().setItem(product, 1);
    renderCart();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText(/Your cart is empty/)).toBeInTheDocument();
  });
});