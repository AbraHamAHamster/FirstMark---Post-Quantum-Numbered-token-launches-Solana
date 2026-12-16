import { describe, it, expect } from "vitest";
import { ml_dsa65 as dsa } from "@noble/post-quantum/ml-dsa.js";
import { record } from "@/lib/record";

const base = {
  serial: 1, mint: "m", creator: "c", signature: "s", name: "N", symbol: "T",
  description: "d", image_uri: "i", metadata_uri: "u",
};

describe("registry signature", () => {
  it("binds the registry number to the signed proof", () => {
    const pair = dsa.keygen();
    const proof = dsa.sign(record(base), pair.secretKey);
    expect(dsa.verify(proof, record(base), pair.publicKey)).toBe(true);
    expect(dsa.verify(proof, record({ ...base, serial: 2 }), pair.publicKey)).toBe(false);
  });
});
