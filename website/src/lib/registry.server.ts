import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import bs58 from "bs58";
import { ml_dsa65 as dsa } from "@noble/post-quantum/ml-dsa.js";
import { getRequestIP, getRequestUrl } from "@tanstack/react-start/server";
import { homeSize, pageSize, searchFilter, type ListOptions } from "./explore";
import { record, pump, checkCreate } from "./record";
import type { Database } from "@/integrations/supabase/types";

type Payload = {
  name: string;
  symbol: string;
  description: string;
  creator: string;
  image_uri: string;
  metadata_uri: string;
};

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
function publicDb() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (url, opts) => {
        const headers = new Headers(opts?.headers);
        headers.delete("authorization");
        headers.set("apikey", key);
        return fetch(url, { ...opts, headers });
      },
    },
  });
}
function keys() {
  const seed = process.env["REGISTRY_SEED"] ?? "";
  if (!/^[a-f0-9]{64}$/i.test(seed)) throw Error("Registry key unavailable");
  return dsa.keygen(Uint8Array.from(Buffer.from(seed, "hex")));
}
const b64 = (x: Uint8Array | ArrayBuffer) => Buffer.from(x as Uint8Array).toString("base64");

export async function listLaunches({ q = "", sort = "newest", page = 1, compact }: ListOptions) {
  const size = compact ? homeSize : pageSize;
  const start = (page - 1) * size;
  try {
    const query = publicDb()
      .from("launches")
      .select("serial,mint,name,symbol,creator,image_uri,created_at", { count: "exact" });
    const filter = searchFilter(q);
    if (filter && "or" in filter) query.or(filter.or);
    else if (filter) query.eq(filter.column, filter.value);
    if (sort === "ticker") query.order("symbol");
    const { data, count, error } = await query
      .order("serial", { ascending: sort !== "newest" })
      .range(start, start + size - 1);
    if (error && error.code !== "PGRST103") throw error;
    return { rows: data ?? [], total: count ?? 0, online: true };
  } catch (e) {
    console.error(e);
    return { rows: [], total: 0, online: false };
  }
}

export async function read(mint: string) {
  try {
    const { data, error } = await publicDb().from("launches").select("*").eq("mint", mint).limit(1);
    if (error) throw error;
    let key = "";
    try {
      key = b64(keys().publicKey);
    } catch {
      key = "";
    }
    return { rows: data ?? [], online: true, key };
  } catch (e) {
    console.error(e);
    return { rows: [], online: false, key: "" };
  }
}
export type LaunchRow = Database["public"]["Tables"]["launches"]["Row"];

const limits = new Map<string, { count: number; end: number }>();
function throttle() {
  const ip = getRequestIP({ xForwardedFor: true }) || "local",
    now = Date.now();
  for (const [k, v] of limits) if (v.end < now) limits.delete(k);
  const bucket = limits.get(ip) || { count: 0, end: now + 60000 };
  limits.set(ip, bucket);
  if (++bucket.count > 6) throw Error("Please wait a minute before trying again.");
}

