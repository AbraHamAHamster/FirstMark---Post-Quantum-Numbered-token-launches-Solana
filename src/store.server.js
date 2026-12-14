import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import bs58 from "bs58";
import { ml_dsa65 as dsa } from "@noble/post-quantum/ml-dsa.js";
import { record, pump, checkCreate } from "./record.mjs";
import { getRequestIP } from "@tanstack/react-start/server";
const env = process.env;
function db(admin = false) {
  return createClient(
    env.SUPABASE_URL,
    admin ? env.SUPABASE_SERVICE_ROLE_KEY : env.SUPABASE_PUBLISHABLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: admin
        ? {}
        : {
            fetch: (url, opts) => {
              const headers = new Headers(opts.headers);
              headers.delete("authorization");
              headers.set("apikey", env.SUPABASE_PUBLISHABLE_KEY);
              return fetch(url, { ...opts, headers });
            },
          },
    },
  );
}
function keys() {
  if (!/^[a-f0-9]{64}$/i.test(env.REGISTRY_SEED))
    throw Error("Registry key unavailable");
  return dsa.keygen(Buffer.from(env.REGISTRY_SEED, "hex"));
}
const b64 = (x) => Buffer.from(x).toString("base64");
export async function read(mint) {
  try {
    let q = db()
      .from("launches")
      .select(
        mint ? "*" : "serial,mint,name,symbol,creator,image_uri,created_at",
      )
      .order("serial", { ascending: false })
      .limit(100);
    const { data, error } = await (mint ? q.eq("mint", mint) : q);
    if (error) throw error;
    return { rows: data, online: true, key: mint ? b64(keys().publicKey) : "" };
  } catch {
    return { rows: [], online: false, key: "" };
  }
}
const limits = new Map();
function throttle() {
  const ip = getRequestIP() || "local",
    now = Date.now();
  for (const [k, v] of limits) if (v.end < now) limits.delete(k);
  const bucket = limits.get(ip) || { count: 0, end: now + 60000 };
  limits.set(ip, bucket);
  if (++bucket.count > 6)
    throw Error("Please wait a minute before trying again.");
}
async function pin(file) {
  const body = new FormData();
  body.set("network", "public");
  body.set("file", file);
  const r = await fetch("https://uploads.pinata.cloud/v3/files", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.PINATA_JWT },
    body,
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw Error("Pinata upload failed.");
  const cid = (await r.json()).data.cid;
  if (!/^[a-zA-Z0-9]+$/.test(cid)) throw Error("Invalid CID");
  return "https://ipfs.io/ipfs/" + cid;
}
const address = z
  .string()
  .max(44)
  .refine((x) => {
    try {
      return bs58.decode(x).length === 32;
    } catch {
      return false;
    }
  });
const link = (host) =>
  z.union([
    z.literal(""),
    z.url({ protocol: /^https$/, hostname: host }).max(200),
  ]);
