import Link from "next/link";
export default function NotFound() {
  return (
    <main className="empty-state">
      <h1>This page isn’t available.</h1>
      <p>The record may not exist, or you may not have access.</p>
      <Link className="button" href="/dashboard">
        Back to dashboard
      </Link>
    </main>
  );
}
