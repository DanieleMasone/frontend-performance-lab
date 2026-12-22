const traits = {
  slow: ["Full DOM", "Upfront chart", "Eager images"],
  optimized: ["Virtualized table", "Lazy chart", "Lazy images"]
} as const;

export function DashboardHeading({ variant }: { variant: keyof typeof traits }) {
  return (
    <>
      <a className="skip-link" href="#dashboard-controls">Skip to dashboard controls</a>
      <header className="app-header">
        <div>
          <p className="eyebrow">Frontend Performance Lab</p>
          <h1>{variant === "slow" ? "Slow implementation" : "Optimized implementation"}</h1>
        </div>
        <div className="header-meta" role="group" aria-label="Implementation traits">
          {traits[variant].map((trait) => <span key={trait}>{trait}</span>)}
        </div>
      </header>
    </>
  );
}

interface SectionActionsProps {
  benchmarkId: string;
  showChart: boolean;
  showGallery: boolean;
  onChartToggle: () => void;
  onGalleryToggle: () => void;
}

export function SectionActions({ benchmarkId, showChart, showGallery, onChartToggle, onGalleryToggle }: SectionActionsProps) {
  return (
    <div className="section-actions">
      <a className="skip-link" href={`#${benchmarkId}`}>Skip to benchmark</a>
      <button type="button" aria-expanded={showChart} onClick={onChartToggle}>
        {showChart ? "Hide chart" : "Show chart"}
      </button>
      <button type="button" aria-expanded={showGallery} onClick={onGalleryToggle}>
        {showGallery ? "Hide gallery" : "Show gallery"}
      </button>
    </div>
  );
}
