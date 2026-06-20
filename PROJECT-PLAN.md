# PROJECT-PLAN.md — GHG (Greenhouse Gas) Calculator

> A multi-tenant SaaS web app for calculating corporate carbon emissions (Scope 1, 2, 3)
> for Indonesian organizations, with data stored in MySQL and surfaced in Tableau.
>
> **This document is written so a junior developer or a low-cost AI model can build the app
> step by step.** Read it top to bottom once, then build phase by phase (Section 14).
> Wherever a value is marked **`[VERIFY]`**, it is an indicative placeholder — replace it
> with an authoritative figure before production.

---

## 0. How to use this document

- Sections 1–4 give you the *what* and *why*. Read once.
- Sections 5–9 are the *technical contract*: domain model, database, seed data, calculation engine. These are precise — follow them exactly.
- Sections 10–13 cover UI, navigation, settings, export, and Tableau.
- Section 14 is the **build order**. Do the phases in sequence. Each phase has a Definition of Done.
- Section 15 lists acceptance tests. The app is "done" when all pass.

**Golden rules for implementers**
1. Never invent emission-factor or GWP numbers. Use the seed data in Section 8, or values the user enters.
2. All stored emissions are in **kg CO₂e**. Display may convert to tonnes (÷ 1000).
3. The calculation engine (Section 9) is the single source of truth for math. UI never duplicates math logic.
4. Money/legal/scientific accuracy disclaimers: the app is a calculation tool, not certified reporting.

---

## 1. Product overview

