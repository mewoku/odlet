import { describe, expect, it } from "vitest";
import { clearAccountData, LITE_DAILY_KEY } from "./deviceData";

describe("clearAccountData", () => {
  it("removes the saved Daily result", () => {
    const removed: string[] = [];
    clearAccountData({ removeItem: (k) => void removed.push(k) });
    expect(removed).toEqual([LITE_DAILY_KEY]);
  });

  it("does not throw when storage is blocked", () => {
    expect(() =>
      clearAccountData({
        removeItem: () => {
          throw new Error("denied");
        },
      }),
    ).not.toThrow();
  });
});
