import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { meta } from "@/lib/meta";
import { artworkUrl } from "@/lib/media";
import { registryQuery } from "@/lib/registry.queries";
import { Viewer } from "@/components/Viewer";
import { record } from "@/lib/record";

export const Route = createFileRoute("/token/$mint")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(registryQuery(params.mint.slice(0, 64))),
  head: ({ loaderData }) =>
    meta(
      (loaderData?.rows[0]?.name || "Launch record") + " · Firstmark",
      "View the mint, creator and signature of a numbered Solana coin.",
    ),
  component: Token,
  errorComponent: Failed,
  notFoundComponent: () => <main><h2>Not launched yet</h2></main>,
});

function Failed({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main>
      <h2>This record didn't load</h2>
      <button className="btn" onClick={() => { void router.invalidate(); reset(); }}>Try again</button>
    </main>
  );
}

function Token() {
  const { mint } = Route.useParams();
  const { data } = useSuspenseQuery(registryQuery(mint.slice(0, 64)));
  const r = data.rows[0], { online, key } = data;
  const [verified, V] = useState("Verify signature"),
    [copy, C] = useState("Copy mint");
  if (!r)
    return (
      <main className="hero">
        <div>
          <h2>{online ? "Not launched yet" : "Registry unavailable"}</h2>
          <p>{online ? "No Firstmark record exists for this mint." : "This mint could not be checked."}</p>
          <Link to="/">Return home</Link>
        </div>
      </main>
    );
  const row = r;
  async function verify() {
    try {
      const { ml_dsa65 } = await import("@noble/post-quantum/ml-dsa.js");
      const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      V(
        key && key === row.public_key && ml_dsa65.verify(bytes(row.proof), record(row), bytes(key))
          ? "Signature verified ✓"
          : "Invalid signature",
      );
    } catch {
      V("Unable to verify");
    }
  }
  const fees = r.creator_fees;
  return (
    <main className="split">
      <article className="panel">
        <small>Record #{r.serial}</small>
        <h2>{r.name} · {r.symbol}</h2>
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
          {r.mint}{" "}
          <button onClick={() => void navigator.clipboard.writeText(row.mint).then(() => C("Copied"))}>{copy}</button>
        </p>
        <small>Creator</small>
        <p>{r.creator}</p>
        <div className="row">
          <a href={"https://pump.fun/coin/" + r.mint}>pump.fun ↗</a>
          <a href={"https://solscan.io/tx/" + r.signature}>Solscan ↗</a>
          <a href={r.metadata_uri}>IPFS ↗</a>
        </div>
        <button className="btn" onClick={() => void verify()}>{verified}</button>
        <details>
          <summary>ML-DSA-65 proof</summary>
          <code>{JSON.stringify(r)}</code>
        </details>
      </article>
      <div>
        <Viewer />
        <article className="panel">
          <h3>Build progress</h3>
          <p>{fees == null ? "Awaiting verified creator fee data." : fees + " SOL in verified creator fees"}</p>
          {(["Chassis", "Legs", "Arms", "Head", "AI core"] as const).map((part, i) => {
            const x = [1, 3, 6, 11, 20][i] ?? 0;
            return (
              <div className="row" key={part}>
                {part}
                <code>{x} SOL · {fees != null && fees >= x ? "Built" : "Waiting"}</code>
              </div>
            );
          })}
        </article>
      </div>
    </main>
  );
}
