
const pool = require('../config/db');


exports.registrarPresenca = async ({
  usuarioId,
  eventoId,
  codAtv,
  etapa,
  isPresente,
  updatedBy
}) => {
  const etapaFinal = etapa || 'Geral';
  const atividadeId = codAtv ?? null;

  const query = atividadeId === null
    ? `
      INSERT INTO atividade_presenca
        ("Usuario_ID", "Evento_ID", "codAtv", "etapa", "isPresente", "updatedBy", "updatedAt")
      VALUES ($1, $2, NULL, $3, $4, $5, NOW())
      ON CONFLICT ("Usuario_ID", "Evento_ID", "etapa")
      WHERE "codAtv" IS NULL
      DO UPDATE SET
        "isPresente" = EXCLUDED."isPresente",
        "updatedBy" = EXCLUDED."updatedBy",
        "updatedAt" = NOW()
      RETURNING *;
    `
    : `
      INSERT INTO atividade_presenca
        ("Usuario_ID", "Evento_ID", "codAtv", "etapa", "isPresente", "updatedBy", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      ON CONFLICT ("Usuario_ID", "Evento_ID", "codAtv", "etapa")
      WHERE "codAtv" IS NOT NULL
      DO UPDATE SET
        "isPresente" = EXCLUDED."isPresente",
        "updatedBy" = EXCLUDED."updatedBy",
        "updatedAt" = NOW()
      RETURNING *;
    `;

  const params = atividadeId === null
    ? [
        usuarioId,
        eventoId,
        etapaFinal,
        Boolean(isPresente),
        updatedBy || null
      ]
    : [
        usuarioId,
        eventoId,
        atividadeId,
        etapaFinal,
        Boolean(isPresente),
        updatedBy || null
      ];

  const { rows } = await pool.query(query, params);

  return rows[0];
};


exports.buscarPorId = async (id) => {
  const { rows } = await pool.query(
    'SELECT * FROM atividade_presenca WHERE id = $1;',
    [id]
  );

  return rows[0] || null;
};

exports.atualizarPorId = async (
  id,
  { isPresente, etapa, updatedBy }
) => {
  const { rows } = await pool.query([
    'UPDATE atividade_presenca',
    'SET "isPresente" = COALESCE($2, "isPresente"),',
    '"etapa" = COALESCE($3, "etapa"),',
    '"updatedBy" = $4,',
    '"updatedAt" = NOW()',
    'WHERE id = $1 RETURNING *;'
  ].join('\n'), [
    id,
    isPresente !== undefined ? Boolean(isPresente) : null,
    etapa ?? null,
    updatedBy || null
  ]);

  return rows[0] || null;
};

exports.verificarPresenca = async (usuarioId, eventoId, codAtv) => {
  const { rows } = await pool.query([
    'SELECT * FROM atividade_presenca',
    'WHERE "Usuario_ID" = $1',
    'AND "Evento_ID" = $2',
    'AND "codAtv" IS NOT DISTINCT FROM $3',
    'AND "isPresente" = true',
    'LIMIT 1;'
  ].join('\n'), [usuarioId, eventoId, codAtv ?? null]);

  return rows[0] || null;
};

exports.listarPresencasPositivasUsuario = async (usuarioId) => {
  const { rows } = await pool.query([
    'SELECT ap.*,',
    'a."dataAtividade", a."horarioInicio", a."horarioFim"',
    'FROM atividade_presenca ap',
    'LEFT JOIN Atividades a ON a."codAtv" = ap."codAtv"',
    'WHERE ap."Usuario_ID" = $1',
    'AND ap."isPresente" = true;'
  ].join('\n'), [usuarioId]);

  return rows;
};

exports.listarFrequencia = async (eventoId, codAtv = null) => {
  const params = [eventoId];
  let filter = '';

  if (codAtv != null) {
    params.push(codAtv);
    filter = ' AND ap."codAtv" = $2';
  }

  const { rows } = await pool.query([
    'SELECT ap.id, ap."Usuario_ID", ap."Evento_ID", ap."codAtv",',
    '       ap.etapa, ap."isPresente", ap."createdAt",',
    '       ap."updatedAt", ap."updatedBy",',
    '       u.nome, u.email, a.titulo AS atividade_titulo',
    'FROM atividade_presenca ap',
    'JOIN Usuarios u ON ap."Usuario_ID" = u.id',
    'LEFT JOIN Atividades a ON a."codAtv" = ap."codAtv"',
    'WHERE ap."Evento_ID" = $1' + filter,
    'ORDER BY u.nome ASC, ap."codAtv" ASC;'
  ].join('\n'), params);

  return rows;
};
