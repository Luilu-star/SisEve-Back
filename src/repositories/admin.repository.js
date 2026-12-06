const pool = require('../config/db');

exports.registrarAuditoria = async ({ actorId, acao, entidade, entidadeId = null, detalhes = {}, ip = '' }) => {
  await pool.query([
    'INSERT INTO audit_logs ("actorId", acao, entidade, "entidadeId", detalhes, ip)',
    'VALUES ($1, $2, $3, $4, $5::jsonb, $6);'
  ].join('\n'), [actorId || null, acao, entidade, entidadeId ? String(entidadeId) : null, JSON.stringify(detalhes), ip]);
};

exports.obterMetricas = async () => {
  const [uRes, eRes, iRes, cRes, catRes] = await Promise.all([
    pool.query([
      'SELECT COUNT(*) FILTER (WHERE u."deletedAt" IS NULL)::int AS "totalUsuarios",',
      '       COUNT(*) FILTER (WHERE u."deletedAt" IS NULL AND LOWER(tu."desc") = \'aluno\')::int AS "totalAlunos",',
      '       COUNT(*) FILTER (WHERE u."deletedAt" IS NULL AND LOWER(tu."desc") = \'organizador\')::int AS "totalOrganizadores",',
      '       COUNT(*) FILTER (WHERE u."deletedAt" IS NULL AND LOWER(tu."desc") = \'admin\')::int AS "totalAdmins",',
      '       COUNT(*) FILTER (WHERE u."deletedAt" IS NULL AND LOWER(tu."desc") = \'externo\')::int AS "totalExternos"',
      'FROM Usuarios u INNER JOIN tipo_usuario tu ON u.id = tu."Usuario_ID";'
    ].join('\n')),
    pool.query([
      'SELECT COUNT(*)::int AS "totalEventos",',
      '       COUNT(*) FILTER (WHERE "statusEvent" = true)::int AS "eventosAtivos",',
      '       COUNT(*) FILTER (WHERE "statusEvent" = false)::int AS "eventosEncerrados"',
      'FROM Evento;'
    ].join('\n')),
    pool.query([
      'SELECT COUNT(*)::int AS "totalInscricoes",',
      '       COUNT(*) FILTER (WHERE "statusInsc" = 1)::int AS "totalConfirmados",',
      '       COUNT(*) FILTER (WHERE "statusInsc" = 2)::int AS "totalListaEspera"',
      'FROM Inscricao;'
    ].join('\n')),
    pool.query('SELECT COUNT(*)::int AS "totalCertificados" FROM Certificado;'),
    pool.query('SELECT categoria, COUNT(*)::int AS total FROM Evento GROUP BY categoria ORDER BY total DESC;')
  ]);

  return {
    ...uRes.rows[0],
    ...eRes.rows[0],
    ...iRes.rows[0],
    ...cRes.rows[0],
    distribuicaoPorCategoria: catRes.rows
  };
};

exports.listarAuditLogs = async (limit = 50) => {
  const { rows } = await pool.query([
    'SELECT al.*, u.nome AS "actorNome", u.email AS "actorEmail"',
    'FROM audit_logs al LEFT JOIN Usuarios u ON u.id = al."actorId"',
    'ORDER BY al.id DESC LIMIT $1;'
  ].join('\n'), [Math.min(200, Math.max(1, Number(limit)))]);
  return rows;
};
