const pool = require('../config/db');
const bcrypt = require('bcrypt');

const PUBLIC_USER_COLS = [
  'u.id', 'u.nome', 'u.email', 'u."isActive"', 'u.bio', 'u."avatarUrl"',
  'u."coverUrl"', 'u."featuredEventIds"', 'u.idioma', 'u."fusoHorario"',
  'u."emailVerified"', 'u."suspendedUntil"', 'u."createdAt"',
  'tu."desc"', 'tu."key"'
].join(', ');

exports.listar = async (filtros = {}) => {
  const page = Math.max(1, Number(filtros.page || 1));
  const limit = Math.min(100, Math.max(1, Number(filtros.limit || 25)));
  const offset = (page - 1) * limit;
  const where = ['u."deletedAt" IS NULL'];
  const params = [];

  if (filtros.role) {
    params.push(filtros.role);
    where.push('LOWER(tu."desc") = LOWER($' + params.length + ')');
  }
  if (filtros.ativo === 'true' || filtros.ativo === true) where.push('u."isActive" = true');
  else if (filtros.ativo === 'false' || filtros.ativo === false) where.push('u."isActive" = false');
  if (filtros.nome) {
    params.push('%' + filtros.nome + '%');
    where.push('(u.nome ILIKE $' + params.length + ' OR u.email ILIKE $' + params.length + ')');
  }

  const whereSql = 'WHERE ' + where.join(' AND ');
  const countRes = await pool.query(
    'SELECT COUNT(*)::int AS total FROM Usuarios u INNER JOIN tipo_usuario tu ON u.id = tu."Usuario_ID" ' + whereSql,
    params
  );

  const { rows } = await pool.query([
    'SELECT ' + PUBLIC_USER_COLS,
    'FROM Usuarios u INNER JOIN tipo_usuario tu ON u.id = tu."Usuario_ID"',
    whereSql,
    'ORDER BY u.id ASC',
    'LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2)
  ].join('\n'), [...params, limit, offset]);

  return { items: rows, total: countRes.rows[0] ? countRes.rows[0].total : 0, page, limit };
};

exports.listarAtivos = async () => {
  const { rows } = await pool.query([
    'SELECT u.id, u.nome, u.email, u."isActive", tu."desc", tu."key"',
    'FROM Usuarios u INNER JOIN tipo_usuario tu ON u.id = tu."Usuario_ID"',
    'WHERE u."isActive" = true AND u."deletedAt" IS NULL ORDER BY u.id ASC;'
  ].join('\n'));
  return rows;
};

exports.buscaPorEmail = async (email) => {
  const { rows } = await pool.query([
    'SELECT ' + PUBLIC_USER_COLS + ', u.senha, u."deletedAt"',
    'FROM Usuarios u INNER JOIN tipo_usuario tu ON u.id = tu."Usuario_ID"',
    'WHERE LOWER(u.email) = LOWER($1);'
  ].join('\n'), [email]);
  return rows[0] || null;
};

exports.buscaPorSiape = async (siape) => {
  const { rows } = await pool.query([
    'SELECT ' + PUBLIC_USER_COLS + ', u.senha, u."deletedAt"',
    'FROM Usuarios u INNER JOIN tipo_usuario tu ON u.id = tu."Usuario_ID"',
    'WHERE LOWER(tu."key") = LOWER($1) AND LOWER(tu."desc") = \'organizador\';'
  ].join('\n'), [siape]);
  return rows[0] || null;
};

exports.buscaPorID = async (id) => {
  const { rows } = await pool.query([
    'SELECT ' + PUBLIC_USER_COLS,
    'FROM Usuarios u INNER JOIN tipo_usuario tu ON u.id = tu."Usuario_ID"',
    'WHERE u.id = $1 AND u."deletedAt" IS NULL;'
  ].join('\n'), [id]);
  return rows[0] || null;
};

exports.buscaPorIDInterno = async (id) => {
  const { rows } = await pool.query([
    'SELECT ' + PUBLIC_USER_COLS + ', u.senha, u."deletedAt"',
    'FROM Usuarios u INNER JOIN tipo_usuario tu ON u.id = tu."Usuario_ID"',
    'WHERE u.id = $1;'
  ].join('\n'), [id]);
  return rows[0] || null;
};

exports.buscaPorCPF = async (cpf) => {
  const { rows } = await pool.query('SELECT id FROM Usuarios WHERE cpf = $1;', [cpf]);
  return rows[0] || null;
};

