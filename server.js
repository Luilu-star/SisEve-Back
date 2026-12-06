require('dotenv').config();

const requiredEnv = ['DATABASE_URL', 'JWT_SECRET'];
const missingEnv = requiredEnv.filter((key) => !process.env[key]);
if (missingEnv.length > 0) {
  console.error('[ERRO] Variaveis obrigatorias ausentes no .env: ' + missingEnv.join(', '));
  process.exit(1);
}

const app = require('./app');
const pool = require('./src/config/db');
const { setDbReady } = require('./src/helpers/healthState');

const PORT = process.env.PORT || 3000;
let server;

async function start() {
  try {
    await pool.query('SELECT 1');
    setDbReady(true);
    console.log('[BANCO] Conectado ao PostgreSQL com sucesso.');
  } catch (err) {
    setDbReady(false);
    console.error('[ERRO] Falha na conexao inicial com PostgreSQL: ' + err.message);
    process.exit(1);
  }

  server = app.listen(PORT, () => {
    console.log('[API] SisEve-Back rodando na porta ' + PORT);
  });
}

function shutdown(signal) {
  console.log('[API] Encerrando servidor (' + signal + ')...');
  if (!server) return process.exit(0);
  server.close(async () => {
    try { await pool.end(); } catch {}
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
start();
