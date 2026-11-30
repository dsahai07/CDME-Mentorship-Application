# CDME PRISM

## Meeting demo: start here

The default home page is a simple PRISM MVP covering **quad charts, SMART goal setting, and performance evaluations**. It runs without PostgreSQL, environment variables, or OSU credentials.

```powershell
npm.cmd run demo
```

Open **http://localhost:3000**. Keep the terminal open. If the terminal says another development server is already running, use its existing URL instead of starting another copy. On a fresh checkout, install dependencies first with `pnpm.cmd install --frozen-lockfile`.

The previous startup failure was a database connection error on the sign-in page (`127.0.0.1:5435`). The meeting demo now lives outside the authenticated layout. The original sign-in page also offers the demo and an actionable message when its database is offline.

### A five-minute meeting walkthrough

1. **Overview:** introduce PRISM's three core workflows. Alex Rivera and Sam Patel are fictional student profiles.
2. **Quad charts:** update objectives, accomplishments, next steps, and challenges. Submit the chart. Switch **View as** to **Staff / mentor**, add feedback, and mark it reviewed.
3. **Goal setting:** create a SMART goal with a measurable outcome, attainable plan, relevance, and target date. Update its progress and notes. Students create goals and add dated progress notes; managers review goals.
4. **Performance evaluations:** in the student view, score all four criteria from 1–5 and submit the self-assessment before the meeting. Switch to **Staff / mentor**, enter manager scores, and compare both sets side by side during the meeting. Add strengths, improvement areas, and agreed next steps, then publish the review. Published reviews preserve both sets of scores, project accomplishments, and goal progress. Changing a student score requires resubmission and keeps previously published reviews intact.
5. Refresh to demonstrate persistence. **Export demo data** downloads a JSON copy. **Reset demo** restores the examples after confirmation.

Quad charts are organized by student and month. Goals carry across months; published evaluations form a history. Changes are stored in this browser's local storage and are not shared across computers. Use fictional information only: the role selector simulates perspectives and is not authentication. The signed-in application stores goals, progress photos, and evaluations in PostgreSQL. University SSO and hosting at `cdme.osu.edu` still require university configuration. The existing authenticated application is still available at `/sign-in` with its setup below.

```powershell
npm.cmd run test:demo
```

This starts or reuses the local app and tests the three workflows, reload persistence, profile isolation, export/reset, mobile layout, accessibility, and storage failure recovery. Install the test browser once if needed: `pnpm.cmd exec playwright install chromium`.

## Viewer roles and academic history

Both the meeting demo and the signed-in application include **Historical Data**. Student history is limited to the signed-in student; Student Managers use current active assignments; Management Admins have organization-wide read access; Researchers receive only anonymized projections. Management Admin is separate from the existing system Administrator role and cannot edit submissions, leave feedback, or administer users.

- Management Admin dashboards filter by academic year, CDME team, and current manager. The same cohort drives Quad Chart submitted/expected counts and percentages, goal progress, and published evaluation counts. Expected charts cover opened monthly periods, through the present month, since the earlier of account creation or the first recorded Quad Chart. There is no separate enrollment calendar in the MVP. Demo expectations cover August through the selected year's elapsed months.
- School years run August 1 through July 31 and display as **2026?2027**. A goal's year is stored independently of its deadline. Older browser goals with no reliable year remain under **Academic year unassigned**, including in anonymized research exports.
- Historical details are read-only, with original content on the left and dated reviews/progress on the right. No evaluation from another year is substituted. Original Quad Chart submissions, original goal fields, and published student self-ratings are preserved. Manager and Administrator reviews are separate records. Missing approval evidence displays **No review recorded**; comments do not approve records.
- Progress notes are append-only, dated entries with up to three PNG/JPEG/WebP images, each up to 500 KB. Images can be previewed and removed before saving and enlarged afterward. In the signed-in app, image data is stored in the student's versioned database record and returned only after a scope check; there are no public photo URLs. The student development aggregate is limited to 10 MB. Browser demo storage remains subject to browser quota and shows a warning on save failure.
- Research preview and CSV use one allowlist and the same year/feature query. They exclude student/record IDs, names, emails, OSU identifiers, team/manager labels, all free text, comments, dates of birth, and image data/links. Direct identifiable record routes and development mutations reject the Researcher role. These projections remove direct identifiers; they are not a formal statistical disclosure-control system.

