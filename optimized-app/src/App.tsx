import { lazy, Profiler, Suspense, useCallback, useMemo, useState } from "react";
import {
  calculateSummary,
  createGalleryImages,
  filterAndSortRows,
  generatePortfolioRows
} from "../../benchmark/src/data";
import type {
  AccountTier,
  FilterState,
  Region,
  SortDirection,
  SortKey
} from "../../benchmark/src/data";
import type { BenchmarkScenarioId } from "../../benchmark/src/profiling";
import { resolveRowCount, scrollBenchmarkTable } from "../../benchmark/src/dashboard";
import { useDashboardMetrics } from "../../benchmark/src/useDashboardMetrics";
import { DashboardHeading, SectionActions } from "../../benchmark/src/components/DashboardHeading";
import { useDebouncedValue } from "../../benchmark/src/useDebouncedValue";
import { usePersistentTheme } from "../../benchmark/src/usePersistentTheme";
import { BenchmarkPanel } from "../../benchmark/src/components/BenchmarkPanel";
import { ControlPanel } from "../../benchmark/src/components/ControlPanel";
import { ImageGallery } from "../../benchmark/src/components/ImageGallery";
import { KpiStrip } from "../../benchmark/src/components/KpiStrip";
import { VirtualizedDataTable } from "./components/VirtualizedDataTable";

const HeavyRevenueChart = lazy(() => import("./components/HeavyRevenueChart"));
const ROW_COUNT = resolveRowCount(window.location.search, import.meta.env.MODE);

export default function App() {
  const [rows, setRows] = useState(() => generatePortfolioRows(ROW_COUNT));
  const [queryInput, setQueryInput] = useState("");
  const [region, setRegion] = useState<Region | "all">("all");
  const [tier, setTier] = useState<AccountTier | "all">("all");
  const [sortKey, setSortKey] = useState<SortKey>("riskScore");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [showChart, setShowChart] = useState(false);
  const [showGallery, setShowGallery] = useState(true);
  const [visibleRowCount, setVisibleRowCount] = useState(0);
  const { samples, interactions, onProfilerRender, recordInteraction, resetMetrics } = useDashboardMetrics();
  const { theme, toggleTheme } = usePersistentTheme();
  const debouncedQuery = useDebouncedValue(queryInput, 160);

  const appliedFilters = useMemo<FilterState>(
    () => ({
      query: debouncedQuery,
      region,
      tier,
      sortKey,
      sortDirection
    }),
    [debouncedQuery, region, sortDirection, sortKey, tier]
  );

  const controlFilters = useMemo<FilterState>(
    () => ({
      ...appliedFilters,
      query: queryInput
    }),
    [appliedFilters, queryInput]
  );

  const filteredRows = useMemo(() => filterAndSortRows(rows, appliedFilters), [appliedFilters, rows]);
  const summary = useMemo(() => calculateSummary(filteredRows), [filteredRows]);
  const galleryImages = useMemo(() => createGalleryImages(12), []);

  const runScenario = useCallback(
    (scenario: BenchmarkScenarioId) => {
      if (scenario === "initial-render") {
        recordInteraction(scenario, "Optimized initial render reset", () => setRows(generatePortfolioRows(ROW_COUNT)));
        return;
      }

      if (scenario === "search-filter") {
        recordInteraction(scenario, "Optimized enterprise search", () =>
          setQueryInput((current) => (current === "enterprise" ? "Enterprise" : "enterprise"))
        );
        return;
      }

      if (scenario === "table-scroll") {
        recordInteraction(scenario, "Optimized virtual table scroll", () =>
          scrollBenchmarkTable("optimized")
        );
        return;
      }

      if (scenario === "chart-toggle") {
        recordInteraction(scenario, "Optimized lazy chart toggle", () => setShowChart((current) => !current));
        return;
      }

      recordInteraction(scenario, "Optimized gallery toggle", () => setShowGallery((current) => !current));
    },
    [recordInteraction]
  );

  const handleQueryChange = useCallback(
    (value: string) => recordInteraction("search-filter", "Optimized search input", () => setQueryInput(value)),
    [recordInteraction]
  );

  const handleRegionChange = useCallback(
    (value: Region | "all") => recordInteraction("search-filter", "Optimized region filter", () => setRegion(value)),
    [recordInteraction]
  );

  const handleTierChange = useCallback(
    (value: AccountTier | "all") => recordInteraction("search-filter", "Optimized tier filter", () => setTier(value)),
    [recordInteraction]
  );

  const handleSortKeyChange = useCallback(
    (value: SortKey) => recordInteraction("search-filter", "Optimized sort change", () => setSortKey(value)),
    [recordInteraction]
  );

  const handleSortDirectionChange = useCallback(
    (value: SortDirection) =>
      recordInteraction("search-filter", "Optimized sort direction", () => setSortDirection(value)),
    [recordInteraction]
  );

  return (
    <div className="app-shell">
      <DashboardHeading variant="optimized" />

      <ControlPanel
        filters={controlFilters}
        appliedQuery={debouncedQuery}
        theme={theme}
        onQueryChange={handleQueryChange}
        onRegionChange={handleRegionChange}
        onTierChange={handleTierChange}
        onSortKeyChange={handleSortKeyChange}
        onSortDirectionChange={handleSortDirectionChange}
        onThemeToggle={toggleTheme}
      />

      <div className="workspace">
        <Profiler id="OptimizedApp" onRender={onProfilerRender}>
          <main className="main-column">
            <KpiStrip summary={summary} />
            <SectionActions
              benchmarkId="optimized-benchmark-panel"
              showChart={showChart}
              showGallery={showGallery}
              onChartToggle={() => runScenario("chart-toggle")}
              onGalleryToggle={() => runScenario("gallery-toggle")}
            />
            {showChart ? (
              <Suspense fallback={<div className="panel loading-panel" role="status">Loading chart module</div>}>
                <HeavyRevenueChart rows={filteredRows} />
              </Suspense>
            ) : null}
            {showGallery ? (
              <ImageGallery
                images={galleryImages}
                titleId="optimized-gallery-title"
                eyebrow="Lazy assets"
                loading="lazy"
                decoding="async"
              />
            ) : null}
            <VirtualizedDataTable
              rows={filteredRows}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onVisibleRowsChange={setVisibleRowCount}
            />
          </main>
        </Profiler>

        <BenchmarkPanel
          variant="optimized"
          samples={samples}
          interactions={interactions}
          rowCount={filteredRows.length}
          renderedRows={visibleRowCount}
          onRunScenario={runScenario}
          onReset={resetMetrics}
        />
      </div>
    </div>
  );
}
