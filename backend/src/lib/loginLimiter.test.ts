import { describe, expect, it } from "vitest";
import { clearLoginFailures, isLoginBlocked, recordLoginFailure } from "./loginLimiter.js";

describe("loginLimiter", () => {
  it("blocks after 10 failures, case-insensitively", () => {
    const now = 1_000_000;
    for (let i = 0; i < 9; i++) recordLoginFailure("Limit@Example.com", now);
    expect(isLoginBlocked("limit@example.com", now)).toBe(false);
    recordLoginFailure("limit@example.com", now);
    expect(isLoginBlocked("LIMIT@example.com", now)).toBe(true);
  });

  it("unblocks once the 15-minute window passes", () => {
    const now = 2_000_000;
    for (let i = 0; i < 10; i++) recordLoginFailure("window@example.com", now);
    expect(isLoginBlocked("window@example.com", now + 15 * 60 * 1000)).toBe(false);
  });

  it("a successful login clears the counter", () => {
    const now = 3_000_000;
    for (let i = 0; i < 10; i++) recordLoginFailure("clear@example.com", now);
    clearLoginFailures("clear@example.com");
    expect(isLoginBlocked("clear@example.com", now)).toBe(false);
  });
});
