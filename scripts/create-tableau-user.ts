/**
 * PROJECT-PLAN.md Section 13.1: a single, shared, read-only MySQL account for Tableau (or any
 * other BI tool), restricted to SELECT on v_emissions_flat only. Not tied to app user
 * registration — see BUILD-LOG.md Phase 11 for why a per-app-user MySQL account was considered
 * and explicitly rejected (no per-row filtering on the view, and it would require granting the
 * app's own runtime DB connection CREATE USER/GRANT privileges on every signup). Per-tenant
 * isolation is a known follow-up — see BUILD-LOG.md Phase 12 addendum.
 *
 * Password comes from TABLEAU_READER_PASSWORD in .env — set it once, this script keeps the live
 * MySQL password in sync with it on every run (idempotent toward whatever you put in .env, not
 * toward a fresh random value each time).
 *
 * Runs against ADMIN_DATABASE_URL, not DATABASE_URL — creating/altering a user and granting
 * privileges needs an account with CREATE USER/GRANT, which the app's own scoped runtime user
 * deliberately does not have.
 *
 * Usage: pnpm tableau:setup
 */
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { PrismaClient } from "../src/generated/prisma/client";

const USERNAME = "tableau_reader";
const DATABASE = "ghg_calc";
const VIEW = "v_emissions_flat";

const adminUrl = process.env.ADMIN_DATABASE_URL;
if (!adminUrl) {
  throw new Error("Set ADMIN_DATABASE_URL in .env (a root/admin connection) before running this.");
}

const adapter = new PrismaMariaDb(adminUrl);
const db = new PrismaClient({ adapter });

async function main() {
  const password = process.env.TABLEAU_READER_PASSWORD;
  if (!password) {
    throw new Error(
      "Set TABLEAU_READER_PASSWORD in .env before running this script (a constant password " +
        "you choose, not generated).",
    );
  }

  const existing = await db.$queryRawUnsafe<{ count: bigint }[]>(
    "SELECT COUNT(*) AS count FROM mysql.user WHERE User = ? AND Host = '%'",
    USERNAME,
  );
  const alreadyExisted = Number(existing[0].count) > 0;

  // The password is whatever the operator put in .env, not user input from a web request — safe
  // to interpolate directly. MySQL's CREATE/ALTER USER don't support placeholder binding for
  // IDENTIFIED BY via this driver.
  if (alreadyExisted) {
    await db.$executeRawUnsafe(`ALTER USER '${USERNAME}'@'%' IDENTIFIED BY '${password}'`);
  } else {
    await db.$executeRawUnsafe(`CREATE USER '${USERNAME}'@'%' IDENTIFIED BY '${password}'`);
  }
  await db.$executeRawUnsafe(`GRANT SELECT ON \`${DATABASE}\`.\`${VIEW}\` TO '${USERNAME}'@'%'`);
  await db.$executeRawUnsafe("FLUSH PRIVILEGES");

  console.log(
    `MySQL user '${USERNAME}'@'%' is granted SELECT on ${DATABASE}.${VIEW}, password set to ` +
      "match TABLEAU_READER_PASSWORD.",
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
