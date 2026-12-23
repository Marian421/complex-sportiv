// Runs once: migrate a template database, then copy it for every Jest worker,
// so test files can run at the same time without seeing each other's rows.
const { execFileSync } = require("child_process");
const { Client } = require("pg");

const base =
  process.env.TEST_DATABASE_URL || "postgres://app:app@localhost:5433/postgres";
const urlFor = (db) => Object.assign(new URL(base), { pathname: db }).href;

module.exports = async ({ maxWorkers }) => {
  const admin = new Client({ connectionString: base });
  await admin.connect().catch((err) => {
    throw new Error(
      `No test database (${err.code}). Start it: docker compose up -d postgres`,
    );
  });
  const recreate = async (db, template = "template1") => {
    await admin.query(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${db} TEMPLATE ${template}`);
  };
  await recreate("cs_test");
  execFileSync("npx", ["node-pg-migrate", "up", "--no-verbose"], {
    env: { ...process.env, DATABASE_URL: urlFor("cs_test") },
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let i = 1; i <= maxWorkers; i++)
    await recreate(`cs_test_${i}`, "cs_test");
  await admin.end();
};
module.exports.urlFor = urlFor;
