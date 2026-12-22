import { DATASET_SIZE } from "./data";

export function resolveRowCount(search: string, mode: string): number {
  if (mode === "test") return 160;

  const requestedRows = Number(new URLSearchParams(search).get("rows"));
  return Number.isInteger(requestedRows) && requestedRows >= 100 && requestedRows <= DATASET_SIZE
    ? requestedRows
    : DATASET_SIZE;
}

export function scrollBenchmarkTable(variant: "slow" | "optimized") {
  const table = document.querySelector<HTMLElement>(`[data-table-scroll="${variant}"]`);
  table?.scrollTo?.({ top: table.scrollTop > 0 ? 0 : 9_000, behavior: "auto" });
}
