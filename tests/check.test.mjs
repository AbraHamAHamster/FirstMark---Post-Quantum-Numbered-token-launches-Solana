import { test } from "node:test";
import assert from "node:assert/strict";
import { ml_dsa65 as dsa } from "@noble/post-quantum/ml-dsa.js";
import { record } from "../src/record.mjs";
import { inspect } from "../src/transaction.mjs";
import { Keypair, VersionedTransaction } from "@solana/web3.js";
test("number is bound to the signed proof", () => {
  const pair = dsa.keygen(),
    r = { serial: 1, mint: "test" };
  const proof = dsa.sign(record(r), pair.secretKey);
  assert(dsa.verify(proof, record(r), pair.publicKey));
  assert(!dsa.verify(proof, record({ ...r, serial: 2 }), pair.publicKey));
});
for (const amount of [0, 0.01])
  test(
    "unsigned creation with " + amount + " SOL",
    { skip: !process.env.LIVE_UNSIGNED },
    async () => {
      const r = {
        creator: Keypair.generate().publicKey.toString(),
        mint: Keypair.generate().publicKey.toString(),
        name: "IntegrationCheck",
        symbol: "CHECK",
        metadata_uri:
          "https://ipfs.io/ipfs/QmYwAPJzv5CZsnAzt8auVZRnGiRAzvbjqWXQMoFrBZVjE1",
        amount,
      };
      const res = await fetch("https://pumpportal.fun/api/trade-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicKey: r.creator,
          mint: r.mint,
          action: "create",
          tokenMetadata: {
            name: r.name,
            symbol: r.symbol,
            uri: r.metadata_uri,
          },
          denominatedInSol: "true",
          amount,
          slippage: 10,
          priorityFee: 0.0005,
          pool: "pump",
        }),
      });
      assert(res.ok);
      const msg = VersionedTransaction.deserialize(
        new Uint8Array(await res.arrayBuffer()),
      ).message;
      inspect(msg, r);
      assert.throws(() => inspect(msg, { ...r, symbol: "OTHER" }));
      assert.throws(() => inspect(msg, { ...r, creator: r.mint }));
    },
  );
