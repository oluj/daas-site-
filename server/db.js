// Postgres storage (via Neon) for appointments, partner inquiries, and
// newsletter signups.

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
