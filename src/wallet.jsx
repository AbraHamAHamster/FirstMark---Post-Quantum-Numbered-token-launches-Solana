import { createContext, useContext, useState, useEffect } from "react";
const Context = createContext(null);
export const useWallet = () => useContext(Context);
export const provider = () =>
  window.phantom?.solana ?? window.solflare ?? window.backpack ?? window.solana;
export function Wallet({ children }) {
  const [address, set] = useState(""),
    [error, say] = useState("");
  useEffect(() => {
    const p = provider();
    if (!p) return;
    let live = true;
    const change = (k) => {
        if (live) set(k?.toString() || "");
      },
      off = () => change(null);
    p.on?.("accountChanged", change);
    p.on?.("disconnect", off);
    p.connect({ onlyIfTrusted: true })
      .then((r) => change(r.publicKey))
      .catch(() => {});
    return () => {
      live = false;
      p.removeListener?.("accountChanged", change);
      p.removeListener?.("disconnect", off);
    };
  }, []);
  async function toggle() {
    say("");
    const p = provider();
    if (!p) {
      window.open("https://phantom.app", "_blank", "noopener");
      say("Install a Solana wallet, then refresh this page.");
      return;
    }
    try {
      if (address) {
        await p.disconnect();
        set("");
      } else set((await p.connect()).publicKey.toString());
    } catch {
      say("Wallet connection cancelled.");
    }
  }
  return (
    <Context.Provider value={{ address, toggle, error }}>
      {children}
    </Context.Provider>
  );
}
