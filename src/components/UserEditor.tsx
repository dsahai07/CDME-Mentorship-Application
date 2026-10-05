"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@prisma/client";
export function UserEditor({ users }: { users: User[] }) {
  const router = useRouter();
  const empty = {
    id: "",
    name: "",
    email: "",
    role: "STUDENT",
    jobTitle: "",
    photoUrl: "",
    managerId: "",
  };
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  function set(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          id: form.id || undefined,
          managerId: form.managerId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage(`${data.name} saved.`);
      setForm(empty);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="panel">
        <div className="page-intro">
          <h2>{form.id ? "Edit user" : "Add a user"}</h2>
          {form.id && (
            <button className="button secondary" onClick={() => setForm(empty)}>
              Cancel editing
            </button>
          )}
        </div>
        <form onSubmit={save}>
          <fieldset disabled={busy || !ready} className="admin-grid">
            {[
              ["name", "Full name"],
              ["email", "Email"],
              ["jobTitle", "Job title"],
              ["photoUrl", "Profile photo URL (optional)"],
            ].map(([key, label]) => (
              <div key={key}>
                <label htmlFor={key}>{label}</label>
                <input
                  id={key}
                  type={
                    key === "email"
                      ? "email"
                      : key === "photoUrl"
                        ? "url"
                        : "text"
                  }
                  value={form[key as keyof typeof form]}
                  required={key === "name" || key === "email"}
                  onChange={(e) => set(key, e.target.value)}
                />
              </div>
            ))}
            <div>
              <label htmlFor="role">Role</label>
              <select
                id="role"
                value={form.role}
                onChange={(e) => set("role", e.target.value)}
              >
                <option value="STUDENT">Student</option>
                <option value="MANAGER">Manager</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </div>
            <div>
              <label htmlFor="managerId">Assigned manager</label>
              <select
                id="managerId"
                value={form.managerId}
                disabled={form.role !== "STUDENT"}
                onChange={(e) => set("managerId", e.target.value)}
              >
                <option value="">Unassigned</option>
                {users
                  .filter((u) => u.role === "MANAGER")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </select>
            </div>
          </fieldset>
          <button className="button mt-5" disabled={busy || !ready}>
            {busy ? "Saving…" : "Save user"}
          </button>
        </form>
        {error && (
          <p className="error mt-4" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="mt-4">
            {message}
          </p>
        )}
      </section>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Manager</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.name}</strong>
                  <div className="small muted">{u.email}</div>
                </td>
                <td>{u.role.toLowerCase()}</td>
                <td>{users.find((m) => m.id === u.managerId)?.name || "—"}</td>
                <td>
                  <button
                    className="underline text-[#6b0f1a]"
                    onClick={() => {
                      setForm({
                        id: u.id,
                        name: u.name,
                        email: u.email,
                        role: u.role,
                        jobTitle: u.jobTitle,
                        photoUrl: u.photoUrl || "",
                        managerId: u.managerId || "",
                      });
                      setMessage("");
                      setError("");
                      document.getElementById("name")?.focus();
                    }}
                  >
                    Edit<span className="sr-only"> {u.name}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
