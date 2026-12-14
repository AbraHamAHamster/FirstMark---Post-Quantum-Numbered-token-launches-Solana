import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { meta } from "../meta";
import { registry } from "../api";
import { Viewer } from "../Viewer";
import { record } from "../record.mjs";
export const Route = createFileRoute("/token/$mint")({
  loader: ({ params }) => registry({ data: params.mint.slice(0, 64) }),
  head: ({ loaderData }) =>
    meta(
      (loaderData?.rows[0]?.name || "Launch record") + " · Firstmark",
      "View the mint, creator and signature of a numbered Solana coin.",
    ),
  component: Token,
});
function Token() {
  const {
      rows: [r],
      online,
      key,
    } = Route.useLoaderData(),
    [verified, V] = useState("Verify signature"),
    [copy, C] = useState("Copy mint");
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
  async function verify() {
    try {
      const { ml_dsa65 } = await import("@noble/post-quantum/ml-dsa.js");
      const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      V(
        key === r.public_key &&
          ml_dsa65.verify(bytes(r.proof), record(r), bytes(key))
          ? "Signature verified ✓"
          : "Invalid signature",
      );
    } catch {
      V("Unable to verify");
    }
  }
  return (
    <main className="split">
      <article className="panel">
        <small>Record #{r.serial}</small>
        <h2>
          {r.name} · {r.symbol}
        </h2>
        <img className="w-40 rounded-lg mb-4" src={r.image_uri} />
        <p>{r.description}</p>
        <small>Mint</small>
        <p>
          {r.mint}{" "}
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(r.mint);
              C("Copied");
            }}
          >
            {copy}
          </button>
        </p>
        <small>Creator</small>
        <p>{r.creator}</p>
        <div className="row">
          <a href={"https://pump.fun/coin/" + r.mint}>pump.fun ↗</a>
          <a href={"https://solscan.io/tx/" + r.signature}>Solscan ↗</a>
          <a href={r.metadata_uri}>IPFS ↗</a>
        </div>
        <button className="btn" onClick={verify}>
          {verified}
        </button>
        <details>
          <summary>ML-DSA-65 proof</summary>
          <code>{JSON.stringify(r)}</code>
        </details>
      </article>
      <div>
        <Viewer />
        <article className="panel">
          <h3>Build progress</h3>
          <p>
            {r.creator_fees == null
              ? "Awaiting verified creator fee data."
              : r.creator_fees + " SOL in verified creator fees"}
          </p>
          {["Chassis", "Legs", "Arms", "Head", "AI core"].map((part, i) => {
            const x = [1, 3, 6, 11, 20][i];
            return (
              <div className="row" key={part}>
                {part}
                <code>
                  {x} SOL · {r.creator_fees >= x ? "Built" : "Waiting"}
                </code>
              </div>
            );
          })}
        </article>
      </div>
    </main>
  );
}