Apply the migration and regenerate Prisma when upgrading another installation:

```powershell
npm.cmd run db:generate
npm.cmd run db:deploy
```

Restart any running development server before generating Prisma on Windows, since its database engine DLL may be locked. The repeatable development seed adds **Drew Morgan** (Management Admin) and **Robin Lee** (Researcher). Assign real viewer roles through **Administration ? Users**. Goals and evaluations are available in the signed-in sidebar; researchers land directly in Historical Data.

The added tests cover the five requested walkthroughs, server scope checks and revoked assignments, immutable originals, private photo persistence, legacy goals, empty years, and research preview/export parity. Run `npm.cmd test`, `npm.cmd run test:demo`, and `npm.cmd run test:browser` with the seeded local app running for the signed-in browser suite.

## Connected mentorship application

Monthly student reflections, mentor conversations, and program administration. Built with Next.js 16 App Router, TypeScript, PostgreSQL/Prisma, Auth.js, Tailwind, Zod, and accessible reusable components.

## Run locally

Use Node 22.13+ and pnpm 10 for the database-backed application. Unlike the meeting demo, this requires a running PostgreSQL server and a configured `.env`.

```powershell
pnpm install
pnpm db:local
```

Keep that terminal open. The bundled PostgreSQL server binds only to `127.0.0.1:5435` and stores data outside synced folders in `%LOCALAPPDATA%/CDME-Mentorship/postgres-v1` on Windows (or `~/.local/share/CDME-Mentorship/postgres-v1` elsewhere). In another terminal, set `DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5435/cdme"` in `.env`, then run:

```powershell
pnpm setup
pnpm dev
```

Open **http://localhost:3000**. `AUTH_DEV_LOGIN=true` enables the local profile picker only outside production. Demo profiles include Alex Rivera (student), Jordan Ellis and Taylor Chen (managers), and Morgan Hayes (admin). The repeatable seed creates eight students, two managers, one administrator, MELD, four questions, 24 review periods, approximately 100 reflections, and example comments. It preserves existing records.

For Docker instead of the bundled server:

```powershell
docker compose up -d
# Use the DATABASE_URL from .env.example (port 5432).
pnpm setup
pnpm dev
```

`setup` creates `.env` only if absent, generates Prisma Client, applies migrations, and seeds local examples. The `npm run` equivalents also work. On Windows PowerShell with restricted script execution, use `pnpm.cmd` / `npm.cmd`.

## What the MVP includes

- Student dashboard; dynamic two-column quad chart; 800 ms autosave; save/submit; edit after submission while open and unreviewed; read-only history with year filter and pagination.
- Optimistic versions prevent stale tabs from overwriting newer saves. Link and period navigation flush pending changes. The browser warns before unloading unsaved work; failed saves display an error and retain the text in the open editor.
- Mentor dashboard, period-filtered team table, student timelines, shared and private comments, one reply level, comment editing/deletion, reviewed/follow-up states, and reopening by the reviewer or an admin.
- Admin users, soft deactivation, divisions/membership, mentor assignment history, period dates/overrides, dynamic prompt creation/reordering/deactivation, and historical backfill. Add a fifth question without changing code.
- In-app notifications, unread count, email preferences, Resend mailer interface, protected scheduled-job endpoints, and a validated/idempotent Smartsheet CSV importer.
- Source badges and the Stage 0 directory foundation. Directory sync stays off.

## Rules and security

All actions authenticate again, validate inputs, and call authorized services. Services read role and account status from the database. Pages never query Prisma directly. Repositories own database queries; related rows are loaded in batches rather than per-person loops.

An active assignment begins on or before now and has no end date or an end date in the future. Former mentors immediately lose access to a student's entire history. Admins can view all reflections. Students never receive manager-only comment rows, including in rendered server payloads. Users cannot review their own reflections.

