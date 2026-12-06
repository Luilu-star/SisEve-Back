const pool = require('../config/db');

const EVENTO_SELECT = [
  'SELECT e.*,',
  '  COALESCE(e."organizadorId", ge_first."Usuario_ID") AS "organizadorId",',
  '  u.nome AS "organizadorNome",',
  '  COALESCE(ins.confirmados, 0)::int AS "inscritosCount",',
  '  COALESCE(ins.espera, 0)::int AS "waitlistCount"',
  'FROM Evento e',
  'LEFT JOIN LATERAL (',
  '  SELECT "Usuario_ID" FROM gerencia_evento ge WHERE ge."Evento_ID" = e.id ORDER BY ge."updateTime" ASC LIMIT 1',
  ') ge_first ON true',
  'LEFT JOIN Usuarios u ON u.id = COALESCE(e."organizadorId", ge_first."Usuario_ID")',
  'LEFT JOIN LATERAL (',
  '  SELECT COUNT(*) FILTER (WHERE "statusInsc" = 1) AS confirmados,',
  '         COUNT(*) FILTER (WHERE "statusInsc" = 2) AS espera',
  '  FROM Inscricao i WHERE i."Evento_ID" = e.id',
  ') ins ON true'
].join('\n');

exports.listar = async (filtros = {}) => {
  const page = Math.max(1, Number(filtros.page || 1));
  const limit = Math.min(100, Math.max(1, Number(filtros.limit || 50)));
  const offset = (page - 1) * limit;
  const where = ['1=1'];
  const params = [];

  if (filtros.nome) { params.push('%' + filtros.nome + '%'); where.push('e.nome ILIKE $' + params.length); }
  if (filtros.categoria) { params.push('%' + filtros.categoria + '%'); where.push('e.categoria ILIKE $' + params.length); }
  if (filtros.data) { params.push(filtros.data); where.push('e.data = $' + params.length); }
  if (filtros.dataInicio) { params.push(filtros.dataInicio); where.push('e.data >= $' + params.length); }
  if (filtros.dataFim) { params.push(filtros.dataFim); where.push('e.data <= $' + params.length); }
  if (filtros.status === 'ativo') where.push('e."statusEvent" = true');
  else if (filtros.status === 'inativo') where.push('e."statusEvent" = false');
  if (filtros.organizadorId) {
    params.push(Number(filtros.organizadorId));
    const idx = params.length;
    where.push('(e."organizadorId" = $' + idx + ' OR EXISTS (SELECT 1 FROM gerencia_evento ge WHERE ge."Evento_ID" = e.id AND ge."Usuario_ID" = $' + idx + '))');
  }

  const sortMap = { id: 'e.id', data: 'e.data', nome: 'e.nome', capacidade: 'e.capacidade' };
  const sortCol = sortMap[filtros.sortBy] || 'e.id';
  const orderDir = filtros.order === 'desc' ? 'DESC' : 'ASC';
  const whereSql = 'WHERE ' + where.join(' AND ');

  const countRes = await pool.query('SELECT COUNT(*)::int AS total FROM Evento e ' + whereSql, params);
  const { rows } = await pool.query([
    EVENTO_SELECT,
    whereSql,
    'ORDER BY ' + sortCol + ' ' + orderDir,
    'LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2)
  ].join('\n'), [...params, limit, offset]);

  return { items: rows, total: countRes.rows[0] ? countRes.rows[0].total : 0, page, limit };
};

exports.buscarPorId = async (id) => {
  const { rows } = await pool.query(EVENTO_SELECT + '\nWHERE e.id = $1;', [id]);
  return rows[0] || null;
};

exports.usuarioGerenciaEvento = async (usuarioId, eventoId) => {
  const { rows } = await pool.query([
    'SELECT 1 FROM Evento e',
    'WHERE e.id = $2 AND (e."organizadorId" = $1 OR EXISTS (SELECT 1 FROM gerencia_evento ge WHERE ge."Evento_ID" = $2 AND ge."Usuario_ID" = $1));'
  ].join('\n'), [usuarioId, eventoId]);
  return Boolean(rows[0]);
};

