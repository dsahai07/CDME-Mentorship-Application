import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppHeader } from "@/components/AppHeader";
import { UserEditor } from "@/components/UserEditor";
export default async function Admin() {
  const user = await requireUser("ADMIN");
  const users = await db.user.findMany({ orderBy: { name: "asc" } });
  return (
    <>
      <AppHeader user={user} />
      <main className="workspace">
        <div className="page-intro">
          <div>
            <span className="eyebrow">PROGRAM ADMINISTRATION</span>
            <h1 className="mt-2">People & assignments</h1>
            <p className="muted">
              Manage access and connect each student with their manager.
            </p>
          </div>
          <span className="muted">{users.length} people</span>
        </div>
        <UserEditor users={users} />
      </main>
    </>
  );
}
