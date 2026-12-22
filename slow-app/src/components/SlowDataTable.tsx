import type { PortfolioRow, SortDirection, SortKey } from "../../../benchmark/src/data";
import { formatCurrency, formatPercent } from "../../../benchmark/src/data";
import {
  ACCOUNT_COLUMNS, AccountDetails, AccountTableHeading, HealthBadge, accountColumnSort
} from "../../../benchmark/src/components/AccountTable";

interface SlowDataTableProps {
  rows: readonly PortfolioRow[];
  selectedRowIds: readonly string[];
  onRowToggle: (id: string) => void;
  sortKey?: SortKey;
  sortDirection?: SortDirection;
}

export function SlowDataTable({ rows, selectedRowIds, onRowToggle, sortKey, sortDirection }: SlowDataTableProps) {
  return (
    <section className="panel table-panel" aria-labelledby="portfolio-title">
      <AccountTableHeading variant="slow" count={rows.length} />
      <div className="table-scroll" data-table-scroll="slow" tabIndex={0} role="region" aria-label="Scrollable full account table">
        <table aria-labelledby="portfolio-title">
          <thead>
            <tr>
              {ACCOUNT_COLUMNS.map((column) => (
                <th scope="col" key={column.label} aria-sort={accountColumnSort(column.sortKey, sortKey, sortDirection)}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const selected = selectedRowIds.includes(row.id);

              return (
                <tr
                  key={row.id}
                  data-testid="slow-row"
                  data-selected={selected}
                  onClick={() => onRowToggle(row.id)}
                >
                  <th scope="row">
                    <AccountDetails row={row} selected={selected} onToggle={onRowToggle} loading="eager" decoding="sync" />
                  </th>
                  <td>{row.owner}</td>
                  <td>{row.region}</td>
                  <td>{row.tier}</td>
                  <td><HealthBadge health={row.health} /></td>
                  <td>{formatCurrency(row.annualContractValue)}</td>
                  <td>{formatPercent(row.conversionRate)}</td>
                  <td>{row.latencyMs} ms</td>
                  <td>{row.riskScore}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
