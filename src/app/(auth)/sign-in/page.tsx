import {
  ArrowRight,
  PanelsTopLeft,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import {
  devAuthEnabled,
  entraConfigured,
  signIn,
  getCurrentUser,
} from "@/lib/auth";
import { devUsers } from "@/modules/users";
import { redirect } from "next/navigation";
import Link from "next/link";
export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  let user = null;
  let profiles: Awaited<ReturnType<typeof devUsers>> = [];
  let databaseUnavailable = false;
  try {
    user = await getCurrentUser();
    if (devAuthEnabled()) profiles = await devUsers();
  } catch {
    databaseUnavailable = true;
  }
  if (user && !databaseUnavailable) redirect("/dashboard");
  const { error } = await searchParams;
  return (
    <main className="login-shell">
      <section className="login-story">
        <div className="brand">
          <span className="brand-symbol">O</span>
          <span>
            <strong>CDME</strong>
            <small>MENTORSHIP</small>
          </span>
        </div>
        <div>
          <p className="eyebrow">BUILD YOUR NEXT CHAPTER</p>
          <h1>
            Small reflections.
            <br />
            Meaningful growth.
          </h1>
          <p>
            Your work matters. Take a moment to see how far you’ve come, ask for
            what you need, and shape what’s next.
          </p>
          <div className="login-features">
            <span>
              <PanelsTopLeft /> Reflect on your month
            </span>
            <span>
              <MessageSquare /> Connect with your mentor
            </span>
            <span>
              <TrendingUp /> See your progress over time
            </span>
          </div>
        </div>
        <small>THE OHIO STATE UNIVERSITY · CDME</small>
      </section>
      <section className="login-form">
        <div>
          <p className="eyebrow">WELCOME TO YOUR WORKSPACE</p>
          <h2>Make room for growth.</h2>
          <p className="muted">Sign in to your CDME mentorship account.</p>
          <div className="dev-login">
            <p className="small muted">
              Presenting PRISM? Open the meeting demo with quad charts, SMART
              goals, and performance evaluations. No database or sign-in
              required.
            </p>
            <Link className="button secondary full" href="/">
              Open PRISM meeting demo <ArrowRight size={16} />
            </Link>
          </div>
          {databaseUnavailable && (
            <p role="alert" className="notice error">
              The account database is unavailable. For the meeting, use the
              PRISM demo above. To use the connected workspace locally, run npm
              run db:local in another terminal, then refresh this page.
            </p>
          )}
          {error && (
            <p role="alert" className="notice error">
              Sign-in was not completed. Use your approved OSU account, or
              contact your CDME administrator.
            </p>
          )}
          <form
            action={async () => {
              "use server";
              if (entraConfigured())
                await signIn("microsoft-entra-id", {
                  redirectTo: "/dashboard",
                });
            }}
          >
            <button className="button full" disabled={!entraConfigured()}>
              <span className="microsoft-mark">
                <i />
                <i />
                <i />
                <i />
              </span>
              Sign in with OSU
              <ArrowRight size={18} />
            </button>
          </form>
          {!entraConfigured() && (
            <p className="small muted">
              OSU sign-in will be available once the university app registration
              is connected.
            </p>
          )}
          {profiles.length > 0 && (
            <div className="dev-login">
              <span className="eyebrow">LOCAL DEVELOPMENT</span>
              <form
                action={async (data) => {
                  "use server";
                  if (!devAuthEnabled()) return;
                  await signIn("dev", {
                    userId: String(data.get("userId")),
                    redirectTo: "/dashboard",
                  });
                }}
              >
                <label htmlFor="userId">Preview a workspace</label>
                <select name="userId" id="userId">
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.role.toLowerCase()}
                    </option>
                  ))}
                </select>
                <button className="button secondary full">
                  Continue with demo profile
                  <ArrowRight size={16} />
                </button>
              </form>
            </div>
          )}
          <p className="login-note">
            A space for honest reflection and supportive conversations.
          </p>
        </div>
      </section>
    </main>
  );
}
