import { describe, expect, it } from "vitest";
import { artworkUrl } from "@/lib/media";

describe("artwork URLs", () => {
  it("displays existing ipfs.io artwork through Pinata without changing its CID", () => {
    expect(artworkUrl("https://ipfs.io/ipfs/bafy-test-cid")).toBe(
      "https://gateway.pinata.cloud/ipfs/bafy-test-cid",
    );
  });

  it("leaves Pinata and non-IPFS artwork URLs unchanged", () => {
    expect(artworkUrl("https://gateway.pinata.cloud/ipfs/bafy-test-cid")).toBe(
      "https://gateway.pinata.cloud/ipfs/bafy-test-cid",
    );
    expect(artworkUrl("https://images.example.com/coin.png")).toBe(
      "https://images.example.com/coin.png",
    );
  });
});
