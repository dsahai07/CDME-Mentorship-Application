# Performance investigation

Measured locally on Windows, Next.js 16 development server (webpack), SQLite, unthrottled Chromium, 1440×1000. `node scripts/profile.mjs <label>` creates an isolated student with 120 monthly charts, takes five warm samples, and removes its records afterward. Raw results are retained next to this document. These are development timings, not production Lighthouse scores. Production auth remains deliberately disabled; it was not bypassed for profiling.

## Baseline, before application changes

| Measurement | Baseline |
| --- | ---: |
| Student page ready, median | 1,091 ms |
| History navigation load, median | 1,533 ms |
| In-app History transition, median | 394 ms |
| Autosave API, median | 147 ms |
| Request delay after typing | 673 ms |
| Requests per continuous typing burst | 1 |
| History HTML | 130,637 bytes |
| History rows rendered | 120 |
| Font files / encoded bytes | 8 / 143,440 |
| Direct full-history database read | 12 ms |

The very first login request took 49 seconds in the server log (37 seconds compilation). Later first-use samples in the JSON were partly warmed by timeout retries, so do not compare those as clean cold-start benchmarks. Warm medians are the comparable samples. Browser resources with zero encoded size were cache hits and cannot be used to infer bundle-size reductions.

## Diagnosis and bounded fixes

- Autosave was already debounced. Increased the delay to 900 ms, memoized unchanged fields, and added a second snapshot equality check when a queued request actually runs. Network failures retain local edits and expose retry; submission immediately enters a pending state and returns to editing on failure.
- History had one Prisma submission lookup, not an N+1 pattern, but fetched every answer and rendered every month. Keyset pagination now fetches 13 summary records to display 12. Timeline queries take only three or six charts.
- Student month selection now reads month/status metadata in parallel with a unique lookup for the selected chart. The manager dashboard batches current-month records and grouped last-submission dates instead of loading all answers.
- SQLite EXPLAIN confirms the existing `QuadChartSubmission_studentId_month_key` index is used. No schema change was needed.
- Removed the redundant refresh following submission navigation. Filter forms use Next Form client navigation. Added a route loading skeleton.
- Session memoization is scoped to a single React server render; no cross-request identity, role, or assignment cache was added.
- Field metadata no longer imports Zod into the initial form bundle. Submit validation is lazy-loaded; server validation is unchanged. Font CSS uses Latin subsets with its existing `font-display: swap`.

## Browser warnings

The baseline captured no application console errors. Chrome's Issues audit flagged synchronous `document.cookie` reads in Next's development navigation/bootstrap code. That is distinct from a Next runtime issue badge. The final QA report records the actual overlay inspection rather than hiding the indicator.

## Phase 1 comparison

| Measurement | Before | After (Turbopack, five samples) |
| --- | ---: | ---: |
| Student ready | 1,091 ms | 1,711 ms |
| History load | 1,533 ms | 1,150 ms |
| History transition | 394 ms | 1,295 ms |
| Autosave API | 147 ms | 1,835 ms |
| History HTML | 130,637 bytes | 31,465 bytes |
| Rows rendered | 120 | 12 |
| Font bytes | 143,440 | 82,804 |
| Typing requests / observed delay | 1 / 673 ms | 1 / 851 ms |

This mixed timing result is not an overall latency win. The unchanged direct full-history database control rose from 12 ms to 790 ms, showing substantial environment variation. An intermediate webpack run also emitted `Manifest file is empty`, JSON parsing failures, and a 500 response; its API timing must not be treated as successful request latency. Its raw file (`phase1.json`) is retained as diagnostic evidence. Turbopack completed the benchmark without that manifest failure; it is now the dev default, with `npm run dev:webpack` retained as fallback. Production build configuration is unchanged. Cold compilation remained slow with both bundlers.

After this comparison, month formatting was changed to reuse one formatter and the month selector was memoized. Final measurements following the visual and quality phases are recorded separately. The reliable improvements so far are bounded data reads, 90% fewer rendered history rows, and 42% fewer font bytes.

Validation: TypeScript and four core tests passed. HTTP smoke checks account for Next's documented streamed not-found status: a loading boundary can send HTTP 200 before authorization resolves, so the check asserts the denial screen and absence of protected student data. API status codes and access rules are unchanged.
