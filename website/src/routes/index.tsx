import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, ArrowDown, Hash, Fingerprint, Layers3, Search } from "lucide-react";
import { useState } from "react";
import { Viewer } from "@/components/Viewer";
import { meta } from "@/lib/meta";
import { artworkUrl } from "@/lib/media";
import { registryQuery } from "@/lib/registry.queries";
import shareImage from "@/assets/share-banner.jpg.asset.json";

const shareImageUrl = `https://firstmark.fun${shareImage.url}`;

export const Route = createFileRoute("/")({
  head: () => {
    const m = meta(
      "Firstmark — Numbered Solana launches",
      "Launch a numbered pump.fun coin with a post-quantum signed record.",
    );
    return {
      ...m,
      meta: [
        ...m.meta,
        { property: "og:image", content: shareImageUrl },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: shareImageUrl },
      ],
    };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(registryQuery("")),
  component: Home,
  errorComponent: Failed,
  notFoundComponent: () => <main><h2>Page not found</h2></main>,
});

function Failed({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main>
      <h2>The registry didn't load</h2>
      <button className="btn" onClick={() => { void router.invalidate(); reset(); }}>Try again</button>
    </main>
  );
}

const steps = [
  [Hash, "Choose your ticker", "A ticker belongs to the first coin registered with it on Firstmark."],
  [Layers3, "Launch on pump.fun", "Review the initial buy and fees in your wallet. Only you can approve the mainnet transaction."],
  [Fingerprint, "Verify the record", "Once Solana confirms the launch, Firstmark assigns the next number. Anyone can check the ML-DSA-65 signature on the coin page."],
] as const;

function Home() {
  const { data } = useSuspenseQuery(registryQuery("")),
    { rows, online } = data,
    [query, set] = useState("");
  const list = rows.filter((r) =>
    [r.name, r.symbol, r.mint, "#" + r.serial].join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <main>
      <section className="hero">
        <div>
          <small className="eyebrow"><span className="bars" />Solana mainnet</small>
          <h1>Launch a<br />numbered coin<span>.</span></h1>
          <p>Launch on pump.fun. Firstmark gives each coin a number and signs its record with a post-quantum key.</p>
          <div className="actions">
            <Link className="btn" to="/launch">Launch a coin <ArrowUpRight size={19} /></Link>
            <a href="#how">How it works <ArrowDown size={16} /></a>
          </div>
        </div>
        <Viewer />
      </section>
      <section id="registry">
        <div className="row">
          <h2>Launch registry</h2>
          <label className="search">
            <Search size={16} />
            <input aria-label="Search registry" placeholder="Name, ticker or mint" value={query} onChange={(e) => set(e.target.value)} />
          </label>
        </div>
        <div className="ledger">
          <small className="entry"><span>Number</span><span>Coin</span><span>Creator</span><span>Launched (UTC)</span></small>
          {list.map((r) => (
            <Link className="entry" key={r.mint} to="/token/$mint" params={{ mint: r.mint }}>
              <code>#{String(r.serial).padStart(5, "0")}</code>
              <b><img src={artworkUrl(r.image_uri)} alt="" loading="lazy" />{r.name} · {r.symbol}</b>
              <code>{r.creator.slice(0, 6)}…</code>
              <code>{r.created_at.slice(0, 10)}</code>
            </Link>
          ))}
          {!list.length && (
            <div className="empty">
              {!online
                ? "The registry is offline. You can still preview a coin."
                : rows.length
                  ? "No matching coins in the latest 100 records."
                  : "The first confirmed registration will take #00001."}
            </div>
          )}
        </div>
      </section>
      <section id="how">
        <small>How it works</small>
        <h2>Ordinal rules. Solana speed.</h2>
        <div className="steps">
          {steps.map(([Icon, title, copy]) => (
            <article key={title}><Icon /><h3>{title}</h3><p>{copy}</p></article>
          ))}
        </div>
      </section>
    </main>
  );
}
