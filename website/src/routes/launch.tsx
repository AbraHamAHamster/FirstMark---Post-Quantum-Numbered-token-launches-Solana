import type React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { exploreQuery } from "@/lib/registry.queries";
import { formatSerial } from "@/lib/explore";
import { ImagePlus, ArrowUpRight } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { meta } from "@/lib/meta";
import { useWallet, provider } from "@/components/wallet";
import { uploadMetadata, buildCreateTx, saveLaunch } from "@/lib/registry.functions";

type Pending = { signature: string; mint: string };
/* eslint-disable @typescript-eslint/no-explicit-any */
export const Route = createFileRoute("/launch")({
  head: () =>
    meta("Launch a coin · Firstmark", "Create a numbered coin on Solana mainnet through pump.fun."),
  component: Launch,
});
// Only look up completed records. A free-looking ticker may still be held.
function TickerHint({ symbol }: { symbol: string }) {
  const [settled, setSettled] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettled(symbol), 450);
    return () => clearTimeout(timer);
  }, [symbol]);
  const { data } = useQuery({
    ...exploreQuery({ q: "$" + symbol }),
    enabled: settled === symbol && /^[A-Z0-9]{1,10}$/.test(symbol),
  });
  const match = data?.rows[0];
  const taken = match && match.symbol === symbol;
  return (
    <p className="ticker-hint" id="ticker-hint" aria-live="polite">
      {taken && (
        <>
          {symbol} is registered as{" "}
          <Link to="/token/$mint" params={{ mint: match.mint }}>
            {formatSerial(match.serial)}
          </Link>
          . Choose another ticker.
        </>
      )}
    </p>
  );
}

