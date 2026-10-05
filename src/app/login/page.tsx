import { db } from "@/lib/db";
import { devAuthEnabled, getUser, homeFor } from "@/lib/auth";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Login() {
  const current = await getUser();
  if (current) redirect(homeFor(current.role));
  const enabled = devAuthEnabled();
  const users = enabled
    ? await db.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }] })
    : [];
  return (
    <main className="login-shell">
      <div className="login-brand">
        <div className="wordmark">
          CDME<span>THE OHIO STATE UNIVERSITY</span>
        </div>
        <p className="eyebrow">BUILD SKILLS. REFLECT. GROW.</p>
        <h1>
          Your work matters.
          <br />
          Make room to reflect.
        </h1>
        <p>
          A monthly conversation about your progress, your questions, and what
          comes next.
        </p>
      </div>
      <section className="login-card">
        <span className="eyebrow">MENTORSHIP / QUAD CHART</span>
        <h2>Welcome back</h2>
        <p>Choose a profile to explore the development workspace.</p>
        {enabled ? (
          <form action="/api/auth" method="post">
            <label htmlFor="userId">Development profile</label>
            <select id="userId" name="userId" defaultValue="student-1">
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} · {user.role.toLowerCase()}
                </option>
              ))}
            </select>
            <button className="button w-full" type="submit">
              Enter workspace <span aria-hidden>→</span>
            </button>
          </form>
        ) : (
          <p role="alert">
            Development login is disabled. Configure an authentication provider
            before deploying.
          </p>
        )}
        <p className="muted small">
          Local development only · OSU SSO integration planned
        </p>
      </section>
    </main>
  );
}
