import { Profiler, useState } from "react";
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
import { usePersistentTheme } from "../../benchmark/src/usePersistentTheme";
import { BenchmarkPanel } from "../../benchmark/src/components/BenchmarkPanel";
import { ControlPanel } from "../../benchmark/src/components/ControlPanel";
import HeavyRevenueChart from "./components/HeavyRevenueChart";
import { ImageGallery } from "../../benchmark/src/components/ImageGallery";
import { KpiStrip } from "../../benchmark/src/components/KpiStrip";
import { SlowDataTable } from "./components/SlowDataTable";

const ROW_COUNT = resolveRowCount(window.location.search, import.meta.env.MODE);

export default function App() {
  const [rows, setRows] = useState(() => generatePortfolioRows(ROW_COUNT));
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<Region | "all">("all");
  const [tier, setTier] = useState<AccountTier | "all">("all");
  const [sortKey, setSortKey] = useState<SortKey>("riskScore");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [showChart, setShowChart] = useState(false);
  const [showGallery, setShowGallery] = useState(true);
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const { samples, interactions, onProfilerRender, recordInteraction, resetMetrics } = useDashboardMetrics();
  const { theme, toggleTheme } = usePersistentTheme();

  const filters: FilterState = {
    query,
    region,
    tier,
    sortKey,
    sortDirection
  };

  const filteredRows = filterAndSortRows(rows, filters);
  const summary = calculateSummary(filteredRows);
  const galleryImages = createGalleryImages(12);

  function runScenario(scenario: BenchmarkScenarioId) {
    if (scenario === "initial-render") {
      recordInteraction(scenario, "Slow initial render reset", () => setRows(generatePortfolioRows(ROW_COUNT)));
      return;
    }

    if (scenario === "search-filter") {
      recordInteraction(scenario, "Slow enterprise search", () =>
        setQuery((current) => (current === "enterprise" ? "Enterprise" : "enterprise"))
      );
      return;
    }

    if (scenario === "table-scroll") {
      recordInteraction(scenario, "Slow full table scroll", () => scrollBenchmarkTable("slow"));
      return;
    }

    if (scenario === "chart-toggle") {
      recordInteraction(scenario, "Slow chart toggle", () => setShowChart((current) => !current));
      return;
    }

    recordInteraction(scenario, "Slow gallery toggle", () => setShowGallery((current) => !current));
  }

  return (
    <div className="app-shell">
      <DashboardHeading variant="slow" />

      <ControlPanel
        filters={filters}
        theme={theme}
        onQueryChange={(value) => recordInteraction("search-filter", "Slow search input", () => setQuery(value))}
        onRegionChange={(value) => recordInteraction("search-filter", "Slow region filter", () => setRegion(value))}
        onTierChange={(value) => recordInteraction("search-filter", "Slow tier filter", () => setTier(value))}
        onSortKeyChange={(value) => recordInteraction("search-filter", "Slow sort change", () => setSortKey(value))}
        onSortDirectionChange={(value) =>
          recordInteraction("search-filter", "Slow sort direction", () => setSortDirection(value))
        }
        onThemeToggle={toggleTheme}
      />

      <div className="workspace">
        <Profiler id="SlowApp" onRender={onProfilerRender}>
          <main className="main-column">
            <KpiStrip summary={summary} />
            <SectionActions
              benchmarkId="slow-benchmark-panel"
              showChart={showChart}
              showGallery={showGallery}
              onChartToggle={() => runScenario("chart-toggle")}
              onGalleryToggle={() => runScenario("gallery-toggle")}
            />
            {showChart ? <HeavyRevenueChart rows={filteredRows} /> : null}
            {showGallery ? (
              <ImageGallery
                images={galleryImages}
                titleId="slow-gallery-title"
                eyebrow="Eager assets"
                loading="eager"
                decoding="sync"
              />
            ) : null}
            <SlowDataTable
              rows={filteredRows}
              sortKey={sortKey}
              sortDirection={sortDirection}
              selectedRowIds={selectedRowIds}
              onRowToggle={(id) =>
                setSelectedRowIds((current) =>
                  current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id]
                )
              }
            />
          </main>
        </Profiler>

        <BenchmarkPanel
          variant="slow"
          samples={samples}
          interactions={interactions}
          rowCount={filteredRows.length}
          renderedRows={filteredRows.length}
          onRunScenario={runScenario}
          onReset={resetMetrics}
        />
      </div>
    </div>
  );
}
