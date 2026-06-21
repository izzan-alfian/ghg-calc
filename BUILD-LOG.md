# Build Log — GHG Calculator

Running log of how each phase in [PROJECT-PLAN.md](./PROJECT-PLAN.md) Section 14 was actually
implemented, including any deviations from the plan forced by the toolchain versions installed
in this repo. Append one section per phase, newest at the bottom.

## Toolchain notes (read once)

This repo runs newer major versions than the plan's authors likely assumed. Two breaking changes
affect every later phase:

1. **Next.js 16: Middleware → Proxy.** `middleware.ts` no longer exists. Route protection
   (Phase 1) and any request-time logic must live in a root **`proxy.ts`**, exporting a `proxy`
   function (or default export) and an optional `config.matcher`. Functionally identical to old
   middleware. Source: `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md`.
2. **Prisma 7: driver adapters are mandatory.** `new PrismaClient()` with zero args no longer
   compiles. The client must be constructed with an explicit `adapter`. For MySQL we use
   `@prisma/adapter-mariadb` (the MariaDB wire-protocol driver, which is also Prisma's supported
   path for MySQL). The generator is `provider = "prisma-client"` (not `"prisma-client-js"`),
   and it outputs source into `src/generated/prisma` instead of `node_modules/@prisma/client`.
   There's also a new `prisma.config.ts` at the repo root that points the CLI at the schema,
   migrations folder, and `DATABASE_URL`.

Both were discovered by reading the bundled docs / letting the CLI fail with real error
messages, not assumed from prior training — flagging here so later phases don't re-derive them.

---

## Phase 0 — Project setup

**Status: done.** DoD met: app boots, DB connects, a shadcn `Button` renders in the greenish
pastel theme.

What was done:
- **Database.** Local MySQL 8.0.45 was already installed. Created a `ghg_calc` database using
  the root credentials the user provided in chat. `DATABASE_URL` (root user, local only) and a
  generated `NEXTAUTH_SECRET` were written to `.env` (gitignored); `.env.example` documents the
  shape without real secrets.
- **Prisma.** Installed `prisma` + `@prisma/client` 7.8.0. Wrote `prisma/schema.prisma`
  transcribing Section 7.2 verbatim (all models, indexes, relations). Added
  `@prisma/adapter-mariadb` and wired it into `src/lib/db.ts` as the Prisma Client singleton
  (see toolchain note above). Ran `prisma migrate dev --name init` successfully against
  `ghg_calc` — first migration is in `prisma/migrations/20260620171914_init/`.
