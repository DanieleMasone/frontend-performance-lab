import { useMemo } from "react";
import type { PortfolioRow } from "../../../benchmark/src/data";
import { buildRevenueChartSeries } from "../../../benchmark/src/data";
import { RevenueChart } from "../../../benchmark/src/components/RevenueChart";

export default function HeavyRevenueChart({ rows }: { rows: readonly PortfolioRow[] }) {
  const series = useMemo(() => buildRevenueChartSeries(rows), [rows]);
  return <RevenueChart series={series} variant="optimized" />;
}
