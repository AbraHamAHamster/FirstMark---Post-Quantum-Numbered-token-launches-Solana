import { describe, expect, it } from "vitest";
import { filterLaunches, sortLaunches, type ExploreRow } from "@/lib/explore";

const row = (serial: number, name: string, symbol: string, mint: string, creator: string): ExploreRow => ({
  serial,
  name,
  symbol,
  mint,
  creator,
  image_uri: "https://ipfs.io/ipfs/art",
  created_at: `2026-0${serial}-02T08:00:00Z`,
});

const rows = [
  row(3, "Quantum Frog", "QFROG", "9xQvE8uBzPumpMint", "5zB1kCreator"),
  row(1, "Alpha Coin", "ALPH", "3kLmOtherMint", "7pQ2Creator"),
  row(2, "Beta Token", "BTOK", "8mNpThirdMint", "2wR8Creator"),
];

describe("explore list", () => {
  it("keeps every launch when the search box is empty", () => {
    expect(filterLaunches(rows, "")).toHaveLength(3);
    expect(filterLaunches(rows, "   ")).toHaveLength(3);
  });

  it("matches ticker, mint prefix, creator and #serial, ignoring case", () => {
    expect(filterLaunches(rows, "qfrog").map((r) => r.serial)).toEqual([3]);
    expect(filterLaunches(rows, "3kl").map((r) => r.serial)).toEqual([1]);
    expect(filterLaunches(rows, "2wr8").map((r) => r.serial)).toEqual([2]);
    expect(filterLaunches(rows, "#2").map((r) => r.serial)).toEqual([2]);
    expect(filterLaunches(rows, "nothing here")).toEqual([]);
  });

  it("sorts newest first by default and oldest first on request", () => {
    expect(sortLaunches(rows, "newest").map((r) => r.serial)).toEqual([3, 2, 1]);
    expect(sortLaunches(rows, "oldest").map((r) => r.serial)).toEqual([1, 2, 3]);
  });

  it("sorts by ticker A-Z", () => {
    expect(sortLaunches(rows, "ticker").map((r) => r.symbol)).toEqual(["ALPH", "BTOK", "QFROG"]);
  });

  it("never mutates the rows it is given", () => {
    const before = rows.map((r) => r.serial);
    sortLaunches(rows, "oldest");
    expect(rows.map((r) => r.serial)).toEqual(before);
  });
});
