"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PanelsTopLeft,
  History,
  Users,
  Settings,
  Building2,
  Link2,
  CalendarDays,
  ListChecks,
  ArrowUpRight,
  Menu,
  X,
  GraduationCap,
} from "lucide-react";
import { useState } from "react";
import type { Role } from "@prisma/client";
export function Sidebar({ role }: { role: Role }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ...(["MANAGER", "ADMIN"].includes(role)
      ? [{ href: "/team", label: "My team", icon: Users }]
      : []),
    ...(["STUDENT", "MANAGER", "ADMIN"].includes(role)
      ? [
          { href: "/reflections", label: "This month", icon: PanelsTopLeft },
          {
            href: "/development/goals",
            label: "Goal setting",
            icon: ListChecks,
          },
          {
            href: "/development/evaluations",
            label: "Performance evaluations",
            icon: GraduationCap,
          },
        ]
      : []),
    { href: "/historical-data", label: "Historical Data", icon: History },
    { href: "/settings", label: "Settings", icon: Settings },
  ];
  const admin = [
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/divisions", label: "Divisions", icon: Building2 },
    { href: "/admin/assignments", label: "Assignments", icon: Link2 },
    { href: "/admin/periods", label: "Review periods", icon: CalendarDays },
    { href: "/admin/prompts", label: "Prompts", icon: ListChecks },
  ];
  const render = (items: typeof links) =>
    items.map((item) => {
      const active =
        item.href === "/reflections"
          ? path === item.href || /^\/reflections\/c/.test(path)
          : path.startsWith(item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          className={active ? "nav-link active" : "nav-link"}
          aria-current={active ? "page" : undefined}
          onClick={() => setOpen(false)}
        >
          <item.icon size={18} />
          {item.label}
          {active && <span className="nav-dot" />}
        </Link>
      );
    });
  return (
    <>
      <button
        className="mobile-menu"
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      {open && (
        <button
          className="nav-overlay"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`sidebar ${open ? "is-open" : ""}`}>
        <Link className="brand" href="/dashboard">
          <span className="brand-symbol">O</span>
          <span>
            <strong>CDME</strong>
            <small>MENTORSHIP</small>
          </span>
        </Link>
        <div className="sidebar-rule" />
        <div className="nav-section-label">YOUR WORKSPACE</div>
        <nav aria-label="Main navigation">
          {render(links)}
          {role === "ADMIN" && (
            <>
              <div className="nav-section-label admin-label">
                ADMINISTRATION
              </div>
              {render(admin)}
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          <GraduationCap size={22} />
          <strong>Progress starts with reflection.</strong>
          <p>
            A little time to look back.
            <br />A clearer path forward.
          </p>
          <span>
            THE OHIO STATE UNIVERSITY <ArrowUpRight size={12} />
          </span>
        </div>
      </aside>
    </>
  );
}