export async function upload(form) {
  if (
    !env.SUPABASE_URL ||
    !env.REGISTRY_SEED ||
    !env.PINATA_JWT ||
    !env.SUPABASE_SERVICE_ROLE_KEY ||
    !env.SITE_URL ||
    !env.SUPABASE_PUBLISHABLE_KEY
  )
    return {
      error:
        "This preview cannot submit launches. No artwork was uploaded and no SOL was spent.",
    };
  keys();
  throttle();
  const { mint, creator, name, symbol, description, twitter, telegram, image } =
    z
      .object({
        mint: address,
        creator: address,
        name: z
          .string()
          .trim()
          .min(1)
          .refine((x) => Buffer.byteLength(x) <= 32),
        symbol: z.string().regex(/^[A-Z0-9]{1,10}$/),
        description: z.string().max(500),
        twitter: link(/^(www\.)?(x|twitter)\.com$/),
        telegram: link(/^t\.me$/),
        image: z
          .file()
          .min(1)
          .max(5242879)
          .mime(["image/png", "image/jpeg", "image/webp", "image/gif"]),
      })
      .parse(Object.fromEntries(form));
  const head = Buffer.from(await image.slice(0, 12).arrayBuffer()).toString(
    "hex",
  );
  if (
    !/^(89504e470d0a1a0a|ffd8ff|47494638|52494646........57454250)/.test(head)
  )
    throw Error("Invalid image");
  const admin = db(true);
  const check = await admin
    .from("launches")
    .select("mint")
    .eq("symbol", symbol);
  if (check.error || check.data.length)
    return {
      error: check.error
        ? "Registry unavailable."
        : "Ticker already registered.",
    };
  const image_uri = await pin(
    new File([image], "artwork", { type: image.type }),
  );
  const metadata_uri = await pin(
    new File(
      [
        JSON.stringify({
          name,
          symbol,
          description,
          image: image_uri,
          showName: true,
          twitter: twitter || undefined,
          telegram: telegram || undefined,
          createdOn: "https://pump.fun",
          website: new URL("/token/" + mint, env.SITE_URL).href,
        }),
      ],
      "metadata.json",
      { type: "application/json" },
    ),
  );
  const { error } = await admin.rpc("reserve_launch", {
    m: mint,
    s: symbol,
    p: { name, symbol, description, creator, image_uri, metadata_uri },
  });
  return error
    ? {
        error:
          "Ticker reserved or registry unavailable. Reservations last 10 minutes.",
      }
    : { metadata_uri, image_uri };
}
async function intent(mint) {
  const { data } = await db(true)
    .from("intents")
    .select("*")
    .eq("mint", mint)
    .single();
  if (!data) throw Error("Reservation unavailable");
  return data;
}
export async function build({ mint, amount }) {
  const { payload: r, expires } = await intent(mint);
  if (Date.parse(expires) < Date.now() + 120000)
    throw Error("Reservation expired.");
  const res = await fetch("https://pumpportal.fun/api/trade-local", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicKey: r.creator,
      action: "create",
      tokenMetadata: { name: r.name, symbol: r.symbol, uri: r.metadata_uri },
      mint,
      denominatedInSol: "true",
      amount,
      slippage: 10,
      priorityFee: 0.0005,
      pool: "pump",
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error("PumpPortal could not prepare the transaction.");
  return b64(await res.arrayBuffer());
}
async function rpc(method, ...params) {
  const res = await fetch(
    env.SOLANA_RPC || "https://api.mainnet-beta.solana.com",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(6000),
    },
  );
  return (await res.json()).result;
}
export async function save({ mint, signature }) {
  const admin = db(true);
  if (
    (await admin.from("launches").select("mint").eq("mint", mint).maybeSingle())
      .data
  )
    return true;
  const { payload: r } = await intent(mint);
  for (let i = 0; i < 10; i++) {
    if (i) await new Promise((done) => setTimeout(done, 2500));
    const account = await rpc("getAccountInfo", mint, {
      encoding: "base64",
      commitment: "confirmed",
    }).catch(() => null);
    if (!account?.value) continue;
    const tx = await rpc("getTransaction", signature, {
      encoding: "json",
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    }).catch(() => null);
    if (!tx) continue;
    const msg = tx.transaction.message,
      accounts = msg.accountKeys;
    if (
      !tx.meta ||
      tx.meta.err ||
      accounts[0] !== r.creator ||
      !accounts.slice(0, msg.header.numRequiredSignatures).includes(mint) ||
      !msg.instructions.some(
        (ix) =>
          accounts[ix.programIdIndex] === pump &&
          accounts[ix.accounts[0]] === mint &&
          checkCreate(bs58.decode(ix.data), r),
      )
    )
      throw Error("Transaction does not match launch.");
    const pair = keys();
    for (let retry = 0; retry < 6; retry++) {
      const { data, error } = await admin
        .from("launches")
        .select("serial")
        .order("serial", { ascending: false })
        .limit(1);
      if (error) break;
      const serial = (data[0]?.serial || 0) + 1;
      const pq = b64(
        dsa.sign(record({ ...r, serial, mint, signature }), pair.secretKey),
      );
      const saved = await admin.rpc("commit_launch", {
        m: mint,
        n: serial,
        sig: signature,
        pq,
        pk: b64(pair.publicKey),
      });
      if (saved.data) return true;
      if (saved.error) break;
    }
    break;
  }
  return false;
}
