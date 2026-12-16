import { queryOptions } from "@tanstack/react-query";
import { explore, registry } from "./registry.functions";

export const registryQuery = (mint: string) =>
  queryOptions({ queryKey: ["registry", mint], queryFn: () => registry({ data: mint }) });

export const exploreQuery = queryOptions({
  queryKey: ["launches"],
  queryFn: () => explore(),
});
