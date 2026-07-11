// Postgres storage (via Neon) for appointments, partner inquiries, and
// newsletter signups.
//
// Why Postgres/Neon instead of the SQLite file this started with: SQLite
// lived on the server's own disk, which free hosts like Render wipe on
// every redeploy or restart. Neon's free tier is a real Postgres database
// that lives outside your app's disk entirely, so your data survives
// redeploys, restarts, and moving to a different host later.
//
// Set DATABASE_URL in your .env file to the connection string Neon gives
// you when you create a project — see server/README.md for the walkthrough.

const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.warn(
    'Warning: DATABASE_URL is not set in .env — the server will not be able to reach your database. See server/README.md.'
  );
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // required by Neon and most managed Postgres hosts
});

// Creates the three tables if they don't already exist. Safe to run every
// time the server starts — it won't touch tables/data that already exist.
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS appointments (
      id            SERIAL PRIMARY KEY,
      name          TEXT NOT NULL,
      organization  TEXT NOT NULL,
      email         TEXT NOT NULL,
      phone         TEXT NOT NULL,
      interest      TEXT NOT NULL,
      date          TEXT NOT NULL,
      time_slot     TEXT NOT NULL,
      message       TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'pending',
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS partner_inquiries (
      id                SERIAL PRIMARY KEY,
      name              TEXT NOT NULL,
      organization      TEXT NOT NULL,
      email             TEXT NOT NULL,
      partnership_type  TEXT NOT NULL,
      message           TEXT NOT NULL,
      status            TEXT NOT NULL DEFAULT 'new',
      created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id             SERIAL PRIMARY KEY,
      email          TEXT NOT NULL UNIQUE,
      subscribed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

module.exports = { pool, initDb };
