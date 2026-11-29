import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimitsForTest } from "../rateLimit";

describe("API Sliding-Window Rate Limiter", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it("allows requests within the configured window and blocks excess calls", () => {
    const t0 = 1_000_000;
    expect(checkRateLimit("ip:1", 2, 10_000, t0)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(checkRateLimit("ip:1", 2, 10_000, t0 + 100)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    const blocked = checkRateLimit("ip:1", 2, 10_000, t0 + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    // Once the window expires, calls are allowed again
    const reset = checkRateLimit("ip:1", 2, 10_000, t0 + 10_001);
    expect(reset.allowed).toBe(true);
  });
});
