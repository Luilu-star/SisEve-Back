const pool = require('../config/db');

exports.invalidarVerificacoesAnteriores = async (email) => {
  await pool.query('DELETE FROM email_verifications WHERE LOWER(email) = LOWER($1) AND "verifiedAt" IS NULL;', [email]);
};

exports.criarVerificacaoEmail = async ({ email, otpHash, expiresAt }) => {
  const { rows } = await pool.query(
    'INSERT INTO email_verifications (email, "otpHash", "expiresAt") VALUES (LOWER($1), $2, $3) RETURNING id, email, "expiresAt";',
    [email, otpHash, expiresAt]
  );
  return rows[0];
};

exports.buscarUltimaVerificacaoEmail = async (email) => {
  const { rows } = await pool.query(
    'SELECT * FROM email_verifications WHERE LOWER(email) = LOWER($1) ORDER BY id DESC LIMIT 1;',
    [email]
  );
  return rows[0] || null;
};

exports.incrementarTentativaEmail = async (id) => {
  await pool.query('UPDATE email_verifications SET attempts = attempts + 1 WHERE id = $1;', [id]);
};

exports.marcarEmailVerificado = async (id) => {
  await pool.query('UPDATE email_verifications SET "verifiedAt" = NOW() WHERE id = $1;', [id]);
};

exports.emailFoiVerificadoRecentemente = async (email) => {
  const { rows } = await pool.query([
    'SELECT id FROM email_verifications',
    'WHERE LOWER(email) = LOWER($1) AND "verifiedAt" IS NOT NULL AND "verifiedAt" > NOW() - INTERVAL \'30 minutes\'',
    'ORDER BY id DESC LIMIT 1;'
  ].join('\n'), [email]);
  return Boolean(rows[0]);
};

exports.invalidarResetsAnteriores = async (email) => {
  await pool.query('UPDATE password_resets SET "usedAt" = NOW() WHERE LOWER(email) = LOWER($1) AND "usedAt" IS NULL;', [email]);
};

exports.criarResetSenha = async ({ usuarioId, email, otpHash, expiresAt }) => {
  const { rows } = await pool.query(
    'INSERT INTO password_resets ("Usuario_ID", email, "otpHash", "expiresAt") VALUES ($1, LOWER($2), $3, $4) RETURNING id;',
    [usuarioId, email, otpHash, expiresAt]
  );
  return rows[0];
};

exports.buscarUltimoReset = async (email) => {
  const { rows } = await pool.query(
    'SELECT * FROM password_resets WHERE LOWER(email) = LOWER($1) AND "usedAt" IS NULL ORDER BY id DESC LIMIT 1;',
    [email]
  );
  return rows[0] || null;
};

exports.incrementarTentativaReset = async (id) => {
  await pool.query('UPDATE password_resets SET attempts = attempts + 1 WHERE id = $1;', [id]);
};

exports.marcarResetUsado = async (id) => {
  await pool.query('UPDATE password_resets SET "usedAt" = NOW() WHERE id = $1;', [id]);
};