PostgreSQL enforces unique student/period reflections, unique prompt answers, lowercase emails, valid period/assignment dates, no self-mentorship, and non-overlapping primary assignment intervals. Services serialize assignment and privilege changes. The last active administrator cannot be deactivated or demoted.

Dates are stored in UTC and displayed/calculated in `America/New_York`, including daylight-saving transitions. An automatic period closes after its due date. A manual `OPEN` override allows late submissions without moving the due date; late submissions show a separate badge. Managers cannot reopen a closed period; an administrator must first extend/open it, or backfill directly.

Title and prompt snapshots preserve submission history. Audit records accompany submissions, reopening, reviews, role/profile edits, assignment changes, period overrides, prompt edits, membership changes, and comments. Private comment bodies are not copied into notifications.

## OSU Microsoft sign-in

Create an Entra app registration for the OSU tenant with the web redirect URI:

```text
https://YOUR_HOST/api/auth/callback/microsoft-entra-id
```

Configure `AUTH_MICROSOFT_ENTRA_ID_ID`, `AUTH_MICROSOFT_ENTRA_ID_SECRET`, `AUTH_MICROSOFT_ENTRA_ID_TENANT_ID`, `AUTH_SECRET`, and `APP_URL`. Auth.js requests `openid profile email offline_access User.Read`. Confirm tenant consent policy with OSU IT.

Accounts are pre-provisioned by default. The verified `oid` claim is matched first, then email; the first login binds the stable object ID. Returning email changes preserve the account. Disallowed domains, inactive users, and conflicting identity bindings are rejected. `AUTO_PROVISION=true` may create a **student only**. App roles never come from directory profile data.

Bootstrap your real production administrator from a trusted operator terminal:

```powershell
pnpm admin:create "Your Name" "your.name@osu.edu"
```

Do not seed fictional demo profiles in production. The dev credentials provider is absent when `NODE_ENV=production`, regardless of the flag. Entra end-to-end sign-in requires your tenant registration and credentials and cannot be verified by the local demo.