### 1.1 What we are building
A web application where a registered user can:
- Create one or more **Projects** (each project = one company's carbon accounting workspace).
- Inside a project, manage one or more **Fiscal Years**.
- Inside each fiscal year, fill in three calculation tables: **Scope 1**, **Scope 2**, **Scope 3**.
- Pick a **GWP set** (e.g., IPCC AR4 / AR5 / AR6, or a custom one) per scope per fiscal year.
- Override **emission factors** (per fiscal year), with sensible defaults coming from **Global Settings**.
- **Export** a project's results to CSV.
- Have all results persisted in **MySQL** so **Tableau** can read them for dashboards, KPIs, trends, red-flag alerts, and insights.

### 1.2 Who uses it
Any Indonesian organization: automotive manufacturers, universities, mid-sized companies, oil & gas, aviation, retail stores, supermarkets, etc. The model is generic enough for all of them.

### 1.3 Mental model (very important)
The navigation feels like a typical LLM chat app (e.g., ChatGPT/Claude):
- **Left sidebar** lists the user's projects (like "conversations").
- Each project **expands** to show its fiscal years (children).
- Clicking a fiscal year opens its workspace (Scope 1 / 2 / 3 tabs).

### 1.4 Confirmed product decisions
| Decision | Choice |
|---|---|
| UI language | **English** |
| Scope 3 coverage | **All 15 GHG Protocol categories** |
| Access model | **Single owner per project** (no collaboration). Open self-service registration. |
| Company name on project | Free text, placeholder `acme-corporation`. **Not** a foreign key to any company entity — just a label. |
| New project | Auto-creates one fiscal year for the **current calendar year**. |
| Color theme | **Greenish pastel** (tokens in Section 10.2). |

### 1.5 Assumed defaults (set by the planner; change if the user objects)
| Area | Default |
|---|---|
| Framework | Next.js (App Router, latest stable, TypeScript) |
| UI kit | shadcn/ui + Tailwind CSS |
| ORM | Prisma |
| Database | MySQL 8 |
| Auth | Auth.js (NextAuth) Credentials provider + bcrypt password hashing |
| Auth extras | Email verification + password reset = **Phase 2 (post-MVP)**; MVP ships basic register/login |
| Hosting | App on Vercel-compatible host; MySQL self-hosted or managed (e.g., a managed MySQL). Note: if using Vercel serverless, use a connection pooler / Prisma Data Proxy or a host that supports persistent connections. |
| Units of storage | Emissions stored in **kg CO₂e**; activity data stored in the unit the user selected. |
| Dark mode | Light theme is primary; dark mode optional/Phase 2. |

---

## 2. Glossary (domain terms for non-experts)
- **GHG** — Greenhouse Gas. Gases that trap heat (CO₂, CH₄, N₂O, SF₆, HFCs, etc.).
- **CO₂e (CO₂ equivalent)** — a common unit that converts all gases to "the warming power of CO₂".
- **GWP (Global Warming Potential)** — how many times more warming a gas causes vs CO₂ over a time horizon (usually 100 years). Example: CH₄ ≈ 28× CO₂ (AR5). `CO₂e = mass_of_gas × GWP`.
- **GWP set** — a named table of GWP values for many gases. IPCC publishes them in Assessment Reports: **AR4 (2007), AR5 (2013), AR6 (2021)**.
- **Activity data** — the measured amount of an activity (e.g., 1,000 liters of diesel, 50,000 kWh of electricity, USD 200,000 of purchased goods).
- **Emission factor (EF)** — emissions produced per unit of activity (e.g., kg CO₂ per liter of diesel; kg CO₂e per kWh; kg CO₂e per USD).
- **Scope 1** — *Direct* emissions from sources the company owns/controls (burning fuel in boilers, company vehicles, refrigerant leaks, industrial processes).
- **Scope 2** — *Indirect* emissions from purchased energy (electricity, steam, heat, cooling).
- **Scope 3** — *All other indirect* emissions in the value chain (supply chain, business travel, product use, etc.). 15 categories.
- **Location-based (Scope 2)** — uses the average emission factor of the local electricity grid.
- **Market-based (Scope 2)** — uses the emission factor of the specific electricity the company contractually bought (e.g., with renewable certificates).
- **Spend-based / Activity-based (Scope 3)** — estimate from money spent × EF, or from physical activity × EF.

---

## 3. High-level architecture
```
┌──────────────────────────────────────────────────────────────┐
│                    Browser (Next.js client)                    │
│  shadcn/ui components · greenish-pastel theme · LLM-style nav   │
└───────────────▲───────────────────────────────┬───────────────┘
                │ React Server Components / Server Actions
┌───────────────┴───────────────────────────────▼───────────────┐
│                    Next.js (App Router) server                  │
│   Auth (Auth.js)  ·  Server Actions / Route Handlers            │
│   Calculation Engine (pure functions, Section 9)               │
│   Prisma ORM                                                    │
└───────────────────────────────┬───────────────────────────────┘
                                 │
                        ┌────────▼─────────┐        ┌──────────────┐
                        │     MySQL 8       │◄──────►│   Tableau    │
                        │  (app tables +    │ direct │ (dashboards) │
                        │   reporting VIEW) │  conn  └──────────────┘
                        └──────────────────┘
```
- Tableau connects **directly to MySQL** (read-only DB user) and reads a denormalized **reporting view** (Section 13). Tableau is not part of the app build; we only design the schema/view to make it easy.

### 3.1 Suggested folder structure (App Router)
```
/app
  /(auth)/login/page.tsx
  /(auth)/register/page.tsx
  /(app)/layout.tsx                 # sidebar + main area
  /(app)/page.tsx                   # empty state / "select a project"
  /(app)/projects/[projectId]/page.tsx
  /(app)/projects/[projectId]/years/[yearId]/page.tsx   # scope tabs
  /(app)/settings/page.tsx          # global settings (GWP sets, default EFs)
  /api/auth/[...nextauth]/route.ts
  /api/export/[projectId]/route.ts  # CSV download
/components
  /sidebar/*                        # ProjectList, ProjectItem, FiscalYearItem
  /scope-table/*                    # EmissionTable, GhostRow, FactorPanel
  /settings/*
  /ui/*                             # shadcn generated components
/lib
  /calc/                            # calculation engine (pure, unit-tested)
    scope1.ts  scope2.ts  scope3.ts  co2e.ts  index.ts
  /db.ts                            # Prisma client singleton
  /auth.ts                          # Auth.js config
  /export/csv.ts
  /validation/*                     # zod schemas
/prisma
  schema.prisma
  seed.ts
/types
```

---

## 4. Information architecture & navigation (the "LLM-style" UX)

### 4.1 Sidebar
- Pinned top: app logo + **"+ New Project"** button.
- Scrollable list of the current user's projects (newest first).
- Each project row: company name (or project name) + a chevron to expand/collapse its fiscal years.
- Expanded project shows its fiscal years as indented children, each clickable.
- A small **"+ Add Fiscal Year"** action appears under an expanded project.
- Bottom of sidebar: **Settings** (gear) and **user menu** (email + Logout).
- Active fiscal year is highlighted.
- Collapsible sidebar (icon-only) is a nice-to-have.

### 4.2 New Project flow
1. User clicks **+ New Project**.
2. Modal asks for **Company name** (placeholder `acme-corporation`) and optional **Project name** (defaults to company name).
3. On submit: create the project **and** auto-create a fiscal year for `currentYear` (e.g., 2026), with three empty scope tables and default scope settings (default GWP set = AR6, default Scope 2 method = location-based).
4. Navigate to that fiscal year's Scope 1 table.

### 4.3 Add Fiscal Year flow
- Under an expanded project, click **+ Add Fiscal Year**.
- Ask for the **year** (integer; can be past or future, e.g., 2015 / 2023 / 2036).
- Optional custom **start/end date** (default Jan 1 – Dec 31 of that year).
- Create with empty scope tables + default scope settings.
- Prevent duplicate identical year *labels* in the same project (or allow and disambiguate — default: prevent exact duplicate year integer).

### 4.4 Fiscal Year workspace
- Header: company name · year · quick stats (total tCO₂e, and per-scope subtotals).
- Three tabs (shadcn `Tabs`): **Scope 1**, **Scope 2**, **Scope 3**.
- Each tab shows: a **GWP selector** + (for Scope 2) a **method selector**, a **"Manage factors for this year"** button, the **editable emission table**, and a **subtotal footer**.
- A top-right **Export CSV** (project-level) button.

---

## 5. Domain model & GHG methodology (read carefully)

### 5.1 Universal calculation idea
Every emission row reduces to:
```
emissions_per_gas (kg)   = activity_quantity × emission_factor_for_that_gas
co2e (kg)                = Σ over gases [ emissions_per_gas × GWP(gas) ]
```
For factors already expressed **directly in CO₂e** (common in Scope 2 & 3), the row is simpler:
```
co2e (kg) = activity_quantity × emission_factor_co2e
```
In that case the GWP set has **no mathematical effect** (the GWP is already baked into the published factor). The UI must communicate this clearly (see 5.5) so users aren't confused about why changing the GWP set didn't change a Scope 2/3 total.

### 5.2 Scope 1 — Direct emissions (per-gas model; GWP matters most here)
Subcategories (a dropdown on each row):
- **Stationary Combustion** — fuels burned in boilers, furnaces, generators.
- **Mobile Combustion** — fuels burned in owned/controlled vehicles.
- **Fugitive Emissions** — refrigerant / gas leaks (e.g., HFC-134a from AC).
- **Process Emissions** — emissions from industrial processes (optional / advanced).

Each Scope 1 row references an **item** from a catalog:
- For combustion: a **fuel** (Diesel, Gasoline, LPG, Natural Gas, Coal, Kerosene, Fuel Oil, …).
- For fugitive: a **refrigerant/gas** (HFC-134a, R-410A components, SF₆, …).

Per-row calculation (combustion):
```
For fuel F with activity Q (in unit U):
  emissions_CO2 = Q × EF_CO2(F)          # kg CO2  per unit U
  emissions_CH4 = Q × EF_CH4(F)          # kg CH4  per unit U
  emissions_N2O = Q × EF_N2O(F)          # kg N2O  per unit U
  co2e = emissions_CO2×GWP(CO2) + emissions_CH4×GWP(CH4) + emissions_N2O×GWP(N2O)
```
Per-row calculation (fugitive): the gas *is* the emission.
```
co2e = Q(kg of refrigerant leaked) × GWP(that refrigerant)
```
**Key requirement (user-stated):** The per-fuel→gas conversion factors (`EF_CO2`, `EF_CH4`, `EF_N2O`) are **editable per fiscal year and per Scope 1**, defaulting from Global Settings. Implement this as a per-fiscal-year **override table** layered over the global defaults (Section 6).

### 5.3 Scope 2 — Purchased energy (get-creative spec)
Energy types: **Electricity**, **Steam**, **Heating**, **Cooling**.
Two methods, selectable per fiscal year (and overridable per row if you want granularity — default: per fiscal year):
- **Location-based:** `co2e = kWh × grid_factor(region)`.
  - `grid_factor` comes from a **Grid Factor library** keyed by Indonesian grid region (JAMALI, Sumatera, Kalimantan, Sulawesi, etc.), with global defaults and per-fiscal-year overrides.
- **Market-based:** `co2e = kWh × supplier_specific_factor` (e.g., from a green tariff / REC; can be 0 for fully renewable contracts). Stored as an editable factor on the row or a supplier-factor list.

Each Scope 2 row:
- energy_type, method, region (for location-based) **or** supplier factor (for market-based), activity_quantity (kWh or equivalent), notes.
- Grid factors are usually published already in **kg CO₂e/kWh**, so GWP set is informational here. (Advanced option: store grid factor as CO₂/CH₄/N₂O components to make GWP meaningful — supported by the schema but not required for MVP.)

### 5.4 Scope 3 — Value chain, all 15 categories (get-creative spec)
The 15 GHG Protocol categories (use these exact names):

**Upstream**
1. Purchased goods and services
2. Capital goods
3. Fuel- and energy-related activities (not in Scope 1 or 2)
4. Upstream transportation and distribution
5. Waste generated in operations
6. Business travel
7. Employee commuting
8. Upstream leased assets

**Downstream**
9. Downstream transportation and distribution
10. Processing of sold products
11. Use of sold products
12. End-of-life treatment of sold products
13. Downstream leased assets
14. Franchises
15. Investments

Each Scope 3 row:
- **category** (1–15 dropdown),
- **calculation_method**: `Spend-based` | `Activity-based` | `Distance-based` | `Average-data` | `Supplier-specific`,
- **activity_quantity** + **unit** (USD/IDR spent, kg, tonne-km, passenger-km, kWh, …),
- **emission_factor** (kg CO₂e per unit) from the **Scope 3 factor library** (per category + method), overridable per fiscal year,
- **notes**.

Per-row calculation:
```
co2e = activity_quantity × emission_factor_co2e
```
Scope 3 factors are almost always published in CO₂e (e.g., EEIO spend-based factors), so GWP set is informational here too.

### 5.5 GWP selection — how it behaves (document this in the UI)
- A **GWP set** is selected **per scope, per fiscal year** (stored in `fiscal_year_scope_setting`).
- Defaults to **AR6** on creation.
- It **changes results only where emissions are tracked per gas** (Scope 1 combustion/fugitive, or any factor stored with a gas breakdown).
- For combined-CO₂e factors (typical Scope 2 & 3), changing the GWP set won't change totals; show a small info tooltip: *"This factor is already expressed in CO₂e, so the GWP set does not alter this value."*
- Users can create **custom GWP sets** in Global Settings (Section 11).

---

## 6. Emission-factor layering model (defaults → custom → overrides)
Three layers, resolved in this priority order when computing a row:
1. **Per-fiscal-year override** (highest priority) — e.g., the user changed diesel's EF for FY2023.
2. **User global custom default** — a factor the user edited in Global Settings (applies to all their fiscal years unless overridden).
3. **System seed default** (lowest) — shipped with the app (Section 8).

Resolution function (pseudocode):
```
function resolveFactor(fiscalYearId, scope, itemKey):
    return override(fiscalYearId, itemKey)
        ?? userGlobalDefault(userId, itemKey)
        ?? systemDefault(itemKey)
```
This single pattern is reused for Scope 1 fuel factors, Scope 2 grid factors, and Scope 3 category factors. Implement it once, parameterized by scope.

---

## 7. Database schema (MySQL via Prisma)

> Conventions: `id` = autoincrement BIGINT (or cuid string — pick one and be consistent; this plan uses `cuid()` strings for app rows and small integer codes for catalogs). All money/factor numbers use `Decimal` to avoid float drift. Timestamps `createdAt`/`updatedAt` on every table.

### 7.1 Entity-relationship summary
```
User 1───* Project 1───* FiscalYear 1───* Scope1Record
                                        1───* Scope2Record
                                        1───* Scope3Record
                                        1───* FiscalYearScopeSetting (one per scope: 1,2,3)
                                        1───* FuelEmissionFactorOverride
                                        1───* GridFactorOverride
                                        1───* Scope3FactorOverride

GwpSet 1───* GwpValue          (system sets + user custom sets)
Gas  (catalog)
Fuel (catalog) 1───1 FuelEmissionFactorDefault
GridFactorDefault (catalog)
Scope3FactorDefault (catalog)
```

### 7.2 Prisma schema (authoritative)
```prisma
// prisma/schema.prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "mysql"; url = env("DATABASE_URL") }

// ---------- Auth / Users ----------
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  passwordHash  String
  name          String?
  emailVerified DateTime?            // Phase 2
  projects      Project[]
  gwpSets       GwpSet[]
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
}

// ---------- Core hierarchy ----------
model Project {
  id          String       @id @default(cuid())
  userId      String
  user        User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  companyName String       // free text, placeholder "acme-corporation"
  name        String       // defaults to companyName
  fiscalYears FiscalYear[]
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  @@index([userId])
}

model FiscalYear {
  id            String   @id @default(cuid())
  projectId     String
  project       Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  year          Int      // 2015, 2023, 2036, ...
  startDate     DateTime? // default Jan 1 of `year`
  endDate       DateTime? // default Dec 31 of `year`
  scopeSettings FiscalYearScopeSetting[]
  scope1        Scope1Record[]
  scope2        Scope2Record[]
  scope3        Scope3Record[]
  fuelOverrides FuelEmissionFactorOverride[]
  gridOverrides GridFactorOverride[]
  s3Overrides   Scope3FactorOverride[]
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  @@unique([projectId, year])
  @@index([projectId])
}

model FiscalYearScopeSetting {
  id            String     @id @default(cuid())
  fiscalYearId  String
  fiscalYear    FiscalYear @relation(fields: [fiscalYearId], references: [id], onDelete: Cascade)
  scope         Int        // 1 | 2 | 3
  gwpSetId      String
  gwpSet        GwpSet     @relation(fields: [gwpSetId], references: [id])
  scope2Method  String?    // "location" | "market" (only used for scope=2)
  @@unique([fiscalYearId, scope])
}

// ---------- Records (the three tables) ----------
model Scope1Record {
  id           String     @id @default(cuid())
  fiscalYearId String
  fiscalYear   FiscalYear @relation(fields: [fiscalYearId], references: [id], onDelete: Cascade)
  subcategory  String     // "stationary" | "mobile" | "fugitive" | "process"
  itemKey      String     // fuel key or refrigerant key (FK to Fuel.key by convention)
  quantity     Decimal    @db.Decimal(20, 6)
  unit         String
  notes        String?
  co2eKg       Decimal    @db.Decimal(24, 6)  // computed & persisted
  sortOrder    Int        @default(0)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  @@index([fiscalYearId])
}

model Scope2Record {
  id           String     @id @default(cuid())
  fiscalYearId String
  fiscalYear   FiscalYear @relation(fields: [fiscalYearId], references: [id], onDelete: Cascade)
  energyType   String     // "electricity" | "steam" | "heating" | "cooling"
  method       String     // "location" | "market"
  regionKey    String?    // grid region key (location-based)
  supplierFactorCo2e Decimal? @db.Decimal(20, 8) // market-based custom factor
  quantity     Decimal    @db.Decimal(20, 6)     // kWh
  unit         String     @default("kWh")
  notes        String?
  co2eKg       Decimal    @db.Decimal(24, 6)
  sortOrder    Int        @default(0)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  @@index([fiscalYearId])
}

model Scope3Record {
  id           String     @id @default(cuid())
  fiscalYearId String
  fiscalYear   FiscalYear @relation(fields: [fiscalYearId], references: [id], onDelete: Cascade)
  category     Int        // 1..15
  method       String     // "spend" | "activity" | "distance" | "average" | "supplier"
  itemKey      String     // FK by convention to Scope3FactorDefault.key
  quantity     Decimal    @db.Decimal(20, 6)
  unit         String
  notes        String?
  co2eKg       Decimal    @db.Decimal(24, 6)
  sortOrder    Int        @default(0)
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  @@index([fiscalYearId])
}

// ---------- GWP ----------
model GwpSet {
  id         String     @id @default(cuid())
  userId     String?    // null = system set (AR4/AR5/AR6)
  user       User?      @relation(fields: [userId], references: [id], onDelete: Cascade)
  name       String     // "IPCC AR6", "My custom set"
  source     String     // "AR4" | "AR5" | "AR6" | "custom"
  isSystem   Boolean    @default(false)
  values     GwpValue[]
  settings   FiscalYearScopeSetting[]
  createdAt  DateTime   @default(now())
}

model GwpValue {
  id        String  @id @default(cuid())
  gwpSetId  String
  gwpSet    GwpSet  @relation(fields: [gwpSetId], references: [id], onDelete: Cascade)
  gasCode   String  // "CO2", "CH4", "CH4_fossil", "N2O", "SF6", "HFC-134a", ...
  gwpValue  Decimal @db.Decimal(12, 4)
  @@unique([gwpSetId, gasCode])
}

// ---------- Catalogs (system seed; user-extendable) ----------
model Gas {
  code     String @id  // "CO2", "CH4", "N2O", "SF6", "HFC-134a", ...
  name     String
}

model Fuel {
  key          String  @id // "diesel", "gasoline", "lpg", "natural_gas", "coal", "hfc_134a"
  name         String
  subcategory  String  // "stationary" | "mobile" | "fugitive" | "process"
  defaultUnit  String  // "liter" | "m3" | "kg" | "tonne" | "kWh"
  isRefrigerant Boolean @default(false)
  defaultFactor FuelEmissionFactorDefault?
}

model FuelEmissionFactorDefault {
  fuelKey  String  @id
  fuel     Fuel    @relation(fields: [fuelKey], references: [key], onDelete: Cascade)
  efCo2    Decimal @db.Decimal(20, 8) // kg CO2 per unit
  efCh4    Decimal @db.Decimal(20, 8) // kg CH4 per unit
  efN2o    Decimal @db.Decimal(20, 8) // kg N2O per unit
  source   String?
}

model GridFactorDefault {
  key      String  @id // "jamali", "sumatera", "kalimantan", ...
  name     String
  efCo2e   Decimal @db.Decimal(20, 8) // kg CO2e per kWh
  source   String?
}

model Scope3FactorDefault {
  key        String  @id // e.g. "cat6_air_travel_short_haul"
  category   Int             // 1..15
  method     String          // "spend" | "activity" | ...
  name       String
  unit       String          // "USD", "kg", "passenger.km", ...
  efCo2e     Decimal @db.Decimal(20, 8) // kg CO2e per unit
  source     String?
  @@index([category])
}

// ---------- Per-fiscal-year overrides ----------
model FuelEmissionFactorOverride {
  id           String     @id @default(cuid())
  fiscalYearId String
  fiscalYear   FiscalYear @relation(fields: [fiscalYearId], references: [id], onDelete: Cascade)
  fuelKey      String
  efCo2        Decimal    @db.Decimal(20, 8)
  efCh4        Decimal    @db.Decimal(20, 8)
  efN2o        Decimal    @db.Decimal(20, 8)
  @@unique([fiscalYearId, fuelKey])
}

model GridFactorOverride {
  id           String     @id @default(cuid())
  fiscalYearId String
  fiscalYear   FiscalYear @relation(fields: [fiscalYearId], references: [id], onDelete: Cascade)
  regionKey    String
  efCo2e       Decimal    @db.Decimal(20, 8)
  @@unique([fiscalYearId, regionKey])
}

model Scope3FactorOverride {
  id           String     @id @default(cuid())
  fiscalYearId String
  fiscalYear   FiscalYear @relation(fields: [fiscalYearId], references: [id], onDelete: Cascade)
  itemKey      String
  efCo2e       Decimal    @db.Decimal(20, 8)
  @@unique([fiscalYearId, itemKey])
}
```
> Note: user-created **custom** Scope-1/2/3 default factors (global, not per-year) can be modeled by adding a nullable `userId` column to the `*Default` tables, or a parallel `*UserDefault` table. MVP can skip user-global custom factors and rely on system defaults + per-year overrides; add user-global later if requested.

---

## 8. Seed data (system defaults)

> Run via `prisma/seed.ts`. Numbers marked **`[VERIFY]`** are indicative; replace with authoritative
> sources (IPCC 2006 Guidelines Vol. 2; Indonesia MEMR/PLN grid factors; EPA/DEFRA/EXIOBASE for Scope 3)
> before production. The **structure** is correct; only refine the magnitudes.

### 8.1 Gases
`CO2, CH4, CH4_fossil, N2O, SF6, NF3, HFC-23, HFC-32, HFC-125, HFC-134a` (extend as needed).

### 8.2 GWP sets (100-year; source: GHG Protocol GWP table compiling IPCC AR4/AR5/AR6)
| Gas | AR4 | AR5 | AR6 |
|---|---:|---:|---:|
| CO₂ | 1 | 1 | 1 |
| CH₄ (non-fossil) | 25 | 28 | 27.0 |
| CH₄ (fossil) | — (use 25) | 30 | 29.8 |
| N₂O | 298 | 265 | 273 |
| SF₆ | 22,800 | 23,500 | 24,300 |
| NF₃ | 17,200 | 16,100 | 17,400 |
| HFC-23 | 14,800 | 12,400 | 14,600 |
| HFC-32 | 675 | 677 | 771 |
| HFC-125 | 3,500 | 3,170 | 3,740 |
| HFC-134a | 1,430 | 1,300 | 1,530 |

Seed three system `GwpSet` rows (`AR4`, `AR5`, `AR6`, `isSystem=true`, `userId=null`) with these `GwpValue`s. Default selection on new fiscal years = **AR6**.

### 8.3 Scope 1 fuel emission factors (per physical unit) — **`[VERIFY]`**
These are *indicative* combustion factors. CO₂ dominates; CH₄/N₂O are small. Replace from IPCC 2006 (kg/TJ × fuel NCV) or DEFRA/local tables.

| Fuel key | Name | Subcat | Unit | EF_CO2 | EF_CH4 | EF_N2O |
|---|---|---|---|---:|---:|---:|
| diesel | Diesel / Gas oil | mobile/stationary | liter | 2.68 `[VERIFY]` | 0.0001 `[VERIFY]` | 0.00002 `[VERIFY]` |
| gasoline | Gasoline / Petrol | mobile | liter | 2.31 `[VERIFY]` | 0.0003 `[VERIFY]` | 0.00005 `[VERIFY]` |
| lpg | LPG | stationary | kg | 2.98 `[VERIFY]` | 0.00005 `[VERIFY]` | 0.000005 `[VERIFY]` |
| natural_gas | Natural gas | stationary | m³ | 2.02 `[VERIFY]` | 0.00004 `[VERIFY]` | 0.000004 `[VERIFY]` |
| kerosene | Kerosene | stationary | liter | 2.50 `[VERIFY]` | 0.0001 `[VERIFY]` | 0.00002 `[VERIFY]` |
| fuel_oil | Fuel oil (residual) | stationary | liter | 3.15 `[VERIFY]` | 0.0001 `[VERIFY]` | 0.00002 `[VERIFY]` |
| coal | Coal (sub-bituminous) | stationary | kg | 2.40 `[VERIFY]` | 0.0003 `[VERIFY]` | 0.00004 `[VERIFY]` |

Refrigerants (fugitive; `isRefrigerant=true`, unit = kg, EF columns = 0 because the gas itself is the emission; CO₂e = kg × GWP(refrigerant)):
| key | Name |
|---|---|
| hfc_134a | HFC-134a |
| hfc_32 | HFC-32 |
| sf6 | SF₆ |

### 8.4 Scope 2 grid factors (Indonesia) — **`[VERIFY]`**
Indonesia uses interconnected regional grids. The **JAMALI** (Java–Madura–Bali) grid carries the majority of national electricity; published location-based factors have ranged roughly **0.79–0.94 t CO₂e/MWh** across years/sources. Seed indicative values and **replace with the latest official MEMR/PLN figures** for the relevant year.

| Region key | Name | EF (kg CO₂e/kWh) |
|---|---|---:|
| jamali | Jawa–Madura–Bali | 0.85 `[VERIFY]` |
| sumatera | Sumatera | 0.75 `[VERIFY]` |
| kalimantan | Kalimantan | 0.90 `[VERIFY]` |
| sulawesi | Sulawesi | 0.80 `[VERIFY]` |
| other | Other / National average | 0.85 `[VERIFY]` |

### 8.5 Scope 3 factors (examples per category) — **`[VERIFY]`**
Seed a *starter* library; users add more. Each row = (category, method, unit, EF in kg CO₂e/unit). Source spend-based factors from EEIO databases and activity-based from DEFRA/IPCC.

| key | Cat | Method | Unit | EF kg CO₂e/unit |
|---|---:|---|---|---:|
| cat1_purchased_goods_spend | 1 | spend | USD | 0.45 `[VERIFY]` |
| cat4_road_freight | 4 | activity | tonne.km | 0.10 `[VERIFY]` |
| cat5_waste_landfill | 5 | activity | kg | 0.45 `[VERIFY]` |
| cat6_air_travel_short | 6 | distance | passenger.km | 0.15 `[VERIFY]` |
| cat6_air_travel_long | 6 | distance | passenger.km | 0.20 `[VERIFY]` |
| cat7_commute_car | 7 | distance | km | 0.17 `[VERIFY]` |
| cat11_use_of_product_electric | 11 | activity | kWh | 0.85 `[VERIFY]` |
| cat12_eol_landfill | 12 | activity | kg | 0.45 `[VERIFY]` |
| ... (add at least one example per category 1–15) | | | | |

> Implementer task: provide **at least one example factor for each of the 15 categories** so the dropdowns are never empty.

---

## 9. Calculation engine (pure, testable)

Put this in `/lib/calc/`. Pure functions, no DB calls — pass resolved factors and the GWP map in.

### 9.1 Types
```ts
type GwpMap = Record<string, number>;            // { CO2:1, CH4:27, N2O:273, ... }
type FuelFactor = { efCo2:number; efCh4:number; efN2o:number; isRefrigerant:boolean; gasCode?:string };
```

### 9.2 Scope 1
```ts
function calcScope1Row(row, factor: FuelFactor, gwp: GwpMap): number {
  if (factor.isRefrigerant) {
    // gas IS the emission: kg leaked × GWP(refrigerant)
    return row.quantity * (gwp[factor.gasCode!] ?? 0);
  }
  const co2 = row.quantity * factor.efCo2;
  const ch4 = row.quantity * factor.efCh4;
  const n2o = row.quantity * factor.efN2o;
  return co2 * (gwp.CO2 ?? 1) + ch4 * (gwp.CH4 ?? 0) + n2o * (gwp.N2O ?? 0);
}
```

### 9.3 Scope 2
```ts
function calcScope2Row(row, gridFactorCo2e: number): number {
  const ef = row.method === "market"
    ? (row.supplierFactorCo2e ?? 0)
    : gridFactorCo2e;            // location-based
  return row.quantity * ef;       // already CO2e
}
```

### 9.4 Scope 3
```ts
function calcScope3Row(row, efCo2e: number): number {
  return row.quantity * efCo2e;   // already CO2e
}
```

### 9.5 Where math runs
- Recompute `co2eKg` **on the server** every time a row is created/updated (in the Server Action), using `resolveFactor` (Section 6) + the selected GWP set. Persist the result.
- When a fiscal year's **GWP set** or a **factor override** changes, **recompute all affected rows** in that year/scope in a transaction.
- Subtotals/totals are computed by SQL `SUM(co2eKg)` grouped by scope.

### 9.6 Unit tests (required)
- Scope 1 diesel: known quantity → expected CO₂e for AR5 vs AR6 differ correctly.
- Fugitive HFC-134a: 10 kg × 1530 (AR6) = 15,300 kg CO₂e.
- Scope 2 location vs market.
- Scope 3 spend-based.
- Override beats global default beats system default.

---

## 10. UI / UX specification

### 10.1 Design language
Clean, calm, "spreadsheet-meets-LLM-app." Generous spacing, rounded corners (`rounded-xl`), soft shadows, the greenish-pastel palette below. Use shadcn/ui for all primitives.

### 10.2 Color tokens — greenish pastel (shadcn theme)
Hex reference:
```
--bg:        #F4FBF6   (app background, very light mint)
--surface:   #FFFFFF   (cards)
--surface-2: #FAFDFB
--muted:     #E6F2EA
--accent:    #C8E6D4
--primary:   #6FBF9A   (buttons / active)
--primary-fg:#0F2A20
--border:    #D9EAE0
--ring:      #9BD6B8
--fg:        #1E3A2F   (text)
--fg-muted:  #5B7A6C
--success:   #7FB89E
--warning:   #E2C275
--danger:    #E57373   (red-flag / destructive)
```
shadcn CSS variables (HSL) in `globals.css`:
```css
:root{
  --background:140 40% 97%;
  --foreground:152 32% 17%;
  --card:0 0% 100%;
  --card-foreground:152 32% 17%;
  --popover:0 0% 100%;
  --popover-foreground:152 32% 17%;
  --primary:152 38% 59%;
  --primary-foreground:152 50% 12%;
  --secondary:146 38% 92%;
  --secondary-foreground:152 32% 20%;
  --muted:146 33% 92%;
  --muted-foreground:152 16% 42%;
  --accent:150 40% 84%;
  --accent-foreground:152 32% 17%;
  --destructive:0 65% 67%;
  --destructive-foreground:0 0% 100%;
  --border:150 28% 88%;
  --input:150 28% 88%;
  --ring:150 45% 72%;
  --radius:0.75rem;
}
```
- Typography: system UI / Inter. Numbers right-aligned, tabular figures (`font-variant-numeric: tabular-nums`).
- Charts/KPI accents use the green ramp; **red-flag** states use `--danger`.

### 10.3 The editable emission table (core component)
Reusable `<EmissionTable scope={1|2|3}/>`. Behavior:
- Renders existing rows + **always one trailing "ghost row"** that is **semi-transparent** (`opacity-50`) and acts as the "add new" affordance.
- The ghost row's first cell is the **item dropdown** (fuel / energy type / Scope 3 category-item). When the user selects an item there:
  1. The ghost row becomes a real, fully-opaque row (created via Server Action with default/zero quantity).
  2. A **new** ghost row appears beneath it. (There is *always* exactly one ghost row at the bottom.)
- Editable cells: quantity, unit (where applicable), method/region/category as relevant, notes.
- Each real row shows its computed **CO₂e** (read-only, server-computed) and a **delete** (trash) action on hover.
- Inline validation (zod): quantity ≥ 0, required item, numeric.
- Auto-save on blur/change (debounced) via Server Action; show a subtle "saved" indicator.
- Footer row: **Subtotal CO₂e** for that scope (tonnes, 3 decimals).

Column sets:
- **Scope 1:** Subcategory · Fuel/Refrigerant · Quantity · Unit · Notes · CO₂e · ⋯
- **Scope 2:** Energy type · Method · Region/Supplier · Quantity (kWh) · Notes · CO₂e · ⋯
- **Scope 3:** Category · Item/Method · Quantity · Unit · Notes · CO₂e · ⋯

### 10.4 Per-scope controls (above the table)
- **GWP set** selector (shadcn `Select`) → updates `fiscal_year_scope_setting` and triggers recompute. Info tooltip per 5.5.
- **(Scope 2 only)** Method selector: Location-based / Market-based.
- **Manage factors for this year** button → opens a side `Sheet`/`Dialog` listing the resolved factors (fuel EFs / grid factors / Scope 3 factors) with editable fields that write to the per-year override tables. A **Reset to default** button per row clears the override.

### 10.5 Fiscal-year header
- Company name · Year · three KPI chips: **Scope 1 / Scope 2 / Scope 3** subtotals + **Total** (t CO₂e).
- **Export CSV** button (project-level).

### 10.6 Empty/loading/error states
- Empty project list → centered "Create your first project."
- Empty scope table → just the ghost row + a hint.
- Use shadcn `Skeleton` for loading; `Toast`/`Sonner` for save errors.

### 10.7 Accessibility
- All interactive cells keyboard-navigable; dropdowns are real comboboxes; numbers labelled; color is never the only signal (icons for red-flag).

---

## 11. Global Settings (Section route `/settings`)
Tabs:
1. **GWP Sets**
   - List system sets (AR4/AR5/AR6, read-only) and the user's custom sets.
   - **Create custom set:** name it, then enter GWP values per gas (prefill from a chosen base set, e.g., "start from AR6"). Save to `GwpSet` + `GwpValue`.
   - Edit/delete custom sets (block delete if a fiscal-year setting references it, or reassign to AR6 first).
2. **Default Emission Factors**
   - **Scope 1 fuels:** edit default EF_CO2/CH4/N2O per fuel (user-global defaults — Phase 2 if user-global table added; otherwise these are read-only previews of system seeds and editing happens per-fiscal-year).
   - **Scope 2 grid factors:** edit default kg CO₂e/kWh per region.
   - **Scope 3 factors:** browse/add factor library entries.
   - Clarify in UI: "These are *defaults*. You can override any of them per fiscal year inside each scope."
3. **Account** (Phase 2): change password, email verification status.

---

## 12. Export to CSV
- **Trigger:** "Export CSV" on the fiscal-year header / project view → `GET /api/export/[projectId]`.
- **Scope:** entire **project** (all fiscal years, all three scopes) flattened into one CSV. (Optional Phase 2: per-fiscal-year export.)
- **Auth:** verify the project belongs to the logged-in user.
- **Columns (match the Tableau flat view in 13.2):**
  `project_name, company_name, fiscal_year, scope, category_or_subcategory, item, method, quantity, unit, emission_factor_used, gwp_set, co2e_kg, co2e_tonnes, created_at`
- One row per emission record. Stream the response with `Content-Type: text/csv` and `Content-Disposition: attachment; filename="<company>-<projectId>.csv"`.
- Use a small CSV serializer (e.g., `papaparse` unparse) and escape commas/quotes/newlines.

---

## 13. Tableau integration (schema design only)
We do not build Tableau dashboards; we make MySQL Tableau-ready.

### 13.1 Connection
- Create a **read-only MySQL user** for Tableau (`SELECT` only, ideally restricted to the reporting view).
- Tableau connects via the MySQL connector to the reporting view.

### 13.2 Reporting view (denormalized, one row per record)
```sql
CREATE OR REPLACE VIEW v_emissions_flat AS
SELECT
  u.id                AS user_id,
  p.id                AS project_id,
  p.name              AS project_name,
  p.companyName       AS company_name,
  fy.year             AS fiscal_year,
  1                   AS scope,
  s1.subcategory      AS category_or_subcategory,
  s1.itemKey          AS item,
  NULL                AS method,
  s1.quantity         AS quantity,
  s1.unit             AS unit,
  s1.co2eKg           AS co2e_kg,
  s1.co2eKg/1000      AS co2e_tonnes,
  s1.createdAt        AS created_at
FROM Scope1Record s1
JOIN FiscalYear fy ON fy.id = s1.fiscalYearId
JOIN Project p     ON p.id  = fy.projectId
JOIN User u        ON u.id  = p.userId
UNION ALL
SELECT u.id, p.id, p.name, p.companyName, fy.year, 2,
       s2.energyType, s2.regionKey, s2.method, s2.quantity, s2.unit,
       s2.co2eKg, s2.co2eKg/1000, s2.createdAt
FROM Scope2Record s2
JOIN FiscalYear fy ON fy.id = s2.fiscalYearId
JOIN Project p ON p.id = fy.projectId JOIN User u ON u.id = p.userId
UNION ALL
SELECT u.id, p.id, p.name, p.companyName, fy.year, 3,
       CAST(s3.category AS CHAR), s3.itemKey, s3.method, s3.quantity, s3.unit,
       s3.co2eKg, s3.co2eKg/1000, s3.createdAt
FROM Scope3Record s3
JOIN FiscalYear fy ON fy.id = s3.fiscalYearId
JOIN Project p ON p.id = fy.projectId JOIN User u ON u.id = p.userId;
```
This single view powers: **dashboarding, KPI viz, trend analysis (year over year), red-flag alerts (e.g., scope subtotal > threshold or YoY jump), and business insights.**

---

## 14. Build phases (do in order; each has a Definition of Done)

### Phase 0 — Project setup
- Init Next.js (App Router, TS), Tailwind, shadcn/ui, Prisma, MySQL.
- `.env`: `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`.
- Prisma client singleton (`/lib/db.ts`). Run `prisma migrate dev`.
- **DoD:** app boots; DB connects; a shadcn `Button` renders with the green theme.

### Phase 1 — Auth (email + password)
- Auth.js Credentials provider; bcrypt hash on register; sessions (JWT).
- `/register`, `/login`, logout; protect `(app)` routes via middleware.
- **DoD:** can register, log in, see a protected page, log out. Wrong password rejected.

### Phase 2 — Projects + sidebar
- CRUD projects (owned by user). New Project modal (company name + name).
- Sidebar lists projects (newest first), with rename/delete.
- **DoD:** create/rename/delete projects; only own projects visible.

### Phase 3 — Fiscal years
- Auto-create current-year fiscal year when a project is created.
- Add/rename/delete fiscal years; sidebar shows them as expandable children.
- On creation, also create 3 `FiscalYearScopeSetting` rows (default GWP = AR6; Scope 2 method = location).
- **DoD:** new project shows current year child; can add 2015/2036; duplicate year blocked.

### Phase 4 — Reference data + seeds
- Implement `prisma/seed.ts` for Gases, GWP sets (AR4/AR5/AR6), Fuels + default EFs, Grid factors, Scope 3 factors (≥1 per category).
- **DoD:** `prisma db seed` populates all catalogs; AR6 GWP values match Section 8.2.

### Phase 5 — Calculation engine
- Implement `/lib/calc/*` + `resolveFactor` + unit tests (Section 9.6).
- **DoD:** all unit tests pass.

### Phase 6 — Scope 1 table
- `<EmissionTable scope={1}>` with ghost-row behavior, inline edit, auto-save, server recompute, subtotal.
- GWP selector + "Manage factors for this year" (fuel EF overrides).
- **DoD:** add diesel + generator rows; CO₂e correct; changing AR5↔AR6 updates totals; per-year EF override works and recomputes.

### Phase 7 — Scope 2 table
- Energy type, location/market method, region/supplier factor, grid-factor overrides.
- **DoD:** electricity in JAMALI computes correctly; switching method changes result; override works.

### Phase 8 — Scope 3 table
- All 15 categories selectable; method + factor-library item; per-year factor overrides.
- **DoD:** rows in ≥3 different categories compute; subtotal correct; factor override works.

### Phase 9 — Global Settings
- GWP set management (create/edit/delete custom; "start from AR6").
- Default factor browsing/editing per the model in Section 11.
- **DoD:** create a custom GWP set, select it in a fiscal year's Scope 1, totals reflect it.

### Phase 10 — CSV export
- `/api/export/[projectId]` streaming CSV per Section 12.
- **DoD:** downloaded CSV opens cleanly, columns match 13.2, totals reconcile with UI.

### Phase 11 — Tableau view + polish
- Create `v_emissions_flat` migration; read-only DB user.
- KPI chips, red-flag styling, empty/loading/error states, responsive layout, a11y pass.
- **DoD:** Tableau (or a manual `SELECT`) returns flattened rows; UI polished.

### Phase 12 — QA + deploy
- Run acceptance tests (Section 15). Fix. Deploy app + DB; configure connection pooling.
- **DoD:** all acceptance tests pass in a deployed environment.

---

## 15. Acceptance criteria (the app is "done" when all pass)
1. A new user can register, log in, and only sees their own data.
2. Creating a project auto-creates a fiscal year for the current year and opens Scope 1.
3. The sidebar behaves like an LLM app: projects expand to show fiscal-year children; active item highlighted.
4. Each scope table always shows exactly one semi-transparent ghost row; selecting an item in it creates a real row and spawns a fresh ghost row.
5. Scope 1 CO₂e is computed per gas using the selected GWP set; switching AR4/AR5/AR6 changes Scope 1 totals correctly; fugitive HFC-134a = kg × refrigerant GWP.
6. Scope 1 fuel→gas factors can be overridden per fiscal year; overrides win over defaults and trigger recompute.
7. Scope 2 supports location- and market-based methods with editable grid/supplier factors.
8. Scope 3 supports all 15 categories with spend/activity factors and per-year overrides.
9. GWP sets are selectable per scope per fiscal year; users can create custom GWP sets in Global Settings.
10. CSV export downloads a project's full, flattened results with correct columns and totals.
11. `v_emissions_flat` returns one row per record across all scopes for Tableau.
12. Theme is greenish pastel; numbers tabular; red-flag uses the danger color; basic a11y holds.
13. All calculation unit tests pass; deleting a project/fiscal year cascades cleanly.

---

## 16. Non-goals (MVP) / future work
- Team collaboration / sharing (single-owner only for now).
- Email verification, password reset, OAuth logins (Phase 2).
- In-app dashboards (Tableau handles analytics).
- Audit-grade certification / regulatory submission formatting.
- Bulk import (CSV/XLSX upload) of activity data (nice future feature).
- User-global custom default factors (MVP relies on system defaults + per-year overrides).
- Multi-currency normalization for spend-based Scope 3 (assume one currency per project for now; store the currency on the unit field).

---

## 17. Data-accuracy & sourcing checklist (before production)
- [ ] Replace every `[VERIFY]` factor with an authoritative value.
- [ ] GWP values cross-checked against the GHG Protocol GWP table / IPCC AR4/AR5/AR6.
- [ ] Indonesian grid factors sourced from the latest official MEMR / PLN publication for the relevant year(s).
- [ ] Scope 1 fuel factors derived from IPCC 2006 Guidelines (Vol. 2) with proper NCV, or DEFRA/local equivalents.
- [ ] Scope 3 factors sourced (spend-based EEIO; activity-based DEFRA/IPCC) and the source recorded in each factor's `source` field.
- [ ] Display a disclaimer that the tool aids estimation and is not certified reporting.
```

