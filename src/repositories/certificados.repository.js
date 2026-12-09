
const pool = require('../config/db');

exports.emitir = async ({
  dataEmissao,
  codAtv,
  codInsc,
  eventoId,
  usuarioId,
  codigoValidacao,
  cargaHoraria
}) => {
  const { rows } = await pool.query([
    'INSERT INTO Certificado ("dataEmissao", "codAtv", "codInsc", "Evento_ID", "Usuario_ID", "codigoValidacao", "cargaHoraria")',
    'VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *;'
  ].join('\n'), [
    dataEmissao,
    codAtv ?? null,
    codInsc,
    eventoId,
    usuarioId,
    codigoValidacao,
    cargaHoraria || 0
  ]);

  return rows[0];
};

exports.buscarExistente = async (usuarioId, eventoId, codAtv) => {
  const { rows } = await pool.query([
    'SELECT * FROM Certificado',
    'WHERE "Usuario_ID" = $1',
    'AND "Evento_ID" = $2',
    'AND "codAtv" IS NOT DISTINCT FROM $3',
    'LIMIT 1;'
  ].join('\n'), [usuarioId, eventoId, codAtv ?? null]);

  return rows[0] || null;
};

exports.buscarPorCodigoOuId = async (codigoOuId) => {
  const isNumeric = /^\d+$/.test(String(codigoOuId));

  const { rows } = await pool.query([
    'SELECT c."codCertif", c."codigoValidacao", c."dataEmissao", c."Usuario_ID", c."Evento_ID", c."codAtv",',
    '       COALESCE(c."cargaHoraria", e."cargaHoraria", 0)::int AS "cargaHoraria",',
    '       u.nome AS participante_nome, e.nome AS evento_nome, e.data AS evento_data, e.local AS evento_local,',
    '       a.titulo AS atividade_titulo, a.descricao AS atividade_descricao',
    'FROM Certificado c',
    'JOIN Usuarios u ON c."Usuario_ID" = u.id',
    'JOIN Evento e ON c."Evento_ID" = e.id',
    'LEFT JOIN Atividades a ON c."codAtv" = a."codAtv"',
    isNumeric
      ? 'WHERE c."codCertif" = $1 OR c."codigoValidacao" = $2;'
      : 'WHERE c."codigoValidacao" = $1;'
  ].join('\n'), isNumeric
    ? [Number(codigoOuId), String(codigoOuId)]
    : [String(codigoOuId)]);

  return rows[0] || null;
};

exports.listarPorUsuario = async (usuarioId) => {
  const { rows } = await pool.query([
    'SELECT c."codCertif", c."codigoValidacao", c."dataEmissao", c."Evento_ID" AS "eventoId", c."codAtv",',
    '       COALESCE(c."cargaHoraria", e."cargaHoraria", 0)::int AS "cargaHoraria",',
    '       e.nome AS evento_nome, e.data AS evento_data, e.local AS evento_local,',
    '       a.titulo AS atividade_titulo',
    'FROM Certificado c',
    'JOIN Evento e ON c."Evento_ID" = e.id',
    'LEFT JOIN Atividades a ON c."codAtv" = a."codAtv"',
    'WHERE c."Usuario_ID" = $1',
    'ORDER BY c."codCertif" DESC;'
  ].join('\n'), [usuarioId]);

  return rows;
};
