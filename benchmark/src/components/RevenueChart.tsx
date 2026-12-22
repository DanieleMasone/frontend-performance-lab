import { formatCurrency } from "../data";
import type { RevenueChartBucket } from "../data";

interface RevenueChartProps {
  series: readonly RevenueChartBucket[];
  variant: "slow" | "optimized";
}

export function RevenueChart({ series, variant }: RevenueChartProps) {
  return (
    <section className="panel chart-panel" data-testid={`${variant}-heavy-chart`} aria-labelledby="chart-title">
      <div className="panel-header">
        <div>
          <p className="eyebrow">{variant === "slow" ? "Upfront module" : "Lazy module"}</p>
          <h2 id="chart-title">Revenue concentration</h2>
        </div>
      </div>
      <ul className="bar-chart" aria-label="Revenue by account health" role="list">
        {series.map((bucket) => (
          <li className="bar-row" key={bucket.label}>
            <span>{bucket.label}</span>
            <div className="bar-track" aria-hidden="true">
              <div className="bar-fill" style={{ width: `${bucket.percent}%`, background: bucket.color }} />
            </div>
            <strong>{formatCurrency(bucket.value)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