References: [Auth.js Entra provider](https://github.com/nextauthjs/next-auth/blob/main/packages/core/src/providers/microsoft-entra-id.ts), [Auth.js configuration](https://authjs.dev/reference/nextjs).

## Directory addendum: Stage 0

`User.jobTitleSource`, `DivisionMember.source`, and `MentorAssignment.source` support `MANUAL`, `DIRECTORY`, and `IMPORT`. `User.entraOid` is unique and stable. The provider interface and `NoopDirectoryProvider` live in `src/modules/directory`; successful Microsoft sign-in schedules the no-op seam after the response. Tokens are not stored in the app database or client session.

`DIRECTORY_SYNC_MODE=off` is the supported mode. Other values remain off and are reported as unsupported in admin Settings. No Graph discovery data is collected, no relationships are guessed, and no role can be elevated by sync. The addendum's probe, delegated sync, review queue, mappings, and app-only scheduled sync are intentionally later stages: they require the OSU discovery decision gate and program-owner approval described in the supplied plan.

## Configuration

See `.env.example` for every supported setting.

| Variable                                                    | Purpose                                                     |
| ----------------------------------------------------------- | ----------------------------------------------------------- |
| `DATABASE_URL`                                              | PostgreSQL connection string                                |
| `AUTH_SECRET`                                               | Long random Auth.js signing/encryption secret               |
| `AUTH_DEV_LOGIN`                                            | Local demo profiles; never enabled in production            |
| `AUTH_TRUST_HOST`                                           | Set only when the host/proxy is controlled and trusted      |
| `AUTH_MICROSOFT_ENTRA_ID_ID`, `..._SECRET`, `..._TENANT_ID` | OSU app registration                                        |
| `ALLOWED_EMAIL_DOMAIN`                                      | Exact allowed domain; default `osu.edu`                     |
| `AUTO_PROVISION`                                            | Default false; verified first login may create a student    |
| `CRON_SECRET`                                               | Separate long random bearer secret                          |
| `EMAIL_FROM`, `RESEND_API_KEY`                              | Verified sender and delivery key; omitted in the local demo |
| `APP_URL`                                                   | Public absolute application URL used in notifications       |
| `DEFAULT_DUE_DAY_OFFSET`                                    | Days relative to month-end; default 0                       |
| `ALL_PROMPTS_REQUIRED`                                      | Default false; at least one nonempty response is required   |
| `DIRECTORY_SYNC_MODE`                                       | Supported value `off`                                       |

`AUTO_ACCEPT_SUGGESTIONS`, `GRAPH_SYNC_TIMEOUT_MS`, and `STORE_DIRECTORY_RAW_PAYLOAD` are documented reserved configuration for future directory stages, with safe defaults; they do not activate sync.

## Automation and email

The host's scheduler calls these endpoints with `Authorization: Bearer YOUR_CRON_SECRET`:

- `GET /api/cron/open-period`: creates the current Eastern-time month and period-open notifications idempotently. Schedule daily after Eastern midnight; repeat calls are safe.
- `GET /api/cron/reminders`: creates reminders three days before, on the due date, and one day after for students without submissions; also retries pending email delivery. Schedule daily. An explicitly closed period is not reminded. Automatically expired periods get a message to contact an administrator.

Date calculation belongs to the app, so the host scheduler's timezone does not affect month selection. Database deduplication prevents repeat in-app reminders; the email provider receives a stable idempotency key. Submission, review, and shared-comment emails are queued after the response. No external email is sent when mail credentials are absent. Never enable email delivery against demo identities.

## Smartsheet import

Export a UTF-8 CSV. Column mapping is the `columnMap` object in `scripts/import-smartsheet.ts`; adjust it to your export. Defaults: `Email`, `Name`, `Month` (`YYYY-MM`), `Job Title`, optional `Submitted At` (ISO timestamp), and the four question labels. Validation checks every row before any writes and rejects duplicate email/month pairs in the input.

```powershell
pnpm import:smartsheet "C:/path/to/quad-charts.csv"
pnpm import:smartsheet "C:/path/to/quad-charts.csv" --apply
```

The first command validates only. Apply creates missing student accounts and periods, writes imported snapshots, and skips existing reflections without overwriting them. Repeating an import creates no duplicate reflections. Existing titles and roles are preserved; newly imported titles are marked `IMPORT`.

## Verification

```powershell
pnpm test
pnpm lint
pnpm typecheck
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
pnpm test:a11y
```

Vitest creates a separate native PostgreSQL cluster on port 5434 under an isolated `cdme-tests/test-postgres-*` directory in the system temporary folder, applies the actual migrations, and removes that fixture when done. It never uses the application database. Run as a normal user, not root; the runtime does not create operating-system users.

Playwright requires the seeded development app on port 3000. It creates and removes its own `browser.workflow@osu.edu` fixture and fifth prompt. It covers admin assignment, student autosave/reload/submission/editing, manager review/private feedback, student privacy, dynamic prompts, mobile overflow, and automated WCAG checks. Screenshots and traces go to ignored `reports/` and `test-results/` directories. The separate `test:a11y` command signs into the reflection editor and writes Lighthouse accessibility HTML/JSON reports there; it requires a score of at least 90. Cold development compilation can take longer in a synced Windows workspace.

## Deploy

Use any Node host plus PostgreSQL. Set real environment variables, run `prisma generate`, apply `prisma migrate deploy`, run `pnpm build`, and serve `pnpm start`. Run `admin:create` for the initial real administrator. Configure HTTPS, the Entra redirect URI, mail sender verification, the scheduler, database backups, and secret rotation in your host. A multi-instance host should share `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` across instances. The local PostgreSQL launcher is for development only.

## Existing project preservation

The pre-rebuild source, uncommitted editor changes, scripts, tests, SQLite database, configuration, and README were preserved under `.legacy/pre-plan` before the rebuild. This private folder is git-ignored. The new PostgreSQL schema has a separate migration baseline; SQLite migrations must not be applied to it. Historical production data should be imported from a reviewed export instead of treating the fictional demo seed as a migration.

The meeting demo remains a separate fictional browser-storage workspace. Its existing goals and notes stay in place; they are not automatically imported into authenticated student accounts. The connected application stores goals, progress photos, and evaluations in PostgreSQL. Rich text and PDF exports remain outside this MVP.