async function pin(file: File) {
  const body = new FormData();
  body.set("network", "public");
  body.set("file", file);
  const r = await fetch("https://uploads.pinata.cloud/v3/files", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env["PINATA_JWT"] },
    body,
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw Error("Pinata upload failed.");
  const cid = ((await r.json()) as { data: { cid: string } }).data.cid;
  if (!/^[a-zA-Z0-9]+$/.test(cid)) throw Error("Invalid CID");
  return "https://gateway.pinata.cloud/ipfs/" + cid;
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
const link = (host: RegExp) =>
  z.union([z.literal(""), z.url({ protocol: /^https$/, hostname: host }).max(200)]);

export const uploadSchema = z.object({
  mint: address,
  creator: address,
  name: z
    .string()
    .trim()
    .min(1)
    .refine((x) => new TextEncoder().encode(x).length <= 32),
  symbol: z.string().regex(/^[A-Z0-9]{1,10}$/),
  description: z.string().max(500),
  twitter: link(/^(www\.)?(x|twitter)\.com$/),
  telegram: link(/^t\.me$/),
  image: z.file().min(1).max(5242879).mime(["image/png", "image/jpeg", "image/webp", "image/gif"]),
});

export async function upload(form: z.infer<typeof uploadSchema>) {
  if (!process.env["REGISTRY_SEED"] || !process.env["PINATA_JWT"])
    return {
      error:
        "This preview cannot submit launches yet. No artwork was uploaded and no SOL was spent.",
    };
  keys();
  throttle();
  const { mint, creator, name, symbol, description, twitter, telegram, image } = form;
  const head = Buffer.from(await image.slice(0, 12).arrayBuffer()).toString("hex");
  if (!/^(89504e470d0a1a0a|ffd8ff|47494638|52494646........57454250)/.test(head))
    throw Error("Invalid image");
  const db = await admin();
  const check = await db.from("launches").select("mint").eq("symbol", symbol);
  if (check.error || check.data.length)
    return { error: check.error ? "Registry unavailable." : "Ticker already registered." };
  const site = process.env["SITE_URL"] || getRequestUrl().origin;
  const image_uri = await pin(new File([image], "artwork", { type: image.type }));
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
          website: new URL("/token/" + mint, site).href,
        }),
      ],
      "metadata.json",
      { type: "application/json" },
    ),
  );
  const { error } = await db.rpc("reserve_launch", {
    m: mint,
    s: symbol,
    p: { name, symbol, description, creator, image_uri, metadata_uri },
  });
  return error
    ? { error: "Ticker reserved or registry unavailable. Reservations last 10 minutes." }
    : { metadata_uri, image_uri };
}

async function intent(mint: string) {
  const { data } = await (await admin()).from("intents").select("*").eq("mint", mint).single();
  if (!data) throw Error("Reservation unavailable");
  return { payload: data.payload as unknown as Payload, expires: data.expires };
}

export async function build({ mint, amount }: { mint: string; amount: number }) {
  const { payload: r, expires } = await intent(mint);
  if (Date.parse(expires) < Date.now() + 120000) throw Error("Reservation expired.");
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

export const confirmedTransactionLookup = {
  encoding: "json",
  commitment: "confirmed",
  maxSupportedTransactionVersion: 1,
} as const;

async function rpc(method: string, ...params: unknown[]) {
  const res = await fetch(process.env["SOLANA_RPC"] || "https://api.mainnet-beta.solana.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(6000),
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((await res.json()) as { result: any }).result;
}

export async function save({ mint, signature }: { mint: string; signature: string }) {
  const db = await admin();
  if ((await db.from("launches").select("mint").eq("mint", mint).maybeSingle()).data) return true;
  const { payload: r } = await intent(mint);
  for (let i = 0; i < 10; i++) {
    if (i) await new Promise((done) => setTimeout(done, 2500));
    const account = await rpc("getAccountInfo", mint, {
      encoding: "base64",
      commitment: "confirmed",
    }).catch(() => null);
    if (!account?.value) continue;
    const tx = await rpc("getTransaction", signature, confirmedTransactionLookup).catch(() => null);
    if (!tx) continue;
    const msg = tx.transaction.message,
      accounts: string[] = msg.accountKeys;
    if (
      !tx.meta ||
      tx.meta.err ||
      accounts[0] !== r.creator ||
      !accounts.slice(0, msg.header.numRequiredSignatures).includes(mint) ||
      !msg.instructions.some(
        (ix: { programIdIndex: number; accounts: number[]; data: string }) =>
          accounts[ix.programIdIndex] === pump &&
          accounts[ix.accounts[0] ?? -1] === mint &&
          checkCreate(bs58.decode(ix.data), r),
      )
    )
      throw Error("Transaction does not match launch.");
    const pair = keys();
    for (let retry = 0; retry < 6; retry++) {
      const { data, error } = await db
        .from("launches")
        .select("serial")
        .order("serial", { ascending: false })
        .limit(1);
      if (error) break;
      const serial = (data[0]?.serial || 0) + 1;
      const pq = b64(dsa.sign(record({ ...r, serial, mint, signature }), pair.secretKey));
      const saved = await db.rpc("commit_launch", {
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
