import { createServerFn } from "@tanstack/react-start";
import { listSchema } from "./explore";
import { z } from "zod";

const key = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);

export const registry = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.string().max(64).parse(d))
  .handler(async ({ data }) => (await import("./registry.server")).read(data));

export const explore = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => listSchema.parse(d))
  .handler(async ({ data }) => (await import("./registry.server")).listLaunches(data));

export const uploadMetadata = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw Error("Expected form data");
    return d;
  })
  .handler(async ({ data }) => {
    const m = await import("./registry.server");
    const parsed = m.uploadSchema.safeParse(Object.fromEntries(data));
    if (!parsed.success)
      return { error: "Check the name, ticker, links and image, then try again." };
    return m.upload(parsed.data);
  });

export const buildCreateTx = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ mint: key, amount: z.number().min(0).max(100) }).parse(d),
  )
  .handler(async ({ data }) => (await import("./registry.server")).build(data));

export const saveLaunch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ mint: key, signature: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,88}$/) }).parse(d),
  )
  .handler(async ({ data }) => (await import("./registry.server")).save(data));
