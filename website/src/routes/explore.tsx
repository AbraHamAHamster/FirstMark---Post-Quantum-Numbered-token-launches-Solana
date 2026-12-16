import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { RegistrySearch } from "@/components/RegistrySearch";
import { meta } from "@/lib/meta";
import { artworkUrl } from "@/lib/media";
import { exploreQuery } from "@/lib/registry.queries";
import { formatSerial, pageSize, searchSchema, type ListOptions } from "@/lib/explore";

export const Route = createFileRoute("/explore")({
  validateSearch: (search) => searchSchema.parse(search),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(exploreQuery(deps)),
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
  const { data } = useSuspenseQuery(exploreQuery(search));
  const { rows, online, total } = data;
  const { q = "", sort = "newest", page = 1 } = search;
  const pages = Math.ceil(total / pageSize);

  function update(change: ListOptions) {
    void navigate({
      to: "/explore",
      search: { ...search, ...change, page: undefined },
      replace: true,
      resetScroll: false,
    });
  }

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
          <p>Find a launch by number, name, ticker, mint or creator.</p>
        </div>
        {online && (rows.length > 0 || page === 1) && (
          <small className="count" aria-live="polite">
            {total} {q ? (total === 1 ? "match" : "matches") : total === 1 ? "launch" : "launches"}
          </small>
        )}
      </div>

      <div className="row controls">
        <RegistrySearch
          label="Search launches"
          value={q}
          onSearch={(value) => update({ q: value || undefined })}
        />
        <select
          className="select"
          aria-label="Sort launches"
          value={sort}
          onChange={(e) => update({ sort: e.target.value as ListOptions["sort"] })}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="ticker">Ticker A–Z</option>
        </select>
      </div>

      {rows.length > 0 && (
        <div className="grid">
          {rows.map((r) => (
            <Link className="card" key={r.mint} to="/token/$mint" params={{ mint: r.mint }}>
              <div className="art">
                <img src={artworkUrl(r.image_uri)} alt="" loading="lazy" />
              </div>
              <div>
                <code>{formatSerial(r.serial)}</code>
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

      {online && rows.length > 0 && pages > 1 && (
        <nav className="pagination" aria-label="Launch pages">
          {page > 1 ? (
            <Link to="/explore" search={{ ...search, page: page - 1 }}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <small>
            {page} / {pages}
          </small>
          {page < pages ? (
            <Link to="/explore" search={{ ...search, page: page + 1 }}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}

      {!rows.length && (
        <div className="empty">
          {!online ? (
            "The registry is offline. You can still preview a coin."
          ) : page > 1 ? (
            <Link to="/explore" search={{ ...search, page: undefined }}>
              Return to the first page
            </Link>
          ) : q ? (
            "No matching coins."
          ) : (
            "The first confirmed registration will take #00001."
          )}
        </div>
      )}
    </main>
  );
}
