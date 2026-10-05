import Link from "next/link";
import type { User } from "@prisma/client";
import { homeFor } from "@/lib/auth";
export function AppHeader({
  user,
  children,
}: {
  user: User;
  children?: React.ReactNode;
}) {
  const parts = user.name.trim().split(/\s+/);
  const last = parts.pop();
  return (
    <header className="app-header">
      <div className="profile">
        {user.photoUrl ? (
          <img
            className="avatar"
            src={user.photoUrl}
            alt=""
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="avatar" aria-hidden>
            {user.name
              .split(" ")
              .map((p) => p[0])
              .slice(0, 2)
              .join("")}
          </span>
        )}
        <div>
          <strong>
            {last}
            {parts.length ? `, ${parts.join(" ")}` : ""}
          </strong>
          <div className="small">{user.jobTitle}</div>
        </div>
      </div>
      <h1>CDME Quad Chart</h1>
      <nav className="header-actions" aria-label="Workspace">
        <Link
          className="button subtle"
          href={
            user.role === "STUDENT" ? "/student/history" : homeFor(user.role)
          }
        >
          {user.role === "STUDENT" ? "History" : "Dashboard"}
        </Link>
        {children}
        <form action="/api/auth" method="post">
          <input type="hidden" name="logout" value="1" />
          <button className="small underline" type="submit">
            Sign out
          </button>
        </form>
      </nav>
    </header>
  );
}
