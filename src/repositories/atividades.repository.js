const pool = require('../config/db');

exports.criar = async ({ titulo, descricao, capacidade, eventoId, dataAtividade, horarioInicio, horarioFim }) => {
  const { rows } = await pool.query([
    'INSERT INTO Atividades (titulo, descricao, capacidade, "Evento_ID", "dataAtividade", "horarioInicio", "horarioFim")',
    'VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *;'
  ].join('\n'), [titulo, descricao || '', capacidade, eventoId, dataAtividade ?? null, horarioInicio ?? null, horarioFim ?? null]);
  return rows[0];
};

exports.listarPorEvento = async (eventoId) => {
  const { rows } = await pool.query('SELECT * FROM Atividades WHERE "Evento_ID" = $1 ORDER BY "codAtv" ASC;', [eventoId]);
  return rows;
};

exports.buscarPorId = async (codAtv) => {
  const { rows } = await pool.query('SELECT * FROM Atividades WHERE "codAtv" = $1;', [codAtv]);
  return rows[0] || null;
};

exports.atualizar = async (codAtv, dados) => {
  const { rows } = await pool.query([
    'UPDATE Atividades',
    'SET titulo = COALESCE($2, titulo), descricao = COALESCE($3, descricao), capacidade = COALESCE($4, capacidade),',
    '    "dataAtividade" = COALESCE($5, "dataAtividade"), "horarioInicio" = COALESCE($6, "horarioInicio"), "horarioFim" = COALESCE($7, "horarioFim")',
    'WHERE "codAtv" = $1 RETURNING *;'
  ].join('\n'), [codAtv, dados.titulo ?? null, dados.descricao ?? null, dados.capacidade ?? null, dados.dataAtividade ?? null, dados.horarioInicio ?? null, dados.horarioFim ?? null]);
  return rows[0] || null;
};

exports.possuiDependencias = async (codAtv) => {
  const { rows } = await pool.query(
    'SELECT (EXISTS (SELECT 1 FROM atividade_presenca WHERE "codAtv" = $1) OR EXISTS (SELECT 1 FROM Certificado WHERE "codAtv" = $1)) AS bloqueado;',
    [codAtv]
  );
  return Boolean(rows[0] && rows[0].bloqueado);
};

exports.excluir = async (codAtv) => {
  const { rowCount } = await pool.query('DELETE FROM Atividades WHERE "codAtv" = $1;', [codAtv]);
  return rowCount > 0;
};
