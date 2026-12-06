const pool = require('../config/db');

exports.criarSessao = async ({ id, usuarioId, refreshTokenHash, userAgent, ip, expiresAt }) => {
  const { rows } = await pool.query([
    'INSERT INTO user_sessions (id, "Usuario_ID", "refreshTokenHash", "userAgent", ip, "expiresAt")',
    'VALUES ($1, $2, $3, $4, $5, $6)',
    'RETURNING id, "Usuario_ID", "userAgent", ip, "expiresAt", "createdAt", "lastUsedAt";'
  ].join('\n'), [id, usuarioId, refreshTokenHash, userAgent || 'Navegador', ip || '', expiresAt]);
  return rows[0];
};

exports.buscarAtivaPorId = async (id) => {
  const { rows } = await pool.query('SELECT * FROM user_sessions WHERE id = $1;', [id]);
  return rows[0] || null;
};

exports.buscarPorRefreshHash = async (refreshTokenHash) => {
  const { rows } = await pool.query('SELECT * FROM user_sessions WHERE "refreshTokenHash" = $1;', [refreshTokenHash]);
  return rows[0] || null;
};

exports.rotacionarRefreshToken = async (id, novoHash, novoExpiresAt) => {
  const { rows } = await pool.query([
    'UPDATE user_sessions SET "refreshTokenHash" = $2, "expiresAt" = $3, "lastUsedAt" = NOW()',
    'WHERE id = $1 AND "revokedAt" IS NULL RETURNING *;'
  ].join('\n'), [id, novoHash, novoExpiresAt]);
  return rows[0] || null;
};

exports.listarPorUsuario = async (usuarioId) => {
  const { rows } = await pool.query([
    'SELECT id, "userAgent", ip, "expiresAt", "createdAt", "lastUsedAt"',
    'FROM user_sessions WHERE "Usuario_ID" = $1 AND "revokedAt" IS NULL AND "expiresAt" > NOW()',
    'ORDER BY "lastUsedAt" DESC;'
  ].join('\n'), [usuarioId]);
  return rows;
};

exports.revogarSessao = async (id, usuarioId) => {
  const { rowCount } = await pool.query(
    'UPDATE user_sessions SET "revokedAt" = NOW() WHERE id = $1 AND "Usuario_ID" = $2 AND "revokedAt" IS NULL;',
    [id, usuarioId]
  );
  return rowCount > 0;
};

exports.revogarTodasDoUsuario = async (usuarioId, excetoSessaoId = null) => {
  if (excetoSessaoId) {
    await pool.query('UPDATE user_sessions SET "revokedAt" = NOW() WHERE "Usuario_ID" = $1 AND id <> $2 AND "revokedAt" IS NULL;', [usuarioId, excetoSessaoId]);
  } else {
    await pool.query('UPDATE user_sessions SET "revokedAt" = NOW() WHERE "Usuario_ID" = $1 AND "revokedAt" IS NULL;', [usuarioId]);
  }
};
