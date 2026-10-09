export default function Loading() {
  return (
    <div aria-label="Loading workspace" role="status">
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-line" />
      <div className="quad-grid">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="skeleton skeleton-card" />
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
