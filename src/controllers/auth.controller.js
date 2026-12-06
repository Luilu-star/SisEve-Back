const service = require('../services/auth.service');
const asyncHandler = require('../helpers/asyncHandler');
const { sendSuccess } = require('../helpers/apiResponse');

function setRefreshCookieIfEnabled(res, refreshToken, accessToken) {
  if (process.env.COOKIE_AUTH_ENABLED !== 'true') return;
  const secure = process.env.NODE_ENV === 'production';
  res.cookie('siseve_refresh_token', refreshToken, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    maxAge: Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS || 7) * 86400000
  });
  res.cookie('siseve_access_token', accessToken, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    maxAge: 2 * 3600000
  });
}

function clearAuthCookies(res) {
  res.clearCookie('siseve_refresh_token');
  res.clearCookie('siseve_access_token');
}

exports.listar = asyncHandler(async (req, res) => {
  const filtros = (req.validated && req.validated.query) || req.query || {};
  const result = await service.listar(filtros);
  return sendSuccess(res, {
    mensagem: 'Usuarios listados com sucesso',
    dados: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit }
  });
});

exports.listarA = asyncHandler(async (req, res) => {
  const items = await service.listarAtivos();
  return sendSuccess(res, { mensagem: 'Usuarios ativos listados', dados: items });
});

exports.buscaE = asyncHandler(async (req, res) => {
  const email = ((req.validated && req.validated.query && req.validated.query.email) || req.query.email || '');
  const user = await service.buscaEmail(email);
  return sendSuccess(res, { mensagem: 'Usuario encontrado', dados: user });
});

exports.buscaID = asyncHandler(async (req, res) => {
  const id = req.validated && req.validated.params ? req.validated.params.id : Number(req.params.id);
  const user = await service.buscaID(id);
  return sendSuccess(res, { mensagem: 'Usuario encontrado', dados: user });
});

exports.sendVerification = asyncHandler(async (req, res) => {
  const result = await service.enviarCodigoVerificacao(req.body.email);
  return sendSuccess(res, { mensagem: result.mensagem, dados: null });
});

exports.verifyEmail = asyncHandler(async (req, res) => {
  const result = await service.validarCodigoEmail(req.body.email, req.body.codigo);
  return sendSuccess(res, { mensagem: result.mensagem, dados: { verified: true } });
});

exports.registrar = asyncHandler(async (req, res) => {
  const criado = await service.registrar(req.body);
  return sendSuccess(res, {
    status: 201,
    mensagem: 'Usuario cadastrado com sucesso',
    dados: criado
  });
});

exports.login = asyncHandler(async (req, res) => {
  const result = await service.login(req.body, {
    userAgent: req.headers['user-agent'],
    ip: req.ip
  });
  setRefreshCookieIfEnabled(res, result.refreshToken, result.token);
  return sendSuccess(res, {
    mensagem: result.mensagem,
    dados: { token: result.token, refreshToken: result.refreshToken, usuario: result.usuario },
    extra: { token: result.token, refreshToken: result.refreshToken, usuario: result.usuario }
  });
});

exports.loginGoogle = asyncHandler(async (req, res) => {
  const result = await service.loginGoogle(req.body.idToken, {
    userAgent: req.headers['user-agent'],
    ip: req.ip
  });
  setRefreshCookieIfEnabled(res, result.refreshToken, result.token);
  return sendSuccess(res, {
    mensagem: result.mensagem,
    dados: { token: result.token, refreshToken: result.refreshToken, usuario: result.usuario },
    extra: { token: result.token, refreshToken: result.refreshToken, usuario: result.usuario }
  });
});

exports.refresh = asyncHandler(async (req, res) => {
  const rt = (req.body && req.body.refreshToken) || (req.cookies && req.cookies.siseve_refresh_token);
  const result = await service.refreshSession(rt);
  setRefreshCookieIfEnabled(res, result.refreshToken, result.token);
  return sendSuccess(res, {
    mensagem: result.mensagem,
    dados: { token: result.token, refreshToken: result.refreshToken, usuario: result.usuario },
    extra: { token: result.token, refreshToken: result.refreshToken, usuario: result.usuario }
  });
});

