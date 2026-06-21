/**
 * Creates the scoped, least-privilege MySQL user the app itself should connect as at runtime
 * (and for migrations) — everything on the `ghg_calc` schema, nothing on `mysql.*`, no other
 * database, no GRANT OPTION. Run this once per environment with root/admin credentials, then
 * put the resulting connection string in DATABASE_URL instead of using root directly.
 *
 * Runs against ADMIN_DATABASE_URL, not DATABASE_URL — it can't bootstrap itself with the very
 * user it's creating, and once DATABASE_URL is switched to the scoped ghg_app user, it no
 * longer has CREATE USER/GRANT privileges anyway.
 *
 * Idempotent: safe to re-run. Re-running does NOT rotate the password for an existing user —
 * to rotate, `DROP USER 'ghg_app'@'%';` first, then re-run this script.
 *
 * Usage: pnpm app-user:setup
 */
import "dotenv/config";
import crypto from "node:crypto";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { PrismaClient } from "../src/generated/prisma/client";

const USERNAME = "ghg_app";
const DATABASE = "ghg_calc";

const adminUrl = process.env.ADMIN_DATABASE_URL;
if (!adminUrl) {
  throw new Error("Set ADMIN_DATABASE_URL in .env (a root/admin connection) before running this.");
}

const adapter = new PrismaMariaDb(adminUrl);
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
  await db.$executeRawUnsafe(`GRANT ALL PRIVILEGES ON \`${DATABASE}\`.* TO '${USERNAME}'@'%'`);
  await db.$executeRawUnsafe("FLUSH PRIVILEGES");

  console.log(`MySQL user '${USERNAME}'@'%' has full privileges on ${DATABASE}.* only.`);
  if (alreadyExisted) {
    console.log(
      "This user already existed — its password was NOT changed. Drop and re-run this " +
        "script if you need a new password.",
    );
  } else {
    console.log(`Password (shown once, not stored anywhere): ${password}`);
    console.log(
      `Update DATABASE_URL to: mysql://${USERNAME}:<password>@<host>:3306/${DATABASE}` +
        "?allowPublicKeyRetrieval=true",
    );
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
