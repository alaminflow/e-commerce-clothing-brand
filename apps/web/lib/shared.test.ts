import { describe, expect, it } from "vitest";
import { formatPrice } from "@rime/shared";

describe("shared helpers are reachable from the web app", () => {
  it("formats a price", () => {
    expect(formatPrice(6500)).toBe("$65");
  });
});
