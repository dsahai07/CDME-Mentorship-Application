import assert from "node:assert/strict";
const base = process.env.TEST_BASE_URL || "http://localhost:3000";
async function login(id) {
  const r = await fetch(`${base}/api/auth`, {
    method: "POST",
    redirect: "manual",
    headers: { Origin: base },
    body: new URLSearchParams({ userId: id }),
  });
  assert.equal(r.status, 303);
  return r.headers.get("set-cookie").split(";")[0];
}
const student = await login("student-1");
for (const path of ["/student", "/student/history"]) {
  const r = await fetch(base + path, { headers: { Cookie: student } });
  assert.equal(r.status, 200, path);
}
const manager = await login("manager-1");
for (const path of [
  "/manager",
  "/manager/students/student-1",
  "/manager/students/student-1?view=timeline",
]) {
  const r = await fetch(base + path, { headers: { Cookie: manager } });
  assert.equal(r.status, 200, path);
}
const denied = await fetch(`${base}/manager/students/student-4`, { headers: { Cookie: manager } });
// Next's loading boundary streams a 200 shell before notFound resolves.
// Verify denial and absence of protected data, not just the transport status.
assert.ok([200, 404].includes(denied.status));
const deniedBody = await denied.text();
assert.match(deniedBody, /Page not found/);
assert.ok(!deniedBody.includes('Casey Nguyen'));
assert.equal(
  (
    await fetch(`${base}/api/submissions`, {
      method: "POST",
      headers: { Origin: base, "Content-Type": "application/json" },
      body: "{}",
    })
  ).status,
  401,
);
console.log(
  "Live smoke passed: login, student form/history, manager dashboard/history/timeline, assignment denial, unauthenticated API denial.",
);