exports.criar = async (e, usuarioId) => {
  const client = await pool.connect();
  const statusEvent = e.statusEvent !== undefined ? Boolean(e.statusEvent) : true;
  try {
    await client.query('BEGIN');
    const { rows } = await client.query([
      'INSERT INTO Evento (nome, categoria, local, descricao, capacidade, horario, "horarioFim", duracao, data, "dataFim", "dataLimiteInscricao", "cargaHoraria", tags, "statusEvent", "organizadorId")',
      'VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14, $15) RETURNING *;'
    ].join('\n'), [
      e.nome, e.categoria, e.local, e.descricao ?? null, e.capacidade, e.horario,
      e.horarioFim ?? null, e.duracao ?? null, e.data, e.dataFim ?? null,
      e.dataLimiteInscricao ?? null, e.cargaHoraria ?? 0, JSON.stringify(e.tags || []),
      statusEvent, usuarioId
    ]);
    const novoEvento = rows[0];
    if (usuarioId) {
      await client.query([
        'INSERT INTO gerencia_evento ("Usuario_ID", "Evento_ID", "updateTime") VALUES ($1, $2, $3)',
        'ON CONFLICT ("Usuario_ID", "Evento_ID") DO UPDATE SET "updateTime" = EXCLUDED."updateTime";'
      ].join('\n'), [usuarioId, novoEvento.id, new Date().toISOString()]);
    }
    await client.query('COMMIT');
    return await exports.buscarPorId(novoEvento.id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.update = async (id, e, usuarioId) => {
  const client = await pool.connect();
  const tagsJson = e.tags !== undefined ? JSON.stringify(e.tags) : null;
  try {
    await client.query('BEGIN');
    await client.query([
      'UPDATE Evento',
      'SET nome = COALESCE($2, nome), categoria = COALESCE($3, categoria), local = COALESCE($4, local),',
      '    descricao = CASE WHEN $5::boolean THEN $6 ELSE descricao END,',
      '    capacidade = COALESCE($7, capacidade), horario = COALESCE($8, horario),',
      '    "horarioFim" = COALESCE($9, "horarioFim"), duracao = COALESCE($10, duracao),',
      '    data = COALESCE($11, data), "dataFim" = COALESCE($12, "dataFim"),',
      '    "dataLimiteInscricao" = COALESCE($13, "dataLimiteInscricao"), "cargaHoraria" = COALESCE($14, "cargaHoraria"),',
      '    tags = COALESCE($15::jsonb, tags), "statusEvent" = COALESCE($16, "statusEvent"), "updatedAt" = NOW()',
      'WHERE id = $1;'
    ].join('\n'), [
      id, e.nome ?? null, e.categoria ?? null, e.local ?? null, e.descricao !== undefined, e.descricao ?? null,
      e.capacidade ?? null, e.horario ?? null, e.horarioFim ?? null, e.duracao ?? null, e.data ?? null,
      e.dataFim ?? null, e.dataLimiteInscricao ?? null, e.cargaHoraria ?? null, tagsJson,
      e.statusEvent !== undefined ? Boolean(e.statusEvent) : null
    ]);
    if (usuarioId) {
      await client.query([
        'INSERT INTO gerencia_evento ("Usuario_ID", "Evento_ID", "updateTime") VALUES ($1, $2, $3)',
        'ON CONFLICT ("Usuario_ID", "Evento_ID") DO UPDATE SET "updateTime" = EXCLUDED."updateTime";'
      ].join('\n'), [usuarioId, id, new Date().toISOString()]);
    }
    await client.query('COMMIT');
    return await exports.buscarPorId(id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.atualizarBanner = async (id, bannerUrl) => {
  await pool.query('UPDATE Evento SET "bannerUrl" = $2, "updatedAt" = NOW() WHERE id = $1;', [id, bannerUrl]);
  return await exports.buscarPorId(id);
};

exports.excluir = async (id) => {
  const { rowCount } = await pool.query('DELETE FROM Evento WHERE id = $1;', [id]);
  return rowCount > 0;
};