exports.logout = asyncHandler(async (req, res) => {
  const result = await service.logout(req.usuario.id, req.usuario.sid);
  clearAuthCookies(res);
  return sendSuccess(res, { mensagem: result.mensagem });
});

exports.logoutAll = asyncHandler(async (req, res) => {
  const result = await service.logoutAll(req.usuario.id);
  clearAuthCookies(res);
  return sendSuccess(res, { mensagem: result.mensagem });
});

exports.listarSessoes = asyncHandler(async (req, res) => {
  const sessoes = await service.listarSessoes(req.usuario.id);
  return sendSuccess(res, {
    mensagem: 'Sessoes ativas listadas',
    dados: sessoes.map((s) => ({ ...s, atual: s.id === req.usuario.sid }))
  });
});

exports.revogarSessao = asyncHandler(async (req, res) => {
  const sid = req.validated && req.validated.params ? req.validated.params.id : req.params.id;
  const result = await service.revogarSessao(req.usuario.id, sid);
  return sendSuccess(res, { mensagem: result.mensagem });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const result = await service.solicitarRecuperacaoSenha(req.body.email);
  return sendSuccess(res, { mensagem: result.mensagem });
});

exports.verifyResetCode = asyncHandler(async (req, res) => {
  const result = await service.verificarCodigoRecuperacao(req.body.email, req.body.codigo);
  return sendSuccess(res, { mensagem: result.mensagem, dados: { valid: true } });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const result = await service.redefinirSenha(req.body.email, req.body.codigo, req.body.novaSenha);
  return sendSuccess(res, { mensagem: result.mensagem });
});

exports.me = asyncHandler(async (req, res) => {
  const user = await service.obterPerfilLogado(req.usuario.id);
  return sendSuccess(res, { mensagem: 'Perfil autenticado', dados: user });
});

exports.updateMe = asyncHandler(async (req, res) => {
  const user = await service.atualizarProprioPerfil(req.usuario.id, req.body);
  return sendSuccess(res, { mensagem: 'Perfil atualizado com sucesso', dados: user });
});

exports.updateMyPassword = asyncHandler(async (req, res) => {
  const result = await service.alterarPropriaSenha(
    req.usuario.id,
    req.body.senhaAtual,
    req.body.novaSenha,
    req.usuario.sid
  );
  return sendSuccess(res, { mensagem: result.mensagem });
});

exports.uploadAvatar = asyncHandler(async (req, res) => {
  const result = await service.atualizarAvatar(req.usuario.id, req.file);
  return sendSuccess(res, { mensagem: 'Avatar atualizado com sucesso', dados: result });
});

exports.removeAvatar = asyncHandler(async (req, res) => {
  const result = await service.removerAvatar(req.usuario.id);
  return sendSuccess(res, { mensagem: 'Avatar removido com sucesso', dados: result });
});

exports.deleteMe = asyncHandler(async (req, res) => {
  const result = await service.excluirPropriaConta(req.usuario.id);
  clearAuthCookies(res);
  return sendSuccess(res, { mensagem: result.mensagem });
});

exports.adminUpdateUser = asyncHandler(async (req, res) => {
  const id = req.validated.params.id;
  const user = await service.atualizarUsuarioAdmin(req.usuario.id, id, req.body, req.ip);
  return sendSuccess(res, { mensagem: 'Usuario atualizado pelo administrador', dados: user });
});

exports.adminUpdateRole = asyncHandler(async (req, res) => {
  const id = req.validated.params.id;
  const user = await service.alterarRoleAdmin(req.usuario.id, id, req.body.desc, req.ip);
  return sendSuccess(res, { mensagem: 'Perfil de usuario atualizado', dados: user });
});

exports.adminUpdateStatus = asyncHandler(async (req, res) => {
  const id = req.validated.params.id;
  const user = await service.alterarStatusAdmin(
    req.usuario.id,
    id,
    req.body.isActive,
    req.body.suspendedUntil,
    req.ip
  );
  return sendSuccess(res, { mensagem: 'Status do usuario atualizado', dados: user });
});
