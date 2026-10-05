import Link from "next/link";
export default function NotFound() {
  return (
    <main className="workspace">
      <section className="panel">
        <h1>Page not found</h1>
        <p>This page is unavailable or you don’t have access.</p>
        <Link href="/">Return to your workspace →</Link>
      </section>
    </main>
  );
}
