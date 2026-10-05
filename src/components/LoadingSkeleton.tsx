export function LoadingSkeleton() {
  return (
    <main className="workspace" aria-busy="true" aria-label="Loading workspace">
      <span className="sr-only" role="status">
        Loading workspace…
      </span>
      <div className="skeleton skeleton-title" />
      <div className="quad-grid" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <div className="panel skeleton-card" key={n}>
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-body" />
          </div>
        ))}
      </div>
    </main>
  );
}
