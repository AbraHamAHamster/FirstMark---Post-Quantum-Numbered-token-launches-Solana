import type { ListOptions } from "./explore";
import { queryOptions } from "@tanstack/react-query";
import { explore, registry } from "./registry.functions";

export const registryQuery = (mint: string) =>
  queryOptions({ queryKey: ["registry", mint], queryFn: () => registry({ data: mint }) });

export const exploreQuery = (options: ListOptions) =>
  queryOptions({
    queryKey: ["launches", options],
    queryFn: () => explore({ data: options }),
    staleTime: 10_000,
    refetchInterval: options.compact && !options.q ? 60_000 : false,
  });
