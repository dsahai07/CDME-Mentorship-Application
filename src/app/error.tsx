"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="workspace">
      <section className="panel">
        <h1>We couldn’t load this page</h1>
        <p>Please try again. Your saved work is still stored.</p>
        <button className="button" onClick={reset}>
          Try again
        </button>
      </section>
    </main>
  );
}