exports.registrar = async (dados) => {
  const client = await pool.connect();
  const emailTratado = dados.email.trim().toLowerCase();
  const descTratado = dados.desc.trim().toLowerCase();
  const keyTratada = (dados.key || 'EXTERNO').trim();
  const senhaCripto = await bcrypt.hash(dados.senha, 10);

  try {
    await client.query('BEGIN');
    const usuarioRes = await client.query([
      'INSERT INTO Usuarios ("nome", "email", "senha", "cpf", "isActive", "emailVerified", "googleId")',
      'VALUES ($1, $2, $3, $4, true, $5, $6)',
      'RETURNING id, nome, email, "isActive", "emailVerified", "createdAt";'
    ].join('\n'), [dados.nome.trim(), emailTratado, senhaCripto, dados.cpf.trim(), Boolean(dados.emailVerified), dados.googleId || null]);

    const novo = usuarioRes.rows[0];
    await client.query('INSERT INTO tipo_usuario ("Usuario_ID", "desc", "key") VALUES ($1, $2, $3);', [novo.id, descTratado, keyTratada]);
    await client.query('COMMIT');

    return {
      id: novo.id,
      nome: novo.nome,
      email: novo.email,
      isActive: novo.isActive,
      emailVerified: novo.emailVerified,
      desc: descTratado,
      role: descTratado,
      key: keyTratada,
      createdAt: novo.createdAt
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.atualizarPerfil = async (id, dados) => {
  const featuredJson = dados.featuredEventIds !== undefined ? JSON.stringify(dados.featuredEventIds) : null;
  const { rows } = await pool.query([
    'UPDATE Usuarios',
    'SET nome = COALESCE($2, nome),',
    '    bio = CASE WHEN $3::boolean THEN $4 ELSE bio END,',
    '    "featuredEventIds" = COALESCE($5::jsonb, "featuredEventIds"),',
    '    idioma = COALESCE($6, idioma),',
    '    "fusoHorario" = COALESCE($7, "fusoHorario"),',
    '    "updatedAt" = NOW()',
    'WHERE id = $1 AND "deletedAt" IS NULL RETURNING id;'
  ].join('\n'), [id, dados.nome ?? null, dados.bio !== undefined, dados.bio ?? null, featuredJson, dados.idioma ?? null, dados.fusoHorario ?? null]);
  return rows[0] ? await exports.buscaPorID(id) : null;
};

exports.atualizarAvatar = async (id, avatarUrl) => {
  const { rows } = await pool.query(
    'UPDATE Usuarios SET "avatarUrl" = $2, "updatedAt" = NOW() WHERE id = $1 AND "deletedAt" IS NULL RETURNING id, "avatarUrl";',
    [id, avatarUrl]
  );
  return rows[0] || null;
};

exports.atualizarSenha = async (id, novaSenha) => {
  const senhaCripto = await bcrypt.hash(novaSenha, 10);
  await pool.query('UPDATE Usuarios SET senha = $2, "updatedAt" = NOW() WHERE id = $1;', [id, senhaCripto]);
};

exports.desativarPropriaConta = async (id) => {
  await pool.query('UPDATE Usuarios SET "isActive" = false, "deletedAt" = NOW(), "updatedAt" = NOW() WHERE id = $1;', [id]);
};

exports.atualizarAdminDados = async (id, { nome, key }) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (nome !== undefined) await client.query('UPDATE Usuarios SET nome = $2, "updatedAt" = NOW() WHERE id = $1;', [id, nome]);
    if (key !== undefined) await client.query('UPDATE tipo_usuario SET "key" = $2 WHERE "Usuario_ID" = $1;', [id, key]);
    await client.query('COMMIT');
    return await exports.buscaPorID(id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.atualizarRole = async (id, novaRole) => {
  await pool.query('UPDATE tipo_usuario SET "desc" = $2 WHERE "Usuario_ID" = $1;', [id, novaRole]);
  return await exports.buscaPorID(id);
};

exports.atualizarStatus = async (id, isActive, suspendedUntil = null) => {
  await pool.query('UPDATE Usuarios SET "isActive" = $2, "suspendedUntil" = $3, "updatedAt" = NOW() WHERE id = $1;', [id, isActive, suspendedUntil]);
  return await exports.buscaPorID(id);
};

exports.autenticaSenha = async (email, senha) => {
  const { rows } = await pool.query('SELECT senha FROM Usuarios WHERE LOWER(email) = LOWER($1);', [email]);
  if (!rows[0] || !rows[0].senha) return false;
  return await bcrypt.compare(senha, rows[0].senha);
};
