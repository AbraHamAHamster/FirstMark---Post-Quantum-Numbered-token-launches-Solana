import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
const key = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
export const registry = createServerFn({ method: "GET" })
  .validator(z.string().max(64))
  .handler(async ({ data }) => (await import("./store.server")).read(data));
export const uploadMetadata = createServerFn({ method: "POST" })
  .validator((data) => data)
  .handler(async ({ data }) => (await import("./store.server")).upload(data));
export const buildCreateTx = createServerFn({ method: "POST" })
  .validator(z.object({ mint: key, amount: z.number().min(0).max(100) }))
  .handler(async ({ data }) => (await import("./store.server")).build(data));
export const saveLaunch = createServerFn({ method: "POST" })
  .validator(
    z.object({
      mint: key,
      signature: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,88}$/),
    }),
  )
  .handler(async ({ data }) => (await import("./store.server")).save(data));
