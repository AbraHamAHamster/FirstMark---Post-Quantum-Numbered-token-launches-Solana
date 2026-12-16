export type Sort = "newest" | "oldest" | "ticker";

export type ExploreRow = {
  serial: number;
  mint: string;
  name: string;
  symbol: string;
  creator: string;
  image_uri: string;
  created_at: string;
};

/** Keep every launch when the box is empty, otherwise match name, ticker, mint, creator or #serial. */
export function filterLaunches<T extends ExploreRow>(rows: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) =>
    [r.name, r.symbol, r.mint, r.creator, "#" + r.serial].join(" ").toLowerCase().includes(q),
  );
}

/** Return a new array ordered by the chosen rule; the input is never mutated. */
export function sortLaunches<T extends ExploreRow>(rows: T[], sort: Sort): T[] {
  const list = [...rows];
  if (sort === "oldest") return list.sort((a, b) => a.serial - b.serial);
  if (sort === "ticker") return list.sort((a, b) => a.symbol.localeCompare(b.symbol) || a.serial - b.serial);
  return list.sort((a, b) => b.serial - a.serial);
}
