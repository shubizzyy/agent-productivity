const SCHEMA = `
CREATE TABLE IF NOT EXISTS agents (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  off_day INT NOT NULL CHECK (off_day BETWEEN 0 AND 6),
  start_date TEXT NOT NULL,
  end_date TEXT,
  demo BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  agent_id INT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  report_date TEXT NOT NULL,
  closed INT, drafted INT, approved INT, approved_not_sent INT, not_approved INT,
  sent INT NOT NULL CHECK (sent >= 0),
  extra_status TEXT NOT NULL DEFAULT 'pending' CHECK (extra_status IN ('pending','approved','rejected')),
  UNIQUE (agent_id, report_date)
);
CREATE TABLE IF NOT EXISTS makeups (
  id SERIAL PRIMARY KEY,
  agent_id INT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  shift_date TEXT NOT NULL,
  work_date TEXT,
  emails INT NOT NULL CHECK (emails > 0),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','submitted','approved','rejected'))
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_makeup ON makeups (agent_id, shift_date) WHERE status IN ('requested','submitted');
`;

async function connect() {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
    // The lock stops two cold starts from creating the tables at once
    await pool.query(`BEGIN; SELECT pg_advisory_xact_lock(7302026); ${SCHEMA} COMMIT;`);
    return pool;
  }
  if (process.env.VERCEL) throw new Error('DATABASE_URL is not set. Connect a Postgres database to this project.');
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite(process.env.PGLITE_DIR || './.data');
  await db.exec(SCHEMA);
  return db;
}

export async function query(sql, params = []) {
  globalThis.__db ??= connect().catch((e) => { globalThis.__db = null; throw e; });
  return (await (await globalThis.__db).query(sql, params)).rows;
}
