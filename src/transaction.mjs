import { pump, checkCreate } from "./record.mjs";
import bs58 from "bs58";
export async function solana() {
  if (import.meta.env.SSR) throw Error("Browser only");
  globalThis.Buffer ??= (await import("buffer")).Buffer;
  return import("@solana/web3.js");
}
export function inspect(msg, r) {
  const keys = msg.staticAccountKeys.map(String);
  function requireValid(ok) {
    if (!ok)
      throw Error("Unexpected launch instructions. Wallet approval blocked.");
  }
  requireValid(
    keys[0] === r.creator &&
      keys[1] === r.mint &&
      msg.header.numRequiredSignatures === 2,
  );
  let creates = 0,
    buys = 0,
    units = 1400000,
    price = 0,
    atas = 0;
  for (const ix of msg.compiledInstructions) {
    const id = keys[ix.programIdIndex],
      d = Buffer.from(ix.data),
      a = Array.from(ix.accountKeyIndexes, (k) => keys[k]);
    if (id === "ComputeBudget111111111111111111111111111111") {
      if (d[0] === 2) units = d.readUInt32LE(1);
      else if (d[0] === 3) price = Number(d.readBigUInt64LE(1));
      else requireValid(false);
    } else if (id === pump && a[0] === r.mint && checkCreate(d, r)) {
      creates++;
      requireValid(a[d[0] === 214 ? 5 : 7] === r.creator);
    } else if (id === "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL") {
      requireValid(
        ++atas === 1 &&
          a[0] === r.creator &&
          a[2] === r.creator &&
          a[3] === r.mint &&
          d.length === 1 &&
          d[0] === 1,
      );
    } else {
      requireValid(
        creates === 1 &&
          r.amount > 0 &&
          [pump, "FAdo9NCw1ssek6Z6yeWzWjhLVsr8uiCwcWNUnKgzTnHe"].includes(id) &&
          a.includes(r.mint) &&
          a.includes(r.creator),
      );
      const tag = d.subarray(0, 8).toString("hex");
      requireValid(
        ["66063d1201daebea", "66323d1201daebea", "38fc76089edfcd5f"].includes(
          tag,
        ),
      );
      const cap = Number(
        d.readBigUInt64LE(tag === "38fc76089edfcd5f" ? 8 : 16),
      );
      requireValid(cap > 0 && cap <= Math.ceil(r.amount * 1.22e9));
      buys++;
    }
  }
  requireValid(
    creates === 1 &&
      buys === Number(r.amount > 0) &&
      price * units <= 501000 * 1e6,
  );
}
export async function approve(p, kp, raw, r) {
  const { VersionedTransaction, Connection } = await solana();
  const tx = VersionedTransaction.deserialize(Buffer.from(raw, "base64"));
  inspect(tx.message, r);
  if (p.publicKey?.toString() !== r.creator)
    throw Error("Reconnect your original wallet.");
  tx.sign([kp]);
  const result = p.signAndSendTransaction
    ? await p.signAndSendTransaction(tx)
    : await new Connection(
        "https://api.mainnet-beta.solana.com",
        "confirmed",
      ).sendRawTransaction((await p.signTransaction(tx)).serialize());
  const sig = result.signature ?? result;
  return typeof sig === "string" ? sig : bs58.encode(sig);
}
