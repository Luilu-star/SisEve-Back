require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const pool = require('../config/db');

async function runMigrations() {
  const migrationsDir = path.join(__dirname, '..', '..', 'migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  await pool.query([
    'CREATE TABLE IF NOT EXISTS schema_migrations (',
    '  filename VARCHAR(255) PRIMARY KEY,',
    '  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()',
    ');'
  ].join('\n'));

  const appliedRes = await pool.query('SELECT filename FROM schema_migrations;');
  const applied = new Set(appliedRes.rows.map((r) => r.filename));

  for (const file of files) {
    if (applied.has(file)) {
      console.log('[MIGRATE] Ignorando ja aplicada: ' + file);
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1);', [file]);
      await client.query('COMMIT');
      console.log('[MIGRATE] Aplicada com sucesso: ' + file);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('[MIGRATE] Erro em ' + file + ':', err.message);
      throw err;
    } finally {
      client.release();
    }
  }
}

runMigrations()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async () => {
    await pool.end();
    process.exit(1);
  });