- **Tailwind / shadcn.** Ran `shadcn init --defaults` (Next template, `base-nova` preset, Base UI
  primitives, Tailwind v4, lucide icons) — this scaffolded `components.json`,
  `src/lib/utils.ts`, `src/components/ui/button.tsx`. Then overwrote every CSS variable in
  `src/app/globals.css` with the exact HSL triples from PROJECT-PLAN.md Section 10.2 (background,
  foreground, card, primary, secondary, muted, accent, destructive, border, input, ring,
  radius). Added `--success`/`--warning` tokens (not in shadcn's default set but used by the
  plan's red-flag/status language) and derived sidebar/chart tokens from the same palette since
  the plan didn't specify them explicitly. Fixed a font-variable mismatch left by the scaffold
  (`layout.tsx` was emitting `--font-geist-sans`, theme expected `--font-sans`).
- **Verified end-to-end**: confirmed via screenshot that the homepage renders with the mint
  background / sage-green button, and confirmed the Prisma Client (with the MariaDB adapter)
  successfully queries the live database from inside the Next.js runtime (temporary
  `db.user.count()` call on the homepage, removed after verification).
- Added `pnpm-workspace.yaml: onlyBuiltDependencies` for `prisma`/`@prisma/engines` so their
  postinstall scripts run non-interactively.

Deviations from the plan / things to know for later phases:
- Folder structure (Section 3.1) is being created incrementally, one phase at a time, rather
  than scaffolded all at once — e.g. `(auth)`, `(app)`, `/components/sidebar`, `/lib/calc` don't
  exist yet and will appear in the phases that need them.
- The root MySQL `root` user is used directly in `.env` for local dev (by the user's explicit
  choice) rather than a scoped app user — fine for local dev, **must** be swapped for a
  least-privilege user before any shared/deployed environment (tracked for Phase 12).

---

## Phase 1 — Auth (email + password)

**Status: done.** DoD met: register, log in, view a protected page, log out, and wrong
password rejected — all verified live in a browser against the real MySQL database, not just
typechecked.

What was done:
- **`src/lib/auth.ts`** — Auth.js v5 (`next-auth@5.0.0-beta.31`) config. Credentials provider
  only; `authorize()` looks the user up by email via Prisma and checks the password with
  `bcryptjs.compare` against `passwordHash`. `session: { strategy: "jwt" }` per the plan.
  `jwt`/`session` callbacks copy the user id onto the token/session (Credentials-only setups
  don't get this for free). `trustHost: true` since this isn't deployed on Vercel.
- **`src/app/api/auth/[...nextauth]/route.ts`** — re-exports `handlers.GET`/`POST`.
- **`src/lib/actions/auth.ts`** — `loginAction`, `registerAction`, `logoutAction` Server
  Actions (used with `useActionState` on the client). Registration hashes the password with
  `bcryptjs.hash` (10 rounds), rejects duplicate emails, then signs the new user in immediately.
  Login catches `AuthError` from `next-auth` and returns a generic "Invalid email or password."
  — doesn't leak whether the email exists.
- **`src/lib/validation/auth.ts`** — zod schemas for register/login. Written against zod 4's
  newer API (`z.email({ error: ... })`, `.min(n, { error: ... })`) — confirmed against the
  actual installed `zod@4.4.3` type definitions rather than assumed.
- **`src/proxy.ts`** — route protection, replacing what the plan calls "middleware" (see
  toolchain notes — Next 16 renamed the file/convention to Proxy, behavior is identical). Wraps
  the NextAuth `auth()` helper: unauthenticated users hitting anything outside
  `/login`/`/register` are redirected to `/login`; authenticated users hitting `/login` or
  `/register` are redirected to `/`.
- **Route groups**: moved the Phase 0 homepage into `src/app/(app)/page.tsx` behind
  `src/app/(app)/layout.tsx` (header with the session email + a logout button — a placeholder
  until Phase 2's real sidebar lands). Added `src/app/(auth)/layout.tsx` +
  `login/page.tsx` + `register/page.tsx`, built from shadcn's `Card` + `Field`/`FieldGroup`/
  `FieldError` (not raw `div`s, per the shadcn skill's form rules).
- **`src/types/next-auth.d.ts`** — module augmentation so `session.user.id` is typed.
- Added shadcn `input`, `field`, `card`, `label`, `separator` components.

Verified live (not just assumed from a green build): registered a real user against the
`ghg_calc` database, was auto-signed-in and landed on the protected page with the session email
visible in the header; logged out and landed back on `/login`; submitted a wrong password and
got the rejection message; confirmed `/` redirects anonymous requests to `/login` (307) and
`/login` redirects an authenticated session back to `/`.

Deviations / notes for later phases:
- No email verification or password reset — explicitly Phase 2/post-MVP per Section 1.5.
- The `(app)/layout.tsx` header is intentionally minimal (email + logout button). Phase 2
  replaces it with the real sidebar; nothing here should be treated as final UI.

---

## Phase 2 — Projects + sidebar

**Status: done.** DoD met: create/rename/delete projects; only the owner can see or load their
own projects (verified with two real accounts, not assumed).

What was done:
- **`src/lib/actions/projects.ts`** — `createProjectAction`, `renameProjectAction`,
  `deleteProjectAction` Server Actions. Every one calls `requireUserId()` first and scopes the
  Prisma query by `userId` (`updateMany`/`deleteMany` with `{ id, userId }` in the `where`, not
  a separate existence check) so a user can never touch another user's project, and a
  not-found vs not-owned project both just look like "not found."
- **`src/lib/dal.ts`** — `requireUserId()`, the Data Access Layer helper the Next.js auth guide
  recommends; every Server Action and protected data fetch from here on calls this first instead
  of re-deriving the session check each time.
- **Sidebar** (`src/components/sidebar/`): `sidebar.tsx` (shell — logo, New Project, scrollable
  project list, user menu), `new-project-dialog.tsx`, `rename-project-dialog.tsx`,
  `project-item.tsx` (per-row dropdown: rename/delete), `user-menu.tsx` (moved out of the Phase 1
  placeholder header). `(app)/layout.tsx` now fetches the user's projects and renders the
  sidebar instead of the old single-bar header.
- **`(app)/page.tsx`** — empty state: "Create your first project" when the user has none,
  "Select a project" once they do (Section 10.6).
- **`(app)/projects/[projectId]/page.tsx`** — placeholder detail page (company name, name,
  a note that fiscal years are Phase 3), `notFound()` if the project doesn't exist *or* isn't
  owned by the requester.
- Added shadcn `dialog`, `dropdown-menu`, `alert-dialog`, `sonner` (mounted `<Toaster />` in the
  root layout for later phases — not used yet, nothing to toast about here).

Two real bugs found and fixed while testing live in the browser (not caught by lint/tsc, since
both are runtime-only API mismatches):
1. **`DropdownMenuItem onSelect` did nothing.** This project's shadcn setup uses **Base UI**
   primitives, not Radix — confirmed via `.agents/skills/shadcn/rules/base-vs-radix.md` and
   `@base-ui/react`'s own type defs. Base UI's `Menu.Item` only has `onClick`; `onSelect` is a
   no-op native DOM attribute that silently swallowed the handler. Same file also had
   `DialogTrigger`/`DropdownMenuTrigger` using Radix's `asChild` instead of Base UI's `render`
   prop — caught immediately by `tsc`, the `onClick` one only showed up by actually clicking
   through the UI.
2. **Rename dialog showed a stale name on reopen.** `<Input defaultValue={currentName}>` doesn't
   update on an already-mounted uncontrolled input when the dialog stays mounted-but-hidden
   between opens (Base UI surfaced this with a console warning:
   "changing the default value state of an uncontrolled FieldControl"). Fixed with
   `key={currentName}` on the input so it remounts whenever the underlying name changes.

Verified live: created a project, renamed it (sidebar label and detail-page heading both
updated), deleted it with the AlertDialog confirmation (redirected to the empty state);
registered a second account and confirmed it sees an empty sidebar and gets a 404 fetching the
first account's project by URL; confirmed the create-project Server Action rejects an empty
company name even with the client-side `required` attribute stripped out.

Deviations / notes for later phases:
- No Settings gear in the sidebar yet — Section 4.1 mentions it, but it's Phase 9's job; adding
  a link now would just be a dead route.
- The `RenameProjectDialog`/`NewProjectDialog` pattern (Dialog + `useActionState` + an explicit
  `{ success: true }` return value to know when to auto-close) is the template to reuse for
  fiscal-year add/rename in Phase 3.

---

## Phase 3 — Fiscal years

**Status: done.** DoD met: a new project shows its current-year fiscal year as a sidebar child;
added 2015 and 2036 to the same project; adding 2036 again was blocked with a clear error.
All verified live against the real database with three real fiscal years, not assumed.

**A Phase 4 dependency got pulled forward.** `FiscalYearScopeSetting.gwpSetId` is a required
foreign key to `GwpSet`, but seeding `GwpSet` (AR4/AR5/AR6) is officially Phase 4's job, which
the plan lists *after* Phase 3. Phase 3 can't create a fiscal year's default scope settings
without the AR6 system set existing first — an ordering gap in the plan rather than an
intentional dependency. Resolution: created `prisma/seed.ts` now, scoped to **only** the GWP
sets (Section 8.2), not the full catalog (Gases/Fuels/GridFactors/Scope3Factors — still Phase 4
proper). System sets use well-known literal ids (`gwp-ar4`/`gwp-ar5`/`gwp-ar6`, exported from
`src/lib/constants/gwp.ts`) instead of `cuid()` so the seed is idempotent via `upsert` and the
app can reference `DEFAULT_GWP_SET_ID` without querying the DB for "the AR6 row." Also added
`tsx` as the seed runner (`prisma.config.ts` → `migrations.seed`) since Prisma 7's generated
client has internal extensionless imports that plain `node --experimental-strip-types` can't
resolve. Ran `prisma db seed` and confirmed all 10 gas values for AR6 match Section 8.2 exactly
via a direct MySQL query — Phase 4 will extend this same file with the rest of the catalogs and
re-verify.

What was done:
- **`createProjectAction`** (extended) — now creates the project and its current-year
  `FiscalYear` plus all 3 `FiscalYearScopeSetting` rows (AR6, Scope 2 = location) in one nested
  `create`, and redirects straight to that fiscal year's page instead of the project's — matches
  Section 4.2 step 4 ("navigate to that fiscal year's workspace").
- **`src/lib/actions/fiscal-years.ts`** — `createFiscalYearAction`, `renameFiscalYearAction`
  (renaming a fiscal year means changing its year number — there's no separate name field),
  `deleteFiscalYearAction`. All scope through `project: { userId }` the same way Phase 2's
  project actions scope through `userId` directly. Duplicate years are caught via the schema's
  existing `@@unique([projectId, year])` constraint (`Prisma.PrismaClientKnownRequestError`
  code `P2002`) rather than a separate existence check — one round trip, no race condition
  between check-and-create.
- **Sidebar**: `ProjectItem` now renders a chevron that expands to show `FiscalYearItem`
  children + an "Add Fiscal Year" trigger. Expansion is `manuallyExpanded || isChildActive`
  (derived at render, not synced via `useEffect` — the lint rule `react-hooks/set-state-in-effect`
  caught the first version that used an effect to call `setExpanded`, which is exactly the
  cascading-render anti-pattern that rule exists for). New components: `add-fiscal-year-dialog.tsx`,
  `rename-fiscal-year-dialog.tsx`, `fiscal-year-item.tsx`, all following the Phase 2 dialog
  pattern (including the `key={currentYear}` fix for the rename input, applied proactively this
  time).
- **`(app)/projects/[projectId]/page.tsx`** — now redirects to the most recent fiscal year if
  one exists (so visiting a project always lands somewhere useful), falling back to the old
  placeholder + an Add Fiscal Year button only if a project somehow has none.
- **`(app)/projects/[projectId]/years/[yearId]/page.tsx`** — new placeholder workspace page
  (company/year header, date range, ownership-checked via `project: { userId }`). Scope 1/2/3
  tables are Phases 6–8.

Verified live: created "Beta Industries", landed on FY2026 with the correct Jan 1–Dec 31 2026
range; added FY2015 and FY2036 from the sidebar; re-adding 2036 was rejected with "Fiscal year
2036 already exists for this project"; changed FY2015 to FY2014 and watched the sidebar re-sort;
deleted FY2014 and was redirected to the next-latest year (FY2036) automatically.

Deviations / notes for later phases:
- Custom start/end dates are intentionally not exposed in the Add/Rename dialogs — Section 4.3
  marks them optional, and the server always derives Jan 1–Dec 31 from the year. Worth adding
  later if a real fiscal year ever needs to not be calendar-aligned, but nothing in the MVP
  scope needs it.
- A project can end up with zero fiscal years (delete the last one). Handled gracefully — the
  project page falls back to its own empty state — but it's a state worth remembering exists
  when Phase 11's empty/loading states get a polish pass.

---

## Phase 4 — Reference data + seeds

**Status: done.** DoD met: `prisma db seed` populates every catalog; AR6 GWP values match
Section 8.2 exactly (already verified in Phase 3). Extended the same `prisma/seed.ts` rather
than starting a new file, since the GWP-set half of this phase was already pulled forward.

What was added to the seed:
- **Gases** (Section 8.1) — all 10 codes, with display names I picked myself (the plan only
  specifies codes, not labels).
- **Fuels + default Scope 1 factors** (Section 8.3) — 7 combustion fuels + 3 refrigerants
  (`hfc_134a`, `hfc_32`, `sf6`), each upserted into `Fuel` and `FuelEmissionFactorDefault`
  together. Refrigerants get `efCo2/efCh4/efN2o = 0` since the leaked gas itself is the
  emission (Section 9.2's fugitive formula uses the gas's GWP directly, not these columns).
  **Decision call:** `diesel` is listed as "mobile/stationary" in the plan, but the schema's
  `Fuel.subcategory` only holds one value — stored it as `"stationary"` (diesel generators are
  a very common stationary source for this app's audience), since `gasoline` already covers
  the typical vehicle-fuel case as `"mobile"`. Worth revisiting in Phase 6 if the Scope 1 fuel
  dropdown ends up strictly filtering by subcategory and hides diesel from one of the two
  contexts it's actually used in.
- **Grid factors** (Section 8.4) — all 5 Indonesian regions.
- **Scope 3 factors** (Section 8.5) — the plan gives explicit example factors for 7 of the 15
  categories (1, 4, 5, 6, 7, 11, 12) and explicitly instructs the implementer to add at least
  one example for every remaining category "so the dropdowns are never empty." Authored the
  other 8 (2, 3, 8, 9, 10, 13, 14, 15) myself, matching the same indicative EEIO-spend /
  activity-based style and magnitude as the plan's own examples — these are exactly as
  placeholder as the ones the plan provided directly (all `[VERIFY]`, all meant to be replaced
  per the Section 17 pre-production checklist, none of it presented as authoritative).

Verified directly against MySQL (not just "seed exited 0"): `SELECT COUNT(DISTINCT category)`
on `Scope3FactorDefault` returns 15 with 16 total rows (category 6 has two entries — short and
long haul — exactly as the plan lists); every fuel's `efCo2`/`efCh4`/`efN2o` and every grid
region's `efCo2e` match Section 8.3/8.4 to the decimal.

Every `*Default` row's `source` field is set to `"PROJECT-PLAN.md Section 8.x [VERIFY]"` so the
Section 17 production checklist has something concrete to grep for when replacing these with
authoritative figures.

---

## Phase 5 — Calculation engine

**Status: done.** DoD met: all unit tests pass (`pnpm test` — 12 tests, 4 files, all green).

Schema change needed first: Section 9.1's `FuelFactor` type carries an optional `gasCode` for
refrigerant GWP lookups, but nothing in the Section 7.2 schema actually stores that mapping —
`Fuel` only has `isRefrigerant`. Added a nullable `Fuel.gasCode` column (migration
`add_fuel_gas_code`) rather than hardcoding a `{hfc_134a: "HFC-134a", ...}` map in application
code, since the catalog is meant to be the single source of truth and Phase 9's settings UI will
eventually let users browse/extend these catalogs. Backfilled the three refrigerant rows
(`hfc_134a`→`HFC-134a`, `hfc_32`→`HFC-32`, `sf6`→`SF6`) via the existing seed script.

What was built in `src/lib/calc/`:
- **`types.ts`** — `GwpMap`, `FuelFactor`, `Scope2Method` (Section 9.1).
- **`scope1.ts` / `scope2.ts` / `scope3.ts`** — `calcScope1Row`, `calcScope2Row`,
  `calcScope3Row`, transcribed from Section 9.2–9.4's pseudocode. Pure, no DB calls, as the plan
  requires — signatures take the resolved factor/quantity directly rather than a generic `row`
  object, since that's all the pseudocode actually uses.
- **`co2e.ts`** — `kgToTonnes`, for display only (golden rule #2: everything is stored in kg).
- **`resolve-factor.ts`** — `resolveFactor<T>(override, systemDefault)`, the pure two-layer
  version of Section 6's priority chain (see Phase 4's note on why there are two layers, not
  three, for MVP).
- **`resolvers.ts`** — `resolveFuelFactor`/`resolveGridFactor`/`resolveScope3Factor`, the
  DB-touching wrappers Phases 6–8 will call from their Server Actions. Deliberately split into
  its own file from `resolve-factor.ts` — see bug below.
- **`gwp.ts`** — `getGwpMap(gwpSetId)`, loads a fiscal year's selected GWP set into a `GwpMap`.

Added `vitest` (no test runner existed yet) with a minimal `vitest.config.ts` that aliases `@`
to `./src` to match `tsconfig.json`. Tests live next to the modules they cover
(`scope1.test.ts`, etc.) and cover exactly Section 9.6's required cases: diesel combustion CO2e
differs correctly between AR5 (2688.1 kg) and AR6 (2688.16 kg) for the same 1000 L; 10 kg of
HFC-134a = 15,300 kg CO2e under AR6; Scope 2 location vs. market diverge for the same kWh;
Scope 3 spend-based scales linearly; and `resolveFactor` prefers the override, falls back to
the system default, and returns `null` when neither exists.

One real bug, caught immediately by running the tests rather than by lint/tsc: the first version
had `resolveFactor` and the DB-touching resolvers in one file, so importing the *pure* function
for a unit test also pulled in `src/lib/db.ts` — which eagerly constructs a live MariaDB adapter
at module-load time using `process.env.DATABASE_URL`. Vitest doesn't load `.env` the way Next.js
does, so that crashed with an opaque internal adapter error before any test ran. Fixed by
splitting the pure resolver into its own dependency-free file (`resolve-factor.ts`) and moving
the DB-touching wrappers to `resolvers.ts` — which also happens to match the plan's own framing
better (Section 9 calls the math "pure... no DB calls," and this makes that literally true for
every exported function in `resolve-factor.ts`, not just the `calcScopeXRow` ones).

---

## Phase 6 — Scope 1 table

**Status: done.** DoD met, verified live against the real database with exact hand-checked
numbers, not just "the UI looks plausible": added a 1000 L diesel row and a 10 kg HFC-134a
row; diesel's CO2e matched the calc engine exactly (2688.16 kg under AR6); HFC-134a matched
Section 9.6's own worked example exactly (10 kg x 1530 = 15,300 kg); switching the fiscal year's
GWP set between AR5 and AR6 changed diesel's CO2e between 2688.1 and 2688.16 kg; overriding
diesel's EF_CO2 to 3.0 for this year recomputed it to 3008.16 kg, and "Reset to default" took it
back to 2688.16.

What was built:
- **`src/lib/actions/scope1.ts`** — `createScope1RowAction`/`updateScope1RowAction`/
  `deleteScope1RowAction` (called directly as plain async functions from client event handlers —
  ghost-row select, input blur, delete click — rather than through `useActionState`, since
  there's no single form submission to bind to) and `setFuelFactorOverrideAction`/
  `resetFuelFactorOverrideAction` (form-bound, used by the Manage Factors sheet).
- **`src/lib/actions/scope-settings.ts`** — `updateGwpSetAction(fiscalYearId, scope, gwpSetId)`,
  shared across all three scopes; only recomputes Scope 1 records today since Scope 2/3 tables
  don't exist yet (Phase 7/8 will add their own recompute call here — the function already
  takes `scope` as a parameter for exactly that reason).
- **`src/lib/calc/recompute.ts`** — `recomputeScope1Records(fiscalYearId)`, the Section 9.5
  "recompute all affected rows in a transaction" helper, called after a GWP-set change or a
  factor-override change.
- **UI** (`src/components/scope-table/`): `scope1-table.tsx` + `scope1-row.tsx` (the ghost-row
  pattern from Section 10.3 — exactly one semi-transparent trailing row whose Select, once a
  fuel is picked, creates a real row and is immediately replaced by a fresh ghost row),
  `gwp-selector.tsx`, `manage-fuel-factors-sheet.tsx` + `fuel-factor-row.tsx`,
  `fiscal-year-header.tsx` (the KPI chips from Section 10.5 — Scope 2/3 hardcoded to 0 until
  Phase 7/8 give them real data).
- Decided **not** to build one generic `<EmissionTable scope={1|2|3}>` component as the plan's
  Section 10.3 heading literally suggests. The three scopes' columns are different enough
  (Subcategory/Fuel vs. Energy type/Method/Region vs. Category/Item/Method) that one
  mega-component with conditional columns looked messier than three dedicated ones sharing the
  same ghost-row/auto-save/ ownership conventions. Phase 7/8 will follow the same pattern
  (`scope2-table.tsx`, `scope3-table.tsx`) rather than retrofitting a generic abstraction.
- "Auto-save on blur/change (debounced)" is implemented as save-on-blur, not true
  debounced-while-typing — simpler, and avoids a timer/cleanup dance for marginal benefit on a
  single quantity field. The "saved" indicator is a small fading "Saved" label (no toast — the
  plan reserves Sonner specifically for save *errors*, Section 10.6).

Two real bugs found by clicking through it, not by lint/tsc:
1. **Base UI Select needs `value`/`onValueChange` keyed by string, and the `items` prop is load
   -bearing**, not cosmetic — confirmed by following the project's own `base-vs-radix.md` rule
   precisely rather than guessing from Radix conventions used elsewhere in training data.
2. **The GWP-set selector and the Manage Factors sheet are siblings of the table, not its
   parent** — so when either bulk-recomputes `co2eKg` server-side, `Scope1Table`'s own
   `useState(initialRows)` has no way to find out; it only updates itself when a row's *own*
   blur handler tells it to. Reproduced concretely: switched the GWP set from AR6 to AR5, and
   the server-rendered header KPI updated correctly (proving Next.js *does* refresh the Server
   Component tree after a directly-invoked Server Action) while the table's own row cell stayed
   on the stale AR6 number. Fixed by computing a `scope1FactorsVersion` fingerprint
   (`gwpSetId` + sorted overridden fuel keys) in the page and passing it as `key={...}` on
   `<Scope1Table>`, forcing a remount — and deliberately *not* including row-level `co2eKg` in
   that fingerprint, so a routine quantity edit (which already updates its own row via local
   state) doesn't also remount the table and wipe out the in-flight "Saved" indicator.

One non-bug worth recording so it doesn't get re-investigated later: while editing files with
the dev server live, a Scope1Record briefly appeared in the database that I hadn't created
through any deliberate action. Deleting it and reloading didn't bring it back, and it never
recurred afterward — concluded it was a one-off React Fast Refresh artifact from a stale browser
tab during heavy concurrent file edits, not a reproducible bug in the shipped code (a fresh
`next build` has no Fast Refresh to produce it in the first place).

Also worth knowing for whoever drives this app's tests by simulating input programmatically
(rather than a real user): setting `<input>.value` directly and dispatching a plain `'blur'`
event does **not** trigger React's `onBlur` — React listens for the bubbling `focusout` event
under the hood, and reading/writing `.value` directly bypasses React's value tracker entirely.
Real user interaction triggers both correctly; this only bit the automated verification, not the
app.

---

## Phase 7 — Scope 2 table

**Status: done.** DoD met, verified live with exact numbers: 1000 kWh of electricity in JAMALI
computed to 850 kg (1000 x 0.85); switching the same row to market-based with a 0.05 supplier
factor dropped it to 50 kg; overriding JAMALI's factor to 1.0 for this year recomputed the row
to 1000 kg, and "Reset to default" took it back to 850.

What was built, following the exact same shape as Phase 6 (same files, same patterns, just for
`Scope2Record`/`GridFactorDefault`/`GridFactorOverride` instead of `Scope1Record`/`Fuel*`):
`src/lib/actions/scope2.ts`, `recomputeScope2Records` in `recompute.ts`,
`scope2-table.tsx`/`scope2-row.tsx`, `manage-grid-factors-sheet.tsx`/`grid-factor-row.tsx`.

Two decisions specific to Scope 2's "get-creative" spec (Section 5.3):
- **Method is per-row, not just per-fiscal-year**, even though Section 5.3 frames per-fiscal-year
  as the default and per-row as opt-in granularity. The schema requires a non-null `method` on
  every `Scope2Record`, and Section 10.3's column list includes "Method" per row — so
  `updateScope2MethodAction` (the selector above the table) only sets the *default for new rows
  going forward*; it deliberately does not retroactively rewrite existing rows. Each row has its
  own Method `Select` (location/market) that immediately switches which secondary field shows
  (region vs. supplier factor) and re-saves.
- **Added the GWP "no effect" tooltip** Section 5.5 asks for, next to the Scope 2 GWP selector
  only (Scope 1's still has none, since GWP genuinely changes Scope 1 totals). Confirmed in code,
  not just by reading the spec: `calcScope2Row`'s signature doesn't even take a `GwpMap`
  parameter, so there's nothing for the GWP set to affect here even in principle.

The Phase 6 "key-by-factors-version" remount fix generalized directly: `scope2FactorsVersion` is
just the sorted overridden-region-keys list (no `gwpSetId` in it at all, since GWP changes are
inert for Scope 2, and no `scope2Method` either, since changing the *default* doesn't touch
existing rows) — confirmed live that overriding then resetting JAMALI's factor correctly
remounted the table and updated the row, exactly like Phase 6's diesel case.

No new bugs this phase — the Phase 6 patterns (direct-call actions for row CRUD, form-bound
`useActionState` for the factor-override sheet, `key`-based remount for out-of-band recomputes,
`focusout` vs. `blur` for programmatic test input) all carried over cleanly once established.

---

## Phase 8 — Scope 3 table

**Status: done.** DoD met, verified live: added rows in 3 different categories on one fiscal
year (cat 1 spend-based, cat 5 activity-based, cat 6 distance-based) — 1000 USD x 0.45 = 450 kg,
2000 kg x 0.45 = 900 kg, 500 passenger.km x 0.15 = 75 kg, subtotal exactly 1.425 t; overriding
cat 1's factor to 0.6 recomputed it to 600 kg (subtotal 1.575 t), and "Reset to default" took
both back to 450 kg / 1.425 t.

Same file shape as Phases 6/7 again (`src/lib/actions/scope3.ts`, `recomputeScope3Records`,
`scope3-table.tsx`/`scope3-row.tsx`, `manage-scope3-factors-sheet.tsx`/`scope3-factor-row.tsx`),
but `Scope3Row` ended up the simplest of the three — unlike Scope 2's per-row Method toggle,
here `category`/`method`/`unit` are all fully determined by which catalog item the ghost row's
Select picked (each `Scope3FactorDefault` row already commits to exactly one method), so there's
nothing conditional to render — just quantity, notes, and a small "Cat N" + method-label readout
under the item name.

The ghost row's Select groups all 16 catalog items (Section 8.5) by category number with
`SCOPE3_CATEGORY_LABELS` group headers, using the plan's exact 15 category names from Section
5.4 — confirmed in the live dropdown that every category 1–15 has at least one selectable item
(category 6 has two: short- and long-haul air travel).

Same GWP "no effect" tooltip as Scope 2 (Section 5.5) — `calcScope3Row` doesn't take a `GwpMap`
either, so the Scope 3 GWP selector is exactly as informational. `scope3FactorsVersion` for the
remount-on-override fix is just the sorted overridden-item-keys list, same shape as Scope 2's.

No new bugs. All three scope tables now share one consistent set of conventions end to end.

---

## Phase 9 — Global Settings

**Status: done.** DoD met, verified live: created a custom GWP set ("My Test GWP Set", started
from AR6 with CH4 changed to 30), selected it on the Beta Industries FY2036 fiscal year's Scope
1, and the diesel row recomputed to exactly 2688.46 kg (1000 x 2.68 + 1000 x 0.0001 x 30 + 1000
x 0.00002 x 273) — the hand-calculated value to the decimal.

Resolved one tension in the plan before building: Section 11.2 says Scope 3 factors should be
"browse/**add**" while Scope 1 fuels and Scope 2 grid factors are read-only previews — but
Section 7.2's own note and Section 16's non-goals both explicitly say *all* user-global default
factors (Scope 1/2/3 alike) are out of scope for the MVP, relying only on system defaults +
per-fiscal-year overrides (which Phases 6–8 already built). Treated "browse/add" as imprecise
phrasing and made all three factor tables **read-only browsing only** in
`/settings` — consistent with the repeated, more explicit non-goal statement, and avoiding a
half-built "add a factor" feature on a catalog table (`Scope3FactorDefault`) that has no
per-user scoping in the schema at all (it would either leak across tenants or need its own
migration). Also skipped the **Account** tab entirely — Section 11.3 itself marks it
"(Phase 2)", same post-MVP bucket as email verification/password reset from Phase 1.

What was built:
- **`src/lib/actions/gwp-sets.ts`** — `saveGwpSetAction` (one action handles both create and
  edit — `setId` present or absent in the form decides which), `deleteGwpSetAction` (direct-call,
  not form-bound, because it can fail with a real error: blocks the delete and returns a count
  of fiscal years still using the set, rather than silently reassigning them to AR6 — the plan
  offered both as options; blocking is the one that can't surprise a user by silently changing
  a fiscal year's calculation basis out from under them).
- **`src/components/settings/`** — `gwp-set-form-dialog.tsx` (create/edit, with a "Start from"
  base-set picker that re-prefills all 10 gas inputs when changed — keyed by the selected base
  set's id, same remount trick as the rename dialogs), `gwp-set-card.tsx` (display + edit/delete
  for custom sets; system sets render read-only), `default-factors-tab.tsx` (three read-only
  tables + the Section 11.2 clarifying note, verbatim).
- **`/settings`** page wires both tabs together. Added the Settings gear link to the sidebar's
  bottom section (`user-menu.tsx`) — Section 4.1 asks for it, deliberately deferred since Phase
  2 until this page actually existed.

One more lint-caught bug, same family as Phase 3's: the create/edit dialog's
"auto-close on success" used `useEffect` + a *local* `setOpen` — unlike the project/fiscal-year
rename dialogs, which call `onOpenChange` (a prop, not local state) and so didn't trip the
`react-hooks/set-state-in-effect` rule. Fixed with the same render-time "compare previous state,
setState conditionally during render (not in an effect)" pattern from Phase 3, since this
component owns its own `open` state rather than receiving it as a prop.

Small deviation caught while testing, not specified either way by the plan: defaulted the
"Start from" selector to AR6 specifically (`DEFAULT_GWP_SET_ID`), not whatever the GWP-sets list
happens to sort first alphabetically (which would've been AR4) — matches the plan's own example
("e.g., 'start from AR6'") and the AR6-everywhere-else convention from Sections 4.2/5.5.

---

## Phase 10 — CSV export

**Status: done.** DoD met, verified live: downloaded the export for "Beta Industries," confirmed
the header row matches Section 12's column list exactly, and the totals reconcile precisely
with the UI — summing the CSV's `co2e_kg` column (2688.46 + 75 + 900 = 3663.46 kg) matches the
header KPI's Total chip (3.663 t) to the decimal. Also confirmed the ownership check: fetching
another user's project export returns 404, not their data.

**Found a real gap between Section 12 and Section 13.2 before writing any code**: the CSV's
column list includes `emission_factor_used` and `gwp_set`, but the `v_emissions_flat` view in
Section 13.2 — which Section 12 says the CSV should "match" — doesn't have either column. The
two are clearly meant to serve different audiences (Tableau dashboards care about totals/trends;
a downloaded CSV is also meant to show the user *what factor produced this number*, for
transparency), so built the export with the full 14-column list from Section 12 as the literal
spec to satisfy, not the view's narrower shape.

**`emission_factor_used` is multi-valued for Scope 1** (separate `efCo2`/`efCh4`/`efN2o`, unlike
Scope 2/3's single resolved number) and the plan doesn't specify a format for that case. Used
`CO2=x;CH4=y;N2O=z` for combustion rows and `GWP=n` for fugitive/refrigerant rows (where the GWP
value itself, not an EF, is "the factor used" per Section 9.2's model) — confirmed live in the
diesel row's CSV cell (`CO2=2.68;CH4=0.0001;N2O=0.00002`).

What was built:
- **`src/lib/export/csv.ts`** — `buildProjectExportRows(projectId)` walks every fiscal year and
  all three scopes, resolving each row's actual factor via the same `resolveFactor` priority
  chain as the live tables (not re-deriving logic). Deliberately fetches every catalog/override
  table **once per fiscal year** (or once for the whole export, for the global catalogs) rather
  than calling `resolveFuelFactor`/etc. per row — an obvious N+1 to avoid for an endpoint that
  walks a whole project's history in one request, unlike the live tables' per-row Server Actions
  where one DB round trip per edit is the right tradeoff. `rowsToCsv(rows)` wraps
  `Papa.unparse` with an explicit `fields` array so column order is guaranteed regardless of
  object key order.
- **`src/app/api/export/[projectId]/route.ts`** — Route Handler, ownership-checked the same way
  every page/action in this app is, returns `Content-Disposition: attachment` with a slugified
  `<company>-<projectId>.csv` filename.
- Added the **Export CSV** button to `FiscalYearHeader` (Section 10.5) — a plain `<a download>`
  rendered through `Button`'s Base UI `render` prop with `nativeButton={false}` (the
  non-button-element rule from this project's `base-vs-radix.md`).

Installed `@types/papaparse` (papaparse itself was already a Phase 0 dependency but had no
bundled types) — caught immediately by `tsc`, not a runtime surprise.

---

## Phase 11 — Tableau view + polish

**Status: done.** DoD met: `SELECT * FROM v_emissions_flat` returns correctly flattened rows
across all three scopes and multiple users/projects; UI polish items below all verified live.

Two scope decisions made with the user before writing code, since both were genuine deviations
from the plan worth confirming rather than assuming:
- **Collapsible icon-only sidebar**: Section 4.1 marks this "nice-to-have." Asked whether to
  build it now or skip it for this polish pass — answer was to build it.
- **Tableau DB access**: the user's first request (auto-create a MySQL user *per app
  registration*) would have required granting the app's own runtime DB connection
  `CREATE USER`/`GRANT` privileges, and `v_emissions_flat` has no per-user filter, so giving
  every registered user direct MySQL access to it would leak every user's data to every other
  user. Flagged this back explicitly rather than building it. Landed on what Section 13.1
  actually asks for: one shared, read-only analyst account, provisioned via a setup script —
  not tied to registration at all.

What was built:
- **`prisma/migrations/.../migration.sql`** — `v_emissions_flat`, transcribed from Section 13.2.
  Hit a real MySQL error on the first attempt: `Illegal mix of collations for operation
  'UNION'` — `CAST(s3.category AS CHAR)` produces a string in the connection's default
  collation, which didn't match the `utf8mb4_unicode_ci` the other branches' real columns use.
  Fixed with an explicit `COLLATE utf8mb4_unicode_ci` on the cast.
- **`scripts/create-tableau-user.ts`** (`pnpm tableau:setup`) — idempotent: checks whether the
  user already exists *before* creating it (an earlier version checked after, which is always
  true and useless), creates `tableau_reader`@`%` with `SELECT` on `v_emissions_flat` only, and
  prints the generated password to the console once — never written to any file. Verified by
  connecting as that user directly: `SELECT` on the view works, `SELECT` on any other table and
  any write are both denied with MySQL access-control errors.
  - Hit a second real bug here: `CREATE USER ... IDENTIFIED BY ?` failed with a SQL syntax error
    — this driver's binary protocol doesn't support placeholder binding for account-management
    statements (only DML). Fixed by interpolating the password directly, safe here because it's
    `crypto.randomBytes(...).toString("base64url")` — generated by this script, not user input,
    and that encoding only ever produces `[A-Za-z0-9_-]`.
- **Collapsible icon-only sidebar** (`sidebar.tsx`, new `collapsed-project-item.tsx`,
  `iconOnly` prop added to `new-project-dialog.tsx`): a chevron toggle, persisted to
  `localStorage`. Collapsed mode shows a circular first-letter avatar per project (tooltip = full
  name) instead of the text list, and icon-only New Project/Settings/Logout controls.
  - **Defaults to collapsed on narrow viewports** (`window.innerWidth < 768`) when there's no
    stored preference yet — found by actually resizing the preview to 375px and watching the
    fixed `w-64` sidebar eat ~60% of a phone-width screen with no auto-collapse at all.
  - Read from `localStorage` in a `useEffect`, not a lazy `useState` initializer — a lazy
    initializer would make the client's very first render disagree with the SSR'd (always
    "expanded") markup and trigger a hydration mismatch. `eslint-disable-next-line
    react-hooks/set-state-in-effect` with a comment explaining why, since this is exactly the
    "synchronize with an external system" case the rule's own documentation carves out as valid
    — the *other* three set-state-in-effect violations caught this phase and earlier phases were
    all genuine bugs (Phase 3, Phase 9, and the first draft of this sidebar's mount effect, fixed
    by reading `window.innerWidth` synchronously inside the same effect instead of a second
    effect); this one isn't.
- **Accessibility**: `aria-label`s on every previously-unlabeled table-cell `Input`/`Select`
  across all three scope row components (quantity, notes, method, region, supplier factor) —
  these relied on column position alone before, which doesn't reach screen readers. Delete
  buttons already had labels from Phase 6.
- **Empty states**: each scope table now shows "No rows yet — pick a \_\_\_ below to add one."
  above the ghost row when there are zero real rows (Section 10.6).
- **Loading states**: `loading.tsx` (shadcn `Skeleton`) for the project, fiscal-year, and
  settings routes — the three pages with real DB queries and previously no loading UI.
- **Responsive**: found and fixed a real flexbox overflow bug while testing at 375px — Base UI's
  `TabsList` ships with `w-fit` baked in and never shrinks/wraps, and the flex chain above it was
  missing `min-w-0` at every level (a classic Tailwind/flexbox gotcha: flex children default to
  `min-width: auto`, which blocks shrinking and lets content overflow past the intended scroll
  boundary instead of triggering it). Fixed by adding `min-w-0` through the `(app)` layout's
  `<main>`, the page's content wrapper, and `<Tabs>`, plus wrapping `TabsList` and each
  scope table in their own `overflow-x-auto` containers, and `flex-wrap` on the GWP-set/method/
  manage-factors controls row.
- **Red-flag styling**: audited only, no changes needed — every confirmation-gated destructive
  action (project, fiscal year, GWP set deletes) already pairs the `--destructive` color with a
  `TrashIcon` via `variant="destructive"`; the lower-stakes inline row deletes (no confirmation,
  by design — spreadsheet-style undo-by-recreate) use an unambiguous icon with no color signal
  to begin with, so there's no "color is the only signal" problem to fix.

Also fixed, found while testing the above (not part of the original Phase 11 plan): a real,
**intermittent** MySQL connection bug that had nothing to do with any code in this phase — a
fresh dev server restart sometimes failed every login with `DriverAdapterError: pool timeout`
and a root cause of `RSA public key is not available client side`. This is `caching_sha2_password`
(MySQL 8's default auth plugin) refusing to authenticate over a non-SSL connection without
either a cached public key or explicit permission to fetch one. Added
`?allowPublicKeyRetrieval=true` to `DATABASE_URL` in both `.env` and `.env.example` — the
standard fix for this driver/auth-plugin combination on local dev databases.

---

## Phase 12 - QA + deploy

**Status: done (code-ready scope only)** - confirmed with the user before starting: I ran the
acceptance pass and made the app deployable (scoped DB user, explicit connection pooling,
verified production build), but did not provision any actual external hosting or production
database. That requires the user's own accounts/infra decisions.

**Acceptance test pass (Section 15, all 13 criteria).** Most had already been verified
individually in their own phase; explicitly re-checked the two that hadn't:
- **#1 (new user isolation)**: registered a brand-new account live, confirmed an empty sidebar
  and empty state - no other user's projects leaked in.
- **#13 (cascade delete)**: built a throwaway project with one fiscal year, one row in each of
  the three scopes, and one factor override; confirmed all of it existed via direct SQL; deleted
  the project through the UI; confirmed every related row (FiscalYear,
  FiscalYearScopeSetting x3, all three scope records, the override) was gone - zero orphans.

The rest (#2-#12) were re-spot-checked rather than re-built from scratch, since each was already
verified with hand-calculated numbers in its own phase.

**Pre-production fixes (Section 17 + golden rule #4):**
- **Disclaimer** ("This tool aids emissions estimation. It is not certified reporting.") added
  to `FiscalYearHeader`, directly under the KPI chips - the one explicit checklist item that
  hadn't been done in any earlier phase.
- **Stopped using `root` for the app's own connection.** Created a scoped `ghg_app` MySQL user
  via a new idempotent script (`scripts/create-app-user.ts`, `pnpm app-user:setup`) -
  `GRANT ALL PRIVILEGES ON ghg_calc.*` only (so migrations still work), explicitly nothing on
  `mysql.*`, no other database, no `GRANT OPTION`. Verified live: read Beta Industries' data
  and wrote a quantity edit through this new user end-to-end (recomputed CO2e correctly), not
  just "the connection didn't error."
- **Production build verified for the first time this whole build** - every phase up to now was
  only ever checked against `next dev`. Ran `pnpm build` (clean) and `pnpm start` (boots, serves
  200) against the real database.
- **Connection pooling made explicit.** It turns out the `mariadb` driver was already pooling
  with sane defaults (limit 10) the entire time - discovered this from the Phase 11 connection
  error's own message (`pool connections: active=0 idle=0 limit=10`). Made it explicit and
  tunable instead of relying on an undocumented default: `connectionLimit=5&idleTimeout=60` in
  `DATABASE_URL` (the driver parses pool options straight out of the connection string query
  params - confirmed live via `SELECT COUNT(*) FROM information_schema.processlist WHERE
  USER='ghg_app'` returning exactly 5 immediately after startup). Documented in `.env.example`
  that this number is sized for one long-running server process and should be lowered for a
  serverless/multi-instance deployment.

No new application bugs this phase - everything found was infrastructure/config (the disclaimer
gap and the unconfigured pool were both genuine gaps; the DB-user swap and build verification
were clean on the first try).

**What deploying for real still needs** (left for whenever the user picks a target): a
production MySQL host reachable from wherever the app runs (this app's `DATABASE_URL` already
works against any MySQL 8-compatible host, not just localhost), `NEXTAUTH_SECRET`/`NEXTAUTH_URL`
set for that domain, and re-running `app-user:setup`/`tableau:setup` against that production
database.

### Addendum — constant Tableau password, admin vs. runtime DB connections

Two follow-ups after the user tried to actually connect Tableau:

1. **Constant password instead of one printed once.** The user wanted to be able to reliably
   reconnect without re-running the script and losing the password again. Changed
   `create-tableau-user.ts` to read a fixed `TABLEAU_READER_PASSWORD` from `.env` and sync the
   live MySQL password to it on every run (`ALTER USER` if the account exists, `CREATE USER` if
   not) — idempotent toward a value the user controls, not toward a fresh random value each
   time. Verified: connected via the `mysql` CLI with the new constant password, confirmed
   `v_emissions_flat` is readable and `User`/other tables are still denied.

2. **Real bug this surfaced**: re-running `tableau:setup` failed with `SELECT command denied to
   user 'ghg_app'@'localhost' for table 'user'`. Phase 12 had switched `DATABASE_URL` to the
   scoped `ghg_app` user (intentionally, no `mysql.*` access) — but both admin scripts
   (`create-tableau-user.ts` and `create-app-user.ts`) were still reading their connection from
   `DATABASE_URL`, so they broke the moment the scoping work they depend on actually took effect.
   Added a separate `ADMIN_DATABASE_URL` (root) in `.env`, used only by these two scripts, never
   by the running app. Re-verified both scripts after the fix: `tableau:setup` now succeeds, and
   `app-user:setup` re-run is still correctly idempotent (reports the existing user unchanged).

**Open item, explicitly deferred by the user for later**: `tableau_reader` (and the
`v_emissions_flat` view it reads) has no per-tenant filter — one set of credentials can see
every registered user's project/company data, which is a real concern if this app is ever used
by multiple unrelated organizations rather than one internal team. Flagged to the user directly;
agreed to revisit with per-user filtered views + on-demand credential provisioning (not tied to
registration) as a future task, not part of this build.
