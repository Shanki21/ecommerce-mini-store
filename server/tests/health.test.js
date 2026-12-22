import request from "supertest";
import { describe, test, expect } from "@jest/globals";
import app from "../src/app.js";

describe("API health", () => {
  test("returns 200 when the API is running", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("API is running");
  });

  test("returns 404 for an unknown API route", async () => {
    const response = await request(app).get("/api/not-found");

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });
});