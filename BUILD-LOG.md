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
