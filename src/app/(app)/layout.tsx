import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { requireUser, signOut } from "@/lib/auth";
import { unreadCount } from "@/modules/notifications";
import { Sidebar } from "@/components/layout/sidebar";
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const unread = await unreadCount(user);
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Sidebar role={user.role} />
      <div className="app-body">
        <header className="topbar">
          <span className="topbar-title">
            Center for Design and Manufacturing Excellence
          </span>
          <div className="topbar-right">
            <Link
              href="/notifications"
              className="notification-link"
              aria-label={`Notifications, ${unread} unread`}
            >
              <Bell size={20} />
              {unread > 0 && <span>{unread > 99 ? "99+" : unread}</span>}
            </Link>
            <div className="topbar-divider" />
            <Link href="/settings" className="profile-link">
              <span className="avatar">
                {user.name
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <span>
                <strong>{user.name}</strong>
                <small>
                  {user.role === "STUDENT"
                    ? "Student"
                    : user.role === "MANAGER"
                      ? "Mentor"
                      : user.role === "MANAGEMENT_ADMIN"
                        ? "Management Admin"
                        : user.role === "RESEARCHER"
                          ? "Researcher"
                          : "Administrator"}
                </small>
              </span>
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/sign-in" });
              }}
            >
              <button className="icon-button" aria-label="Sign out">
                <LogOut size={18} />
              </button>
            </form>
          </div>
        </header>
        <main id="main" className="workspace">
          {children}
        </main>
        <footer className="workspace-footer">
          <span>CDME Mentorship</span>
          <span>Reflect. Connect. Grow.</span>
        </footer>
      </div>
    </div>
  );
}
