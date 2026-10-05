# CDME Mentorship · Quad Chart

A local-first Next.js App Router application for monthly student reflection, manager review, and program administration. Built with TypeScript, Tailwind CSS, Prisma, SQLite, and Zod. Fonts are bundled locally (Lato and Open Sans).

## Quick start

Requires Node.js 22.11+ and npm. From this project directory:

```powershell
npm ci
npm run setup
npm run dev
```

Open http://localhost:3000 and select a seeded profile. `setup` creates `.env` with a random session secret if it does not exist, creates the local database file, generates Prisma Client, applies committed migrations, and seeds demo data. It preserves existing records. Run `npm run db:seed` to restore missing seed records without overwriting existing work.

On Windows, stop the dev server before rerunning `setup` or generating Prisma Client; a running process can lock Prisma’s engine DLL.

Demo profiles: Morgan Hayes (admin); Jordan Ellis and Taylor Chen (managers); Alex Rivera, Sam Patel, Jamie Brooks, Casey Nguyen, and Riley Johnson (students). Jordan manages the first three students; Taylor manages the last two. All names and email addresses are fictional. Seed months are relative to the date you run the seed; examples include drafts, submitted charts, reviewed charts, and students who have not started.

## Configuration

Copy `.env.example` if setting up manually. Never commit `.env` or the SQLite database.

| Variable         | Purpose                                                         |
| ---------------- | --------------------------------------------------------------- |
| `DATABASE_URL`   | `file:./dev.db`, relative to `prisma/schema.prisma`             |
| `AUTH_PROVIDER`  | `dev` enables the development provider only outside production  |
| `SESSION_SECRET` | At least 32 random characters; signs eight-hour session cookies |
| `APP_TIME_ZONE`  | Month boundaries, defaults to `America/New_York`                |

Change **`LEARNED_REQUIRED` in `src/lib/config.ts`** to require the fourth answer. The first three answers always require non-whitespace content when submitting. Each answer is limited to 10,000 characters.

## Structure

```text
prisma/                 Schema, committed migrations, repeatable seed
src/app/
  login/                Development profile picker
  student/              Monthly editor and personal history
  manager/              Dashboard and student history/timeline
  submissions/[id]/     Authorized read-only detail and feedback
  admin/                User and assignment management
  api/                  Auth, submissions, manager actions, users
src/components/         AppHeader, QuadBox, MonthSelect, StatusBadge, forms
src/lib/
  auth/                 AuthProvider interface and signed dev sessions
  policy.ts             Role, ownership, and assignment policies
  submissions.ts        Authorized submission/review services
  users.ts              Admin user-management service
  validation.ts         Shared Zod validation and field metadata
tests/                  Policy, session, validation, database, browser tests
scripts/                Setup and live HTTP smoke checks
```

## Workflow and access

- Students edit their own current or past months, back to January 2000. The dropdown omits locked months. History provides read-only charts and a month picker to reopen any month’s page.
- Drafts save after 700 ms without changes. Requests are serialized to preserve typing order. Unsaved text is also recovered from browser local storage, scoped by user and month; successful saves remove that local copy. Month switching waits for pending edits to save, and leaving with unsaved work triggers the browser’s navigation warning.
- Submission validates answers, requires confirmation, and locks the month. A database unique constraint on `(studentId, month)` prevents duplicates. Conditional updates prevent autosave from overwriting submitted content.
- Managers see only assigned students, including in-progress drafts. Feedback and review actions require a submitted or reviewed chart. Reopening retains comments and the last submission timestamp; resubmitting updates that timestamp. A timeline compares the last three or six available monthly charts.
- Admins manage users and assignments, without access to student reflections. Managers must have the `MANAGER` role. Reassign students before changing a manager’s role. Users with chart/comment history retain their existing role; the last admin cannot be demoted. This minimal release has no deletion UI.
- Pages and API handlers check sessions on the server. Record access checks enforce ownership/assignment; writes validate with Zod and enforce same-origin requests. Role and manager assignments are read from the database each request.

## Auth replacement and deployment

Pages depend only on `getUser`, `requireUser`, and `apiUser` from `src/lib/auth`. Implement the `AuthProvider` interface for Microsoft Entra ID, map its verified identity to a local `User`, select that provider in this module, and replace the login/callback route. Continue to resolve roles and assignments from the database. Page code does not need to change.

**The development profile picker is deliberately unavailable under `NODE_ENV=production`.** `npm run build` validates the production bundle; `npm start` serves a login-disabled build until a real provider is configured. Use `npm run dev` for the functional local demo. No external authentication, notifications, or email delivery is configured.

The schema uses portable scalar types, enums, foreign keys, and a `YYYY-MM` month key. To move to Postgres, change the datasource provider to `postgresql`, set the connection URL, create a new Postgres migration baseline (SQLite SQL migrations cannot be reused), migrate data, and rerun the tests against Postgres. Do not run migrations for a different provider against existing data.

## Verification

```powershell
npm test                 # Isolated temporary SQLite DB; leaves demo data intact
npm run typecheck
npm run build
npm run test:smoke       # Requires npm run dev in another terminal
npx playwright install chromium
npm run test:browser     # Requires the seeded dev server on port 3000
```

The browser test covers autosave/reload, confirmation, locking, assignment denial, comments, review, reopening, admin creation, and mobile overflow. It creates a temporary January 2001 chart for Riley Johnson and a `browser-test@example.edu` user, then removes those test records. Reserve these identifiers for tests. Screenshots and failure traces go to ignored `test-results/`.

The layout follows the written mockup specification; no reference image was included. Initials stand in for photos until an HTTPS photo URL is provided. The fourth answer is optional by default. Admin roles have no implicit reflection access. Multiple editors in separate browser tabs use last-save-wins for drafts; submitted charts remain locked server-side. This release retains one current chart per month, not a revision-by-revision audit trail.

## Next steps

1. Integrate OSU Entra ID and add institutional account lifecycle handling.
2. Add goal and check-in models with their own services, reusing the existing auth and assignment policies.
3. Introduce an audit/revision table and optimistic draft version checks if concurrent editing is needed.
4. Add reminders through a background job adapter, plus analytics and exports with explicit access policies.
5. Move to Postgres and add deployment-specific backups and operational configuration.

Framework references: [Next.js App Router](https://nextjs.org/docs/app) and [Prisma SQLite connector](https://docs.prisma.io/docs/orm/core-concepts/supported-databases/sqlite).
