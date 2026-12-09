const pool = require('../config/db');
const { STATUS_INSCRICAO } = require('../constants/inscricaoStatus');

exports.contarConfirmadas = async (eventoId, client = pool) => {
  const { rows } = await client.query(
    'SELECT COUNT(*)::int AS total FROM Inscricao WHERE "Evento_ID" = $1 AND "statusInsc" = $2',
    [eventoId, STATUS_INSCRICAO.CONFIRMADA]
  );
  return rows[0].total;
};

exports.contarInscritosAtividade = async (codAtv, client = pool) => {
  const { rows } = await client.query([
    'SELECT COUNT(*)::int AS total FROM inscricao_atividades ia',
    'JOIN Inscricao i ON i."codInsc" = ia."codInsc"',
    'WHERE ia."codAtv" = $1 AND i."statusInsc" = $2;'
  ].join('\n'), [codAtv, STATUS_INSCRICAO.CONFIRMADA]);
  return rows[0].total;
};

exports.buscarInscricaoAtiva = async (usuarioId, eventoId, client = pool) => {
  const { rows } = await client.query(
    'SELECT * FROM Inscricao WHERE "Usuario_ID" = $1 AND "Evento_ID" = $2 AND "statusInsc" IN (1, 2)',
    [usuarioId, eventoId]
  );
  return rows[0] || null;
};

exports.criar = async ({ usuarioId, eventoId, statusInsc }, client = pool) => {
  const { rows } = await client.query(
    'INSERT INTO Inscricao ("dataInsc", "statusInsc", "Usuario_ID", "Evento_ID") VALUES ($1, $2, $3, $4) RETURNING *;',
    [new Date().toISOString(), statusInsc, usuarioId, eventoId]
  );
  return rows[0];
};

exports.vincularAtividade = async (codInsc, codAtv, client = pool) => {
  await client.query(
    'INSERT INTO inscricao_atividades ("codInsc", "codAtv") VALUES ($1, $2) ON CONFLICT ("codInsc", "codAtv") DO NOTHING;',
    [codInsc, codAtv]
  );
};

exports.desvincularAtividade = async (codInsc, codAtv) => {
  const { rowCount } = await pool.query('DELETE FROM inscricao_atividades WHERE "codInsc" = $1 AND "codAtv" = $2;', [codInsc, codAtv]);
  return rowCount > 0;
};

exports.listarAtividadesDaInscricao = async (codInsc, client = pool) => {
  const { rows } = await client.query(
    'SELECT a.* FROM inscricao_atividades ia JOIN Atividades a ON a."codAtv" = ia."codAtv" WHERE ia."codInsc" = $1;',
    [codInsc]
  );
  return rows;
};

exports.buscarPorId = async (codInsc, client = pool) => {
  const { rows } = await client.query('SELECT * FROM Inscricao WHERE "codInsc" = $1', [codInsc]);
  return rows[0] || null;
};

exports.atualizarStatus = async (codInsc, statusInsc, client = pool) => {
  const { rows } = await client.query('UPDATE Inscricao SET "statusInsc" = $2 WHERE "codInsc" = $1 RETURNING *', [codInsc, statusInsc]);
  return rows[0] || null;
};

exports.cancelarTodasDoEvento = async (eventoId, client = pool) => {
  const { rows } = await client.query(
    'UPDATE Inscricao SET "statusInsc" = $2 WHERE "Evento_ID" = $1 AND "statusInsc" IN (1, 2) RETURNING "codInsc", "Usuario_ID";',
    [eventoId, STATUS_INSCRICAO.CANCELADA]
  );
  return rows;
};

exports.obterPrimeiroFilaBloqueado = async (eventoId, client = pool) => {
  const { rows } = await client.query(
    'SELECT * FROM Inscricao WHERE "Evento_ID" = $1 AND "statusInsc" = $2 ORDER BY "codInsc" ASC LIMIT 1 FOR UPDATE SKIP LOCKED;',
    [eventoId, STATUS_INSCRICAO.FILA_ESPERA]
  );
  return rows[0] || null;
};

exports.listarPorUsuario = async (usuarioId) => {
  const { rows } = await pool.query([
    'SELECT i."codInsc", i."dataInsc", i."statusInsc", i."Usuario_ID" AS "usuarioId",',
    '       e.id AS evento_id, e.nome AS evento_nome, e.categoria, e.data, e.horario, e.local, e."statusEvent",',
    '       CASE WHEN i."statusInsc" = 2 THEN (',
    '         SELECT COUNT(*)::int FROM Inscricao f WHERE f."Evento_ID" = i."Evento_ID" AND f."statusInsc" = 2 AND f."codInsc" <= i."codInsc"',
    '       ) ELSE NULL END AS posicao',
    'FROM Inscricao i JOIN Evento e ON i."Evento_ID" = e.id',
    'WHERE i."Usuario_ID" = $1 AND i."statusInsc" != 3 ORDER BY i."codInsc" DESC;'
  ].join('\n'), [usuarioId]);
  return rows;
};



exports.listarPorEvento = async (eventoId) => {
  const { rows } = await pool.query([
    'SELECT',
    '  i."codInsc",',
    '  i."dataInsc",',
    '  i."statusInsc",',
    '  i."Evento_ID" AS evento_id,',
    '  i."Usuario_ID" AS usuario_id,',
    '  u.nome,',
    '  u.email,',
    '  tu."desc",',
    '  tu."key",',
    '  COALESCE((',
    '    SELECT json_agg(',
    '      json_build_object(',
    '        \'codAtv\', a."codAtv",',
    '        \'titulo\', a.titulo,',
    '        \'descricao\', a.descricao,',
    '        \'capacidade\', a.capacidade,',
    '        \'eventoId\', a."Evento_ID",',
    '        \'dataAtividade\', a."dataAtividade",',
    '        \'horarioInicio\', a."horarioInicio",',
    '        \'horarioFim\', a."horarioFim"',
    '      )',
    '    )',
    '    FROM inscricao_atividades ia',
    '    INNER JOIN Atividades a ON a."codAtv" = ia."codAtv"',
    '    WHERE ia."codInsc" = i."codInsc"',
    '  ), \'[]\'::json) AS atividades',
    'FROM Inscricao i',
    'JOIN Usuarios u ON i."Usuario_ID" = u.id',
    'LEFT JOIN tipo_usuario tu ON tu."Usuario_ID" = u.id',
    'WHERE i."Evento_ID" = $1',
    'ORDER BY i."statusInsc" ASC, i."codInsc" ASC;'
  ].join('\n'), [eventoId]);

  return rows;
};


exports.possuiVinculoAtividade = async (usuarioId, eventoId, codAtv) => {
  const { rows } = await pool.query(
    `
      SELECT EXISTS (
        SELECT 1
        FROM Inscricao i
        INNER JOIN inscricao_atividades ia
          ON ia."codInsc" = i."codInsc"
        WHERE i."Usuario_ID" = $1
          AND i."Evento_ID" = $2
          AND i."codInsc" = ia."codInsc"
          AND i."statusInsc" = $3
          AND ia."codAtv" = $4
      ) AS vinculado;
    `,
    [usuarioId, eventoId, STATUS_INSCRICAO.CONFIRMADA, codAtv]
  );

  return rows[0].vinculado;
};

exports.listarUsuariosAtivosPorEvento = async (eventoId, client = pool) => {
  const { rows } = await client.query(
    'SELECT DISTINCT "Usuario_ID" AS usuario_id FROM Inscricao WHERE "Evento_ID" = $1 AND "statusInsc" IN (1, 2);',
    [eventoId]
  );
  return rows.map((r) => r.usuario_id);
};
