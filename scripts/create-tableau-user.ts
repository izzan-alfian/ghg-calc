/**
 * PROJECT-PLAN.md Section 13.1: a single, shared, read-only MySQL account for Tableau (or any
 * other BI tool), restricted to SELECT on v_emissions_flat only. Not tied to app user
 * registration — see BUILD-LOG.md Phase 11 for why a per-app-user MySQL account was considered
 * and explicitly rejected (no per-row filtering on the view, and it would require granting the
 * app's own runtime DB connection CREATE USER/GRANT privileges on every signup).
 *
 * Idempotent: safe to re-run. Re-running does NOT rotate the password for an existing user —
 * to rotate, `DROP USER 'tableau_reader'@'%';` first, then re-run this script.
 *
 * Usage: pnpm tableau:setup
 */
import "dotenv/config";
import crypto from "node:crypto";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { PrismaClient } from "../src/generated/prisma/client";

const USERNAME = "tableau_reader";
const DATABASE = "ghg_calc";
const VIEW = "v_emissions_flat";

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const db = new PrismaClient({ adapter });

async function main() {
  const existing = await db.$queryRawUnsafe<{ count: bigint }[]>(
    "SELECT COUNT(*) AS count FROM mysql.user WHERE User = ? AND Host = '%'",
    USERNAME,
  );
  const alreadyExisted = Number(existing[0].count) > 0;

  // crypto.randomBytes(...).toString("base64url") only ever produces [A-Za-z0-9_-], which is
  // safe to interpolate directly — MySQL's CREATE USER doesn't support placeholder binding for
  // IDENTIFIED BY via this driver, and the password is generated here, not user input.
  const password = crypto.randomBytes(18).toString("base64url");

  await db.$executeRawUnsafe(
    `CREATE USER IF NOT EXISTS '${USERNAME}'@'%' IDENTIFIED BY '${password}'`,
  );
  await db.$executeRawUnsafe(`GRANT SELECT ON \`${DATABASE}\`.\`${VIEW}\` TO '${USERNAME}'@'%'`);
  await db.$executeRawUnsafe("FLUSH PRIVILEGES");

  console.log(`MySQL user '${USERNAME}'@'%' is granted SELECT on ${DATABASE}.${VIEW}.`);
  if (alreadyExisted) {
    console.log(
      "This user already existed — its password was NOT changed. Drop and re-run this " +
        "script if you need a new password.",
    );
  } else {
    console.log(`Password (shown once, not stored anywhere): ${password}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
