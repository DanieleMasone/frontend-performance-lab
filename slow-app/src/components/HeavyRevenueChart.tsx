import type { PortfolioRow } from "../../../benchmark/src/data";
import { buildRevenueChartSeries } from "../../../benchmark/src/data";
import { RevenueChart } from "../../../benchmark/src/components/RevenueChart";

export default function HeavyRevenueChart({ rows }: { rows: readonly PortfolioRow[] }) {
  return <RevenueChart series={buildRevenueChartSeries(rows)} variant="slow" />;
}
