import { z } from "zod";

export const pageSize = 24;
export const homeSize = 6;
export const formatSerial = (n: number) => "#" + String(n).padStart(5, "0");

export const searchSchema = z.object({
  q: z.string().max(64).optional().catch(undefined),
  sort: z.enum(["newest", "oldest", "ticker"]).optional().catch(undefined),
  page: z.number().int().min(1).max(10_000_000).optional().catch(undefined),
});

export const listSchema = searchSchema.extend({ compact: z.boolean().optional() });
export type ListOptions = z.infer<typeof listSchema>;

/** Match the displayed registration number exactly, including leading zeroes. */
export function searchFilter(input: string) {
  const q = input.trim();
  if (!q) return;
  if (/^#\d+$/.test(q)) {
    const n = Number(q.slice(1));
    return { column: "serial", value: Number.isSafeInteger(n) ? n : 0 } as const;
  }
  if (/^\$[a-z0-9]{1,10}$/i.test(q)) {
    return { column: "symbol", value: q.slice(1).toUpperCase() } as const;
  }
  // PostgREST's or() accepts raw syntax. Quote each value and escape LIKE
  // metacharacters. '*' is a PostgREST alias for '%' in LIKE patterns.
  const literal = q.replace(/[\\%_]/g, "\\$&").replaceAll("*", "\\%");
  const pattern = JSON.stringify("%" + literal + "%");
  return {
    or: ["name", "symbol", "mint", "creator"].map((col) => col + ".ilike." + pattern).join(","),
  } as const;
}
