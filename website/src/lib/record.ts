import bs58 from "bs58";

export const pump = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";

export type RecordFields = {
  serial: number;
  mint: string;
  creator: string;
  signature: string;
  name: string;
  symbol: string;
  description: string;
  image_uri: string;
  metadata_uri: string;
};

/** Exact bytes covered by the registry's ML-DSA-65 signature. Never change the order. */
export function record(r: RecordFields): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify([
      "firstmark:v1:mainnet",
      r.serial,
      r.mint,
      r.creator,
      r.signature,
      r.name,
      r.symbol,
      r.description,
      r.image_uri,
      r.metadata_uri,
    ]),
  );
}

export type CreateCheck = { name: string; symbol: string; metadata_uri: string; creator: string };

/** Checks a pump.fun create instruction carries the reserved name, ticker, metadata and creator. */
export function checkCreate(data: Uint8Array, r: CreateCheck): boolean {
  const hex = Array.from(data.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
  if (!["181ec828051c0777", "d6904cec5f8b31b4"].includes(hex)) return false;
  let offset = 8;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (const s of [r.name, r.symbol, r.metadata_uri]) {
    const b = new TextEncoder().encode(s);
    if (offset + 4 > data.length || view.getUint32(offset, true) !== b.length) return false;
    offset += 4;
    if (!b.every((v, i) => data[offset + i] === v)) return false;
    offset += b.length;
  }
  return bs58.encode(data.slice(offset, offset + 32)) === r.creator;
}
