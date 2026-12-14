// Test-only stubs. Only unsigned PumpPortal creation requests may leave this process.
import { randomBytes } from "node:crypto";
Object.assign(process.env, {
  PORT: "3120",
  SITE_URL: "http://127.0.0.1:3120",
  REGISTRY_SEED: randomBytes(32).toString("hex"),
  SUPABASE_URL: "https://test.invalid",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_mock",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock",
  PINATA_JWT: "mock",
});
const real = globalThis.fetch;
let intent;
globalThis.fetch = async (url, opts) => {
  const u = new URL(url);
  if (u.hostname === "uploads.pinata.cloud")
    return Response.json({
      data: { cid: "QmYwAPJzv5CZsnAzt8auVZRnGiRAzvbjqWXQMoFrBZVjE1" },
    });
  if (u.hostname === "test.invalid") {
    if (u.pathname.endsWith("reserve_launch")) {
      intent = {
        payload: JSON.parse(opts.body).p,
        expires: new Date(Date.now() + 600000).toISOString(),
      };
      return Response.json(null);
    }
    if (u.pathname.endsWith("intents")) return Response.json(intent);
    return Response.json([]);
  }
  if (
    u.href === "https://pumpportal.fun/api/trade-local" &&
    JSON.parse(opts.body).action === "create"
  )
    return real(url, opts);
  throw Error("Unexpected test network request");
};
await import("../server.mjs");
