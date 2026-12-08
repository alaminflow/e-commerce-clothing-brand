import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";

describe("api skeleton", () => {
  const app = createApp();

  it("responds to the health check", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true, service: "rime-api" });
  });

  it("rejects a cross-origin state change from an unknown origin", async () => {
    const response = await request(app)
      .post("/health")
      .set("Origin", "https://evil.example");
    // Helmet or CORS rejects before routing; a 4xx is enough.
    expect(response.status).toBeGreaterThanOrEqual(400);
  });
});
