const pool = require('../config/db');

exports.criarChamado = async ({ usuarioId, categoria, assunto, descricao }) => {
  const { rows } = await pool.query([
    'INSERT INTO suporte_chamados ("Usuario_ID", categoria, assunto, descricao, status)',
    'VALUES ($1, $2, $3, $4, \'aberto\') RETURNING *;'
  ].join('\n'), [usuarioId, categoria, assunto, descricao]);
  return rows[0];
};

exports.listarMeus = async (usuarioId) => {
  const { rows } = await pool.query(
    'SELECT * FROM suporte_chamados WHERE "Usuario_ID" = $1 ORDER BY "createdAt" DESC, id DESC;',
    [usuarioId]
  );
  return rows;
};
