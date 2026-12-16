import { expect, it } from "vitest";
import { build } from "vite";
import { webcrypto } from "node:crypto";
import { runInNewContext } from "node:vm";
import config from "../../vite.config";

it("generates a launch mint in a production browser bundle without a native Buffer", async () => {
  const resolved = await config({ command: "build", mode: "production", isSsrBuild: false, isPreview: false });
  const output = await build({
    configFile: false,
    ...(resolved.resolve ? { resolve: resolved.resolve } : {}),
    define: { "import.meta.env.SSR": "false" },
    logLevel: "silent",
    build: {
      write: false,
      minify: true,
      lib: { entry: "src/lib/transaction.ts", name: "LaunchBundle", formats: ["iife"] },
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  });
  const result = Array.isArray(output) ? output[0] : output;
  if (!result || !("output" in result)) throw Error("Missing browser bundle");
  const chunk = result.output.find((item) => item.type === "chunk");
  if (!chunk || chunk.type !== "chunk") throw Error("Missing browser JavaScript");
  const browser = { crypto: webcrypto, TextEncoder, TextDecoder, setTimeout, clearTimeout, console };
  const mint = await runInNewContext(
    chunk.code + "; LaunchBundle.solana().then(({Keypair}) => Keypair.generate().publicKey.toString())",
    browser,
  );
  expect(mint).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
}, 30000);