function Launch() {
  const { address, toggle } = useWallet(),
    go = useNavigate(),
    upload = useServerFn(uploadMetadata),
    buildTx = useServerFn(buildCreateTx),
    saveIt = useServerFn(saveLaunch);
  const [name, N] = useState(""),
    [symbol, S] = useState(""),
    [desc, D] = useState(""),
    [img, I] = useState(""),
    [buy, B] = useState("0"),
    [status, say] = useState(""),
    [busy, lock] = useState(false),
    [pending, P] = useState<Pending | null>(null);
  useEffect(() => {
    try {
      P(JSON.parse(localStorage.getItem("firstmark-pending") ?? "null"));
    } catch {
      // Storage may be disabled in this browser.
    }
  }, []);
  useEffect(
    () => () => {
      if (img) URL.revokeObjectURL(img);
    },
    [img],
  );
  async function confirm(data: Pending) {
    lock(true);
    say("Confirming on-chain…");
    try {
      if (!(await saveIt({ data }))) throw Error();
      localStorage.removeItem("firstmark-pending");
      await go({ to: "/token/$mint", params: { mint: data.mint } });
    } catch {
      say("Registration pending. Check Solscan and retry confirmation without signing again.");
    } finally {
      lock(false);
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!address) return toggle();
    const form = new FormData(e.currentTarget),
      file = form.get("image") as File | null;
    if (
      !file ||
      !file.size ||
      file.size >= 5242880 ||
      new TextEncoder().encode(name.trim()).length > 32 ||
      !name.trim()
    )
      return say("Use a name of 1–32 bytes and an image under 5 MB.");
    lock(true);
    try {
      say("Uploading image…");
      const { solana, approve } = await import("@/lib/transaction");
      const { Keypair } = await solana(),
        kp = Keypair.generate(),
        mint = kp.publicKey.toString(),
        amount = Number(buy);
      form.set("mint", mint);
      form.set("creator", address);
      const pinned = await upload({ data: form });
      if ("error" in pinned) return say(pinned.error ?? "Upload failed.");
      say("Preparing launch…");
      const raw = await buildTx({ data: { mint, amount } });
      say("Approve in your wallet…");
      const signature = await approve(provider(), kp, raw, {
        mint,
        creator: address,
        name: name.trim(),
        symbol,
        metadata_uri: pinned.metadata_uri,
        amount,
      });
      const data = { signature, mint };
      P(data);
      try {
        localStorage.setItem("firstmark-pending", JSON.stringify(data));
      } catch {
        // The pending receipt is still available in memory.
      }
      await confirm(data);
    } catch (err: any) {
      say(
        err?.code === 4001 || /reject|cancel/i.test(err?.message ?? "")
          ? "Cancelled. Your ticker reservation expires in 10 minutes."
          : err?.message || "Could not prepare launch.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <main className="split">
      <div>
        <small className="eyebrow">
          <span className="bars" />
          Solana mainnet
        </small>
        <h2>Launch a coin</h2>
        {pending ? (
          <div className="panel">
            <h3>Transaction submitted</h3>
            <p>{pending.mint}</p>
            <a href={"https://solscan.io/tx/" + pending.signature} target="_blank" rel="noreferrer">
              Check transaction ↗
            </a>
            <button className="btn" disabled={busy} onClick={() => void confirm(pending)}>
              Retry confirmation
            </button>
            <button
              disabled={busy}
              onClick={() => {
                localStorage.removeItem("firstmark-pending");
                P(null);
                say("");
              }}
            >
              Clear this receipt from this device
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)}>
            <fieldset disabled={busy}>
              <div className="row">
                <label>
                  Coin name
                  <input
                    name="name"
                    onInvalid={(e) =>
                      (e.target as HTMLInputElement).setCustomValidity(
                        "Choose a name for this coin.",
                      )
                    }
                    onInput={(e) => (e.target as HTMLInputElement).setCustomValidity("")}
                    required
                    maxLength={32}
                    value={name}
                    onChange={(e) => N(e.target.value)}
                  />
                </label>
                <label>
                  Ticker
                  <input
                    name="symbol"
                    aria-describedby="ticker-hint"
                    onInvalid={(e) =>
                      (e.target as HTMLInputElement).setCustomValidity(
                        "Use 1 to 10 letters or numbers for the ticker.",
                      )
                    }
                    onInput={(e) => (e.target as HTMLInputElement).setCustomValidity("")}
                    required
                    maxLength={10}
                    pattern="[A-Z0-9]+"
                    value={symbol}
                    onChange={(e) => S(e.target.value.toUpperCase())}
                  />
                </label>
              </div>
              <TickerHint symbol={symbol} />
              <label>
                Description
                <textarea
                  rows={3}
                  name="description"
                  maxLength={500}
                  value={desc}
                  onChange={(e) => D(e.target.value)}
                />
              </label>
              <label>
                Artwork · PNG, JPG, WebP or GIF under 5 MB
                <input
                  type="file"
                  name="image"
                  onInvalid={(e) =>
                    (e.target as HTMLInputElement).setCustomValidity(
                      "Select an image for the coin.",
                    )
                  }
                  onInput={(e) => (e.target as HTMLInputElement).setCustomValidity("")}
                  required
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    I(f && f.size < 5242880 ? URL.createObjectURL(f) : "");
                    say(f && f.size >= 5242880 ? "Image too large." : "");
                  }}
                />
              </label>
              <details>
                <summary>Add social links</summary>
                <label>
                  X
                  <input type="url" name="twitter" />
                </label>
                <label>
                  Telegram
                  <input type="url" name="telegram" />
                </label>
              </details>
              <label>
                Initial buy in SOL
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.000000001"
                  value={buy}
                  onChange={(e) => B(e.target.value)}
                />
              </label>
              {Number(buy) > 0 && (
                <p className="note">
                  The requested slippage is 10%. The routed buy instruction may allow up to{" "}
                  {Math.ceil(Number(buy) * 1.22e9) / 1e9} SOL before network fees and rent. Check
                  the wallet simulation.
                </p>
              )}
              <p className="note">
                Firstmark publishes the artwork and coin details on IPFS before you sign. Your
                ticker stays reserved for 10 minutes. Check the fees in your wallet before spending
                real SOL on mainnet.
              </p>
              {address ? (
                <button className="btn">
                  Upload & review in wallet <ArrowUpRight size={18} />
                </button>
              ) : (
                <button type="button" className="btn" onClick={toggle}>
                  Connect wallet
                </button>
              )}
            </fieldset>
          </form>
        )}
        <div role="status">{status}</div>
      </div>
      <aside className="panel">
        <small>Launch summary</small>
        <div className="art">
          {img ? <img src={img} alt="Selected artwork" /> : <ImagePlus size={44} strokeWidth={1} />}
        </div>
        {(name.trim() || symbol) && (
          <h3>{[name.trim(), symbol && "$" + symbol].filter(Boolean).join(" · ")}</h3>
        )}
        {desc.trim() && <p>{desc}</p>}
        {[
          ["Registry number", "Assigned on confirmation"],
          ["Record signature", "ML-DSA-65"],
          ["Initial buy", Number(buy) ? buy + " SOL" : "None"],
          ...(Number(buy) > 0 ? [["Slippage request", "10%"]] : []),
          ["Priority fee", "0.0005 SOL"],
        ].map(([label, value]) => (
          <div key={label} className="row">
            {label}
            <code>{value}</code>
          </div>
        ))}
      </aside>
    </main>
  );
}
