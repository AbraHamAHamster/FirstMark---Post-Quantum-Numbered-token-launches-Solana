import { afterEach, describe, expect, it, vi } from "vitest";
import { formatSerial, homeSize, pageSize, searchFilter, searchSchema } from "@/lib/explore";
import { listLaunches } from "@/lib/registry.server";

describe("registry search", () => {
  it("round-trips a displayed number and avoids partial serial matches", () => {
    expect(formatSerial(1)).toBe("#00001");
    expect(formatSerial(100001)).toBe("#100001");
    for (const q of ["#1", " #00001 ", formatSerial(1)]) {
      expect(searchFilter(q)).toEqual({ column: "serial", value: 1 });
    }
    expect(searchFilter("#00010")).toEqual({ column: "serial", value: 10 });
  });

  it("uses an exact uppercase ticker for a dollar prefix", () => {
    expect(searchFilter("$test")).toEqual({ column: "symbol", value: "TEST" });
  });

  it("matches all four text columns and quotes punctuation as data", () => {
    expect(searchFilter("  ")).toBeUndefined();
    const value = 'a,b.)"';
    expect(searchFilter(value)).toEqual({
      or: ["name", "symbol", "mint", "creator"]
        .map((column) => column + ".ilike." + JSON.stringify("%" + value + "%"))
        .join(","),
    });
  });

  it("recovers from invalid pagination and sort URLs", () => {
    expect(searchSchema.parse({ page: -1, sort: "unknown" })).toEqual({});
    expect(searchSchema.parse({ page: 22, sort: "oldest" })).toEqual({ page: 22, sort: "oldest" });
  });
});

describe("registry reads", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  function mockPage() {
    vi.stubEnv("SUPABASE_URL", "https://registry.test");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    const fetchPage = vi.fn(
      async (_url: RequestInfo | URL, _init?: RequestInit) =>
        new Response("[]", {
          headers: { "content-range": "0-0/520", "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchPage);
    return fetchPage;
  }

  it("reads beyond 500, orders by ticker and serial, and counts the full result", async () => {
    const fetchPage = mockPage();
    const result = await listLaunches({ sort: "ticker", page: 22 });
    const url = new URL(String(fetchPage.mock.calls[0]?.[0]));
    expect(result.online).toBe(true);
    expect(result.total).toBe(520);
    expect(url.searchParams.get("order")).toBe("symbol.asc,serial.asc");
    expect(url.searchParams.get("offset")).toBe(String(21 * pageSize));
    expect(url.searchParams.get("limit")).toBe(String(pageSize));
  });

  it("filters on the server before limiting the compact list", async () => {
    const fetchPage = mockPage();
    await listLaunches({ compact: true, q: "#00001" });
    const url = new URL(String(fetchPage.mock.calls[0]?.[0]));
    expect(url.searchParams.get("serial")).toBe("eq.1");
    expect(url.searchParams.get("order")).toBe("serial.desc");
    expect(url.searchParams.get("limit")).toBe(String(homeSize));
    expect(url.searchParams.get("select")).not.toContain("proof");
  });

  it("matches an existing ticker with a read-only, public lookup", async () => {
    const fetchPage = mockPage();
    await listLaunches({ q: "$test", sort: "oldest" });
    const [url, init] = fetchPage.mock.calls[0]!;
    expect(new URL(String(url)).pathname).toBe("/rest/v1/launches");
    expect(new URL(String(url)).searchParams.get("symbol")).toBe("eq.TEST");
    expect(new URL(String(url)).searchParams.get("order")).toBe("serial.asc");
    expect(init?.method).toBe("GET");
  });
});
