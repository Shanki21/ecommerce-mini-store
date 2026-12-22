// Convert integer cents into a formatted US dollar price.
export const money = cents => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
}).format((cents || 0) / 100);