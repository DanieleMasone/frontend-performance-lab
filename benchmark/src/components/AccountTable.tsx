import type { PortfolioRow, SortDirection, SortKey } from "../data";

export const ACCOUNT_COLUMNS: readonly { label: string; sortKey?: SortKey }[] = [
  { label: "Account" },
  { label: "Owner" },
  { label: "Region" },
  { label: "Tier" },
  { label: "Health" },
  { label: "ARR", sortKey: "annualContractValue" },
  { label: "Conversion", sortKey: "conversionRate" },
  { label: "Latency", sortKey: "latencyMs" },
  { label: "Risk", sortKey: "riskScore" }
];

export function accountColumnSort(columnKey?: SortKey, sortKey?: SortKey, direction?: SortDirection) {
  if (columnKey && columnKey === sortKey && direction) {
    return direction === "asc" ? "ascending" : "descending";
  }
}

export function HealthBadge({ health }: { health: PortfolioRow["health"] }) {
  return <span className={`health-badge health-${health.toLowerCase()}`}>{health}</span>;
}

interface AccountDetailsProps {
  row: PortfolioRow;
  selected: boolean;
  onToggle: (id: string) => void;
  loading: "eager" | "lazy";
  decoding: "sync" | "async";
}

export function AccountDetails({ row, selected, onToggle, loading, decoding }: AccountDetailsProps) {
  return (
    <span className="account-cell">
      <img src={row.logoUrl} alt="" loading={loading} decoding={decoding} />
      <span>
        <button
          type="button"
          className="row-select"
          aria-label={`Select ${row.accountName}`}
          aria-pressed={selected}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(row.id);
          }}
        >
          {row.accountName}
        </button>
        <small>{row.id}</small>
      </span>
    </span>
  );
}

export function AccountTableHeading({ variant, count }: { variant: "slow" | "optimized"; count: number }) {
  return (
    <div className="panel-header">
      <div>
        <p className="eyebrow">{variant === "slow" ? "Full DOM table" : "Virtualized table"}</p>
        <h2 id="portfolio-title">Account portfolio</h2>
      </div>
      <span className="table-count" role="status">
        {count === 0 ? "No matching accounts" : `${count.toLocaleString()} ${count === 1 ? "row" : "rows"}`}
      </span>
    </div>
  );
}
