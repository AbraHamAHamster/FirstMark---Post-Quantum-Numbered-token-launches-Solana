import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { meta } from "@/lib/meta";
import { artworkUrl } from "@/lib/media";
import { registryQuery } from "@/lib/registry.queries";
import { Viewer } from "@/components/Viewer";
import { Link2, Download } from "lucide-react";
import { formatSerial } from "@/lib/explore";
import type { LaunchRow } from "@/lib/registry.server";
import { record } from "@/lib/record";

export const Route = createFileRoute("/token/$mint")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(registryQuery(params.mint.slice(0, 64))),
  head: ({ loaderData }) =>
    meta(
      (loaderData?.rows[0]?.name || "Launch record") + " · Firstmark",
      "View the mint, creator and signature of a numbered Solana coin.",
    ),
  component: Token,
  errorComponent: Failed,
  notFoundComponent: () => (
    <main>
      <h2>Not launched yet</h2>
    </main>
  ),
});

function Failed({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main>
      <h2>This record didn't load</h2>
      <button
        className="btn"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </button>
    </main>
  );
}

function CopyButton({ label, value }: { label: string; value: string }) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 2200);
    return () => clearTimeout(timer);
  }, [message]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied");
    } catch {
      window.prompt("Copy this value", value);
    }
  }
  return (
    <button className="copy-value" onClick={copy} aria-live="polite">
      {label === "Copy link" && <Link2 size={15} aria-hidden="true" />}
      {message || label}
    </button>
  );
}

function Token() {
  const { mint } = Route.useParams();
  const { data } = useSuspenseQuery(registryQuery(mint.slice(0, 64)));
  const r = data.rows[0],
    { online, key } = data;
  if (!r)
    return (
      <main className="hero">
        <div>
          <h2>{online ? "Not launched yet" : "Registry unavailable"}</h2>
          <p>
            {online
              ? "No Firstmark record exists for this mint."
              : "This mint could not be checked."}
          </p>
          <Link to="/">Return home</Link>
        </div>
      </main>
    );
  return <RecordDetails key={r.mint} row={r} registryKey={key} />;
}

function RecordDetails({ row: r, registryKey: key }: { row: LaunchRow; registryKey: string }) {
  const [verified, setVerified] = useState("Verify signature");
  const number = formatSerial(r.serial);
  const json = JSON.stringify(r, null, 2);
  async function verify() {
    try {
      const { ml_dsa65 } = await import("@noble/post-quantum/ml-dsa.js");
      const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      if (!key) return setVerified("Verification unavailable");
      setVerified(
        key === r.public_key && ml_dsa65.verify(bytes(r.proof), record(r), bytes(key))
          ? "Signature verified ✓"
          : "Invalid signature",
      );
    } catch {
      setVerified("Unable to verify");
    }
  }
  const fees = r.creator_fees;
  return (
    <main className="split">
      <article className="panel">
        <div className="record-heading">
          <small>Record {number}</small>
          <CopyButton label="Copy link" value={`https://firstmark.fun/token/${r.mint}`} />
        </div>
        <h2>
          {r.name} · {r.symbol}
        </h2>
        <img
          style={{ width: 160, borderRadius: 8, marginBottom: 16 }}
          src={artworkUrl(r.image_uri)}
          alt={r.name}
          width={160}
          height={160}
        />
        <p>{r.description}</p>
        <small>Mint</small>
        <p>
          {r.mint} <CopyButton label="Copy mint" value={r.mint} />
        </p>
        <small>Creator</small>
        <p>{r.creator}</p>
        <div className="row">
          <a href={"https://pump.fun/coin/" + r.mint}>pump.fun ↗</a>
          <a href={"https://solscan.io/tx/" + r.signature}>Solscan ↗</a>
          <a href={r.metadata_uri}>IPFS ↗</a>
        </div>
        <button className="btn" aria-live="polite" onClick={() => void verify()}>
          {verified}
        </button>
        <details>
          <summary>ML-DSA-65 proof</summary>
          <a
            className="download-proof"
            href={"data:application/json;charset=utf-8," + encodeURIComponent(json)}
            download={`firstmark-${number.slice(1)}.json`}
          >
            <Download size={15} aria-hidden="true" /> Download JSON
          </a>
          <pre className="proof-json">
            <code>{json}</code>
          </pre>
        </details>
      </article>
      <div>
        <Viewer />
        {fees != null && (
          <article className="panel">
            <h3>Build progress</h3>
            <p>{fees} SOL in verified creator fees</p>
            {(["Chassis", "Legs", "Arms", "Head", "AI core"] as const).map((part, i) => {
              const x = [1, 3, 6, 11, 20][i] ?? 0;
              return (
                <div className="row" key={part}>
                  {part}
                  <code>
                    {x} SOL · {fees >= x ? "Built" : "Waiting"}
                  </code>
                </div>
              );
            })}
          </article>
        )}
      </div>
    </main>
  );
}
