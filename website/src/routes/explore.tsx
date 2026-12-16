import { createFileRoute, Link, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Search } from "lucide-react";
import { meta } from "@/lib/meta";
import { artworkUrl } from "@/lib/media";
import { exploreQuery } from "@/lib/registry.queries";
import { filterLaunches, sortLaunches, type Sort } from "@/lib/explore";

const searchSchema = z.object({
  q: z.string().max(64).optional(),
  sort: z.enum(["newest", "oldest", "ticker"]).optional(),
});

export const Route = createFileRoute("/explore")({
  validateSearch: (search) => searchSchema.parse(search),
  loader: ({ context }) => context.queryClient.ensureQueryData(exploreQuery),
  head: () =>
    meta(
      "Explore — every Firstmark launch",
      "Browse every numbered pump.fun coin registered on Firstmark, with its mint, creator and launch date.",
    ),
  component: Explore,
  errorComponent: Failed,
  notFoundComponent: () => (
    <main>
      <h2>Page not found</h2>
    </main>
  ),
});

function Failed({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main>
      <h2>The registry didn't load</h2>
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

function Explore() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { data } = useSuspenseQuery(exploreQuery);
  const { rows, online } = data;

  const q = search.q ?? "";
  const sort: Sort = search.sort ?? "newest";
  const list = sortLaunches(filterLaunches(rows, q), sort);
  const shown = q ? `${list.length} of ${rows.length}` : `${rows.length}`;

  const setQ = (value: string) => navigate({ to: "/explore", search: (prev) => ({ ...prev, q: value }) });
  const setSort = (value: Sort) => navigate({ to: "/explore", search: (prev) => ({ ...prev, sort: value }) });

  return (
    <main className="explore">
      <div className="row">
        <div>
          <small className="eyebrow">
            <span className="bars" />
            Solana mainnet
          </small>
          <h1>
            Explore<span>.</span>
          </h1>
          <p>Every coin registered on Firstmark, in the order its number was assigned.</p>
        </div>
        <small className="count">
          {shown} {shown.endsWith("1") ? "launch" : "launches"}
        </small>
      </div>

      <div className="row controls">
        <label className="search">
          <Search size={16} />
          <input
            aria-label="Search launches"
            placeholder="Name, ticker or mint"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <select
          className="select"
          aria-label="Sort launches"
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="ticker">Ticker A–Z</option>
        </select>
      </div>

      {list.length > 0 && (
        <div className="grid">
          {list.map((r) => (
            <Link className="card" key={r.mint} to="/token/$mint" params={{ mint: r.mint }}>
              <div className="art">
                <img src={artworkUrl(r.image_uri)} alt="" loading="lazy" />
              </div>
              <div>
                <code>#{String(r.serial).padStart(5, "0")}</code>
                <b>
                  {r.name} · {r.symbol}
                </b>
                <small>
                  {r.creator.slice(0, 6)}…{r.creator.slice(-4)} · {r.created_at.slice(0, 10)}
                </small>
              </div>
            </Link>
          ))}
        </div>
      )}

      {!list.length && (
        <div className="empty">
          {!online
            ? "The registry is offline. You can still preview a coin."
            : rows.length
              ? "No matching coins in the latest 500 records."
              : "The first confirmed registration will take #00001."}
        </div>
      )}
    </main>
  );
}
