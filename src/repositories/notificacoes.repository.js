const pool = require('../config/db');

exports.criarParaUsuarios = async ({ usuarioIds, eventoId = null, tipo, titulo, mensagem }) => {
  if (!Array.isArray(usuarioIds) || usuarioIds.length === 0) return [];
  const uniqueIds = Array.from(new Set(usuarioIds.map(Number).filter(Boolean)));
  if (uniqueIds.length === 0) return [];
  const { rows } = await pool.query([
    'INSERT INTO notificacoes ("Usuario_ID", "Evento_ID", tipo, titulo, mensagem)',
    'SELECT uid, $2, $3, $4, $5 FROM UNNEST($1::int[]) AS uid RETURNING *;'
  ].join('\n'), [uniqueIds, eventoId, tipo, titulo, mensagem]);
  return rows;
};

exports.listarDoUsuario = async (usuarioId, apenasNaoLidas = false) => {
  const { rows } = await pool.query(
    'SELECT * FROM notificacoes WHERE "Usuario_ID" = $1' + (apenasNaoLidas ? ' AND lida = false' : '') + ' ORDER BY "createdAt" DESC, id DESC;',
    [usuarioId]
  );
  return rows;
};

exports.buscarPorId = async (id, usuarioId) => {
  const { rows } = await pool.query('SELECT * FROM notificacoes WHERE id = $1 AND "Usuario_ID" = $2;', [id, usuarioId]);
  return rows[0] || null;
};

exports.marcarLida = async (id, usuarioId) => {
  const { rows } = await pool.query('UPDATE notificacoes SET lida = true WHERE id = $1 AND "Usuario_ID" = $2 RETURNING *;', [id, usuarioId]);
  return rows[0] || null;
};

exports.marcarTodasLidas = async (usuarioId) => {
  const { rowCount } = await pool.query('UPDATE notificacoes SET lida = true WHERE "Usuario_ID" = $1 AND lida = false;', [usuarioId]);
  return rowCount;
};

exports.excluir = async (id, usuarioId) => {
  const { rowCount } = await pool.query('DELETE FROM notificacoes WHERE id = $1 AND "Usuario_ID" = $2;', [id, usuarioId]);
  return rowCount > 0;
};

exports.obterPreferencias = async (usuarioId) => {
  const { rows } = await pool.query('SELECT * FROM preferencias_notificacao WHERE "Usuario_ID" = $1;', [usuarioId]);
  return rows[0] || { Usuario_ID: usuarioId, email: true, sistema: true, alteracaoEvento: true };
};

exports.salvarPreferencias = async (usuarioId, { email, sistema, alteracaoEvento }) => {
  const atual = await exports.obterPreferencias(usuarioId);
  const { rows } = await pool.query([
    'INSERT INTO preferencias_notificacao ("Usuario_ID", email, sistema, "alteracaoEvento", "updatedAt")',
    'VALUES ($1, $2, $3, $4, NOW())',
    'ON CONFLICT ("Usuario_ID") DO UPDATE SET email = EXCLUDED.email, sistema = EXCLUDED.sistema, "alteracaoEvento" = EXCLUDED."alteracaoEvento", "updatedAt" = NOW()',
    'RETURNING *;'
  ].join('\n'), [
    usuarioId,
    email !== undefined ? Boolean(email) : Boolean(atual.email),
    sistema !== undefined ? Boolean(sistema) : Boolean(atual.sistema),
    alteracaoEvento !== undefined ? Boolean(alteracaoEvento) : Boolean(atual.alteracaoEvento)
  ]);
  return rows[0];
};
