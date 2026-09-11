import { describe, expect, it } from "vitest";

import {
  APPLICATION_STATUSES,
  STALE_THRESHOLD_DAYS,
  daysSince,
  isStale,
  isValidStatus,
} from "@/lib/applications/status";

// Fixed reference point so tests are deterministic regardless of when they run.
const NOW = new Date("2026-09-11T12:00:00Z").getTime();

describe("APPLICATION_STATUSES", () => {
  it("is exactly the five funnel states", () => {
    expect([...APPLICATION_STATUSES]).toEqual([
      "sent",
      "rejected",
      "cancelled",
      "in_stages",
      "expired",
    ]);
  });
});

describe("isValidStatus", () => {
  it("accepts every declared status", () => {
    for (const status of APPLICATION_STATUSES) {
      expect(isValidStatus(status)).toBe(true);
    }
  });

  it("rejects unknown, empty, or malformed values", () => {
    expect(isValidStatus("")).toBe(false);
    expect(isValidStatus("SENT")).toBe(false);
    expect(isValidStatus("approved")).toBe(false);
    expect(isValidStatus("in-stages")).toBe(false);
    expect(isValidStatus("' OR 1=1")).toBe(false);
  });
});

describe("daysSince", () => {
  it("returns 0 for the same day", () => {
    expect(daysSince("2026-09-11", NOW)).toBe(0);
  });

  it("counts whole elapsed days", () => {
    expect(daysSince("2026-09-01", NOW)).toBe(10);
  });

  it("is negative for a future submission date", () => {
    expect(daysSince("2026-09-20", NOW)).toBeLessThan(0);
  });
});

describe("isStale (+30 days, sent only)", () => {
  it("is not stale at exactly 30 days", () => {
    // boundary: > 30, so 30 is NOT stale
    const thirtyDaysAgo = "2026-08-12"; // 30 days before 2026-09-11
    expect(daysSince(thirtyDaysAgo, NOW)).toBe(30);
    expect(isStale("sent", thirtyDaysAgo, NOW)).toBe(false);
  });

  it("is stale at 31 days when still sent", () => {
    const thirtyOneDaysAgo = "2026-08-11";
    expect(daysSince(thirtyOneDaysAgo, NOW)).toBe(31);
    expect(isStale("sent", thirtyOneDaysAgo, NOW)).toBe(true);
  });

  it("is never stale for non-sent statuses even after 30 days", () => {
    const old = "2026-01-01";
    expect(daysSince(old, NOW)).toBeGreaterThan(STALE_THRESHOLD_DAYS);
    expect(isStale("rejected", old, NOW)).toBe(false);
    expect(isStale("cancelled", old, NOW)).toBe(false);
    expect(isStale("in_stages", old, NOW)).toBe(false);
    expect(isStale("expired", old, NOW)).toBe(false);
  });

  it("is not stale for a recent sent application", () => {
    expect(isStale("sent", "2026-09-05", NOW)).toBe(false);
  });
});
