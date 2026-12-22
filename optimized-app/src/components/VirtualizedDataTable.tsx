import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { PortfolioRow, SortDirection, SortKey } from "../../../benchmark/src/data";
import { formatCurrency, formatPercent } from "../../../benchmark/src/data";
import {
  ACCOUNT_COLUMNS, AccountDetails, AccountTableHeading, HealthBadge, accountColumnSort
} from "../../../benchmark/src/components/AccountTable";
import { calculateVirtualWindow } from "../../../benchmark/src/virtualization";

interface VirtualizedDataTableProps {
  rows: readonly PortfolioRow[];
  onVisibleRowsChange: (count: number) => void;
  sortKey?: SortKey;
  sortDirection?: SortDirection;
}

interface VirtualRowProps {
  row: PortfolioRow;
  selected: boolean;
  rowIndex: number;
  onToggle: (id: string) => void;
}

const ROW_HEIGHT_REM = 3.625;
const OVERSCAN = 8;

const VirtualRow = memo(function VirtualRow({ row, selected, rowIndex, onToggle }: VirtualRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = rowRef.current;

    return () => {
      // Transfer focus before React detaches a row after scrolling or filtering.
      if (element?.contains(document.activeElement)) {
        element.closest<HTMLElement>(".virtual-scroll")?.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <div
      ref={rowRef}
      className="virtual-row"
      role="row"
      aria-rowindex={rowIndex}
      data-selected={selected}
      data-testid="optimized-row"
      onClick={() => onToggle(row.id)}
    >
      <div className="virtual-cell" role="rowheader">
        <AccountDetails row={row} selected={selected} onToggle={onToggle} loading="lazy" decoding="async" />
      </div>
      <div className="virtual-cell" role="cell">{row.owner}</div>
      <div className="virtual-cell" role="cell">{row.region}</div>
      <div className="virtual-cell" role="cell">{row.tier}</div>
      <div className="virtual-cell" role="cell"><HealthBadge health={row.health} /></div>
      <div className="virtual-cell" role="cell">{formatCurrency(row.annualContractValue)}</div>
      <div className="virtual-cell" role="cell">{formatPercent(row.conversionRate)}</div>
      <div className="virtual-cell" role="cell">{row.latencyMs} ms</div>
      <div className="virtual-cell" role="cell">{row.riskScore}</div>
    </div>
  );
});

function accountButton(region: HTMLElement, index: number) {
  return region.querySelector<HTMLButtonElement>(`[aria-rowindex="${index + 2}"] .row-select`);
}

export function VirtualizedDataTable({ rows, onVisibleRowsChange, sortKey, sortDirection }: VirtualizedDataTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<number | null>(null);
  const [dimensions, setDimensions] = useState({ rowHeight: 58, viewportHeight: 580 });
  const { rowHeight, viewportHeight } = dimensions;
  const [scrollTop, setScrollTop] = useState(0);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set());

  useLayoutEffect(() => {
    const region = scrollRef.current;
    const header = headerRef.current;
    if (!region || !header || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      const rowHeight = ROW_HEIGHT_REM * Number.parseFloat(getComputedStyle(region).fontSize);
      const viewportHeight = region.clientHeight - header.offsetHeight;
      if (viewportHeight > 0) {
        setDimensions((current) =>
          current.rowHeight === rowHeight && current.viewportHeight === viewportHeight
            ? current
            : { rowHeight, viewportHeight }
        );
      }
    });
    observer.observe(region);
    observer.observe(header);

    return () => observer.disconnect();
  }, []);

  const virtualWindow = useMemo(
    () => calculateVirtualWindow({ itemCount: rows.length, rowHeight, viewportHeight, scrollTop, overscan: OVERSCAN }),
    [rows.length, rowHeight, viewportHeight, scrollTop]
  );

  const visibleRows = useMemo(
    () => rows.slice(virtualWindow.startIndex, virtualWindow.endIndex),
    [rows, virtualWindow.endIndex, virtualWindow.startIndex]
  );

  useLayoutEffect(() => {
    const region = scrollRef.current;
    if (region && pendingFocus.current !== null) {
      accountButton(region, pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  }, [virtualWindow.startIndex, virtualWindow.endIndex]);

  useEffect(() => {
    onVisibleRowsChange(virtualWindow.visibleCount);
  }, [onVisibleRowsChange, virtualWindow.visibleCount]);

  const toggleRow = useCallback((id: string) => {
    setSelectedRowIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || rows.length === 0) return;

    const region = event.currentTarget;
    const target = event.target as HTMLElement;
    const row = target.closest("[aria-rowindex]");
    const index = row ? Number(row.getAttribute("aria-rowindex")) - 2 : null;
    const last = rows.length - 1;
    const maxTop = Math.max(0, rows.length * rowHeight - viewportHeight);
    const top = region.scrollTop;
    const pageRows = Math.max(1, Math.floor(viewportHeight / rowHeight));
    let nextIndex: number | null = null;
    let nextTop = top;

    switch (event.key) {
      case "Home":
        nextTop = 0;
        if (index !== null) nextIndex = 0;
        break;
      case "End":
        nextTop = maxTop;
        if (index !== null) nextIndex = last;
        break;
      case "PageDown":
        nextTop += viewportHeight;
        if (index !== null) nextIndex = Math.min(last, index + pageRows);
        break;
      case "PageUp":
        nextTop -= viewportHeight;
        if (index !== null) nextIndex = Math.max(0, index - pageRows);
        break;
      case "Tab":
        if (index === null && target === region && !event.shiftKey) {
          nextIndex = Math.min(last, Math.ceil(top / rowHeight));
        } else if (index !== null) {
          const adjacent = index + (event.shiftKey ? -1 : 1);
          if (adjacent < 0 || adjacent > last || accountButton(region, adjacent)) return;
          nextIndex = adjacent;
        } else {
          return;
        }
        break;
      default:
        return;
    }

    event.preventDefault();

    if (nextIndex !== null) {
      const rowTop = nextIndex * rowHeight;
      // Keep native tab order within each rendered window and reveal the next
      // account when that order crosses a window boundary.
      nextTop = Math.min(rowTop, Math.max(nextTop, rowTop + rowHeight - viewportHeight));
      region.scrollLeft = 0;
    }

    region.scrollTop = Math.min(maxTop, Math.max(0, nextTop));
    setScrollTop(region.scrollTop);

    if (nextIndex !== null) {
      const button = accountButton(region, nextIndex);
      if (button) {
        button.focus();
      } else {
        pendingFocus.current = nextIndex;
      }
    }
  }

  return (
    <section className="panel table-panel" aria-labelledby="portfolio-title">
      <AccountTableHeading variant="optimized" count={rows.length} />
      <div
        ref={scrollRef}
        className="table-scroll virtual-scroll"
        data-table-scroll="optimized"
        tabIndex={0}
        role="region"
        aria-label="Scrollable virtual account table"
        aria-describedby="virtual-table-keys"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        onKeyDown={handleKeyDown}
      >
        <span id="virtual-table-keys" className="visually-hidden">
          Use Page Up, Page Down, Home or End to move through accounts. Tab moves between selection buttons.
        </span>
        <div className="virtual-table" role="table" aria-labelledby="portfolio-title" aria-rowcount={rows.length + 1}>
          <div className="virtual-header" role="rowgroup" ref={headerRef}>
            <div className="virtual-row virtual-heading-row" role="row" aria-rowindex={1}>
              {ACCOUNT_COLUMNS.map((column) => (
                <div
                  className="virtual-cell"
                  key={column.label}
                  role="columnheader"
                  aria-sort={accountColumnSort(column.sortKey, sortKey, sortDirection)}
                >
                  {column.label}
                </div>
              ))}
            </div>
          </div>
          <div role="rowgroup" className="virtual-spacer" style={{ height: virtualWindow.totalHeight }}>
            <div className="virtual-window" style={{ transform: `translateY(${virtualWindow.offsetTop}px)` }}>
              {visibleRows.map((row, index) => (
                <VirtualRow
                  key={row.id}
                  row={row}
                  rowIndex={virtualWindow.startIndex + index + 2}
                  selected={selectedRowIds.has(row.id)}
                  onToggle={toggleRow}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
