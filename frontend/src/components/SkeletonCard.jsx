export default function SkeletonCard({ count = 3 }) {
  return (
    <div className="stack-list">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card skeleton-card">
          <div className="skeleton-line short" />
          <div className="skeleton-line long" />
          <div className="skeleton-line med" />
        </div>
      ))}
    </div>
  );
}
