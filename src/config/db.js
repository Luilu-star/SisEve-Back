require('dotenv').config();
const { Pool } = require('pg');

const connStr = process.env.DATABASE_URL || '';
const isLocal = connStr.includes('localhost') || connStr.includes('127.0.0.1');
const useSsl =
  process.env.DATABASE_SSL === 'true' ||
  (!isLocal && process.env.DATABASE_SSL !== 'false' && connStr.length > 0);

const pool = new Pool({
  connectionString: connStr,
  max: Number(process.env.PG_POOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ...(useSsl ? { ssl: { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === 'true' } } : {})
});

pool.on('error', (err) => {
  console.error('[ERRO POOL PG]:', err.message);
});

module.exports = pool;
