import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Ctx = { address: string; toggle: () => void; error: string };
const Context = createContext<Ctx>({ address: "", toggle: () => {}, error: "" });
export const useWallet = () => useContext(Context);
export const provider = (): any => {
  const w = window as any;
  return w.phantom?.solana ?? w.solflare ?? w.backpack ?? w.solana;
};

export function Wallet({ children }: { children: ReactNode }) {
  const [address, set] = useState(""),
    [error, say] = useState("");
  useEffect(() => {
    const p = provider();
    if (!p) return;
    let live = true;
    const change = (k: { toString(): string } | null) => {
        if (live) set(k?.toString() || "");
      },
      off = () => change(null);
    p.on?.("accountChanged", change);
    p.on?.("disconnect", off);
    p.connect({ onlyIfTrusted: true })
      .then((r: any) => change(r.publicKey))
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
  return <Context.Provider value={{ address, toggle: () => void toggle(), error }}>{children}</Context.Provider>;
}
