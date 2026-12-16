import { describe, expect, it } from "vitest";
import { confirmedTransactionLookup } from "@/lib/registry.server";

describe("registry confirmation", () => {
  it("loads both legacy and current Solana transaction versions", () => {
    expect(confirmedTransactionLookup).toEqual({
      encoding: "json",
      commitment: "confirmed",
      maxSupportedTransactionVersion: 1,
    });
  });
});
