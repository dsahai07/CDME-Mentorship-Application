import Link from "next/link";
export function HistoryPagination({
  base,
  before,
  next,
}: {
  base: string;
  before?: string;
  next?: string;
}) {
  return (
    <nav className="actions" aria-label="History pages">
      {before && (
        <Link className="button secondary" href={base}>
          Latest months
        </Link>
      )}
      {next && (
        <Link className="button secondary" href={`${base}?before=${next}`}>
          Older months →
        </Link>
      )}
    </nav>
  );
}
