import {
  createRootRoute,
  HeadContent,
  Scripts,
  Outlet,
  Link,
} from "@tanstack/react-router";
import { Wallet, useWallet } from "../wallet";
import css from "../style.css?url";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
    links: [
      { rel: "stylesheet", href: css },
      { rel: "icon", href: "/mark.svg" },
    ],
  }),
  component: Root,
  notFoundComponent: () => (
    <main>
      <h2>Page not found</h2>
      <Link to="/">Back home</Link>
    </main>
  ),
});
function Root() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Wallet>
          <Header />
          <Outlet />
          <footer>
            <b>Firstmark</b>
            <small>SOLANA MAINNET &nbsp; / &nbsp; PUMP.FUN</small>
          </footer>
        </Wallet>
        <Scripts />
      </body>
    </html>
  );
}
function Header() {
  const { address, toggle, error } = useWallet();
  return (
    <>
      <header>
        <Link to="/" className="brand">
          <img src="/mark.svg" width="36" />
          Firstmark
        </Link>
        <nav>
          <Link to="/" activeOptions={{ exact: true }}>
            Home
          </Link>
          <Link to="/launch">Launch</Link>
          <a href="/#registry">Registry</a>
        </nav>
        <button
          className="btn"
          onClick={toggle}
          title={address ? "Disconnect wallet" : "Connect wallet"}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12q0 2 2 2h15V8M21 12h-6v4h6z" />
          </svg>
          {address
            ? address.slice(0, 4) + "…" + address.slice(-4)
            : "Connect wallet"}
        </button>
      </header>
      {error && <center role="status">{error}</center>}
    </>
  );
}
