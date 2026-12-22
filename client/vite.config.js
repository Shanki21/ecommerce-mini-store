import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  // Requests use the same origin in development and production.
  server: { proxy: { "/api": "http://localhost:5000" } }
});