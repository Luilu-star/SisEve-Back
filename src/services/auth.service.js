const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const repo = require('../repositories/usuarios.repository');
const sessionsRepo = require('../repositories/sessions.repository');
const otpRepo = require('../repositories/otp.repository');
const adminRepo = require('../repositories/admin.repository');
const AppError = require('../helpers/AppError');
const { ROLES } = require('../constants/roles');
const { sendEmail } = require('../helpers/mailer');
const {
  generateFiveDigitOtp,
  generateOpaqueToken,
  hashSha256,
  safeCompareStrings
} = require('../helpers/cryptoTokens');
const { removeUploadedImage, saveValidatedImage } = require('../middlewares/upload.middleware');

function buildAuthToken(user, sessionId) {
  const payload = {
    id: user.id,
    nome: user.nome,
    email: user.email,
    role: (user.desc || user.role || '').toLowerCase(),
    sid: sessionId
  };
  const token = jwt.sign(payload, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '2h'
  });
  return { token, payload };
}

async function createSessionForUser(user, context = {}) {
  const sessionId = crypto.randomUUID();
  const refreshToken = generateOpaqueToken(32);
  const days = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS || 7);
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  await sessionsRepo.criarSessao({
    id: sessionId,
    usuarioId: user.id,
    refreshTokenHash: hashSha256(refreshToken),
    userAgent: context.userAgent,
    ip: context.ip,
    expiresAt
  });

  const { token, payload } = buildAuthToken(user, sessionId);
  return {
    token,
    refreshToken,
    sessionId,
    usuario: {
      ...payload,
      desc: payload.role,
      key: user.key,
      isActive: user.isActive,
      bio: user.bio ?? null,
      avatarUrl: user.avatarUrl ?? null
    }
  };
}

exports.listar = async (filtros) => await repo.listar(filtros);
exports.listarAtivos = async () => await repo.listarAtivos();

exports.buscaEmail = async (email) => {
  const user = await repo.buscaPorEmail(email);
  if (!user || user.deletedAt) throw new AppError('Usuario nao encontrado com o e-mail informado', 404);
  const safeUser = { ...user };
  delete safeUser.senha;
  delete safeUser.deletedAt;
  return safeUser;
};

exports.buscaID = async (id) => {
  const user = await repo.buscaPorID(id);
  if (!user) throw new AppError('Usuario nao encontrado com o ID informado', 404);
  return user;
};

exports.enviarCodigoVerificacao = async (email) => {
  const existente = await repo.buscaPorEmail(email);
  if (existente && !existente.deletedAt) {
    return { mensagem: 'Se o e-mail estiver disponivel, enviaremos o codigo de verificacao.' };
  }
  const otp = generateFiveDigitOtp();
  await otpRepo.invalidarVerificacoesAnteriores(email);
  await otpRepo.criarVerificacaoEmail({
    email,
    otpHash: hashSha256(otp),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000)
  });
  await sendEmail({
    to: email,
    subject: 'SisEve IFCE — Codigo de verificacao',
    text: 'Seu codigo de verificacao de 5 digitos no SisEve e: ' + otp + ' (valido por 10 minutos).',
    html: '<p>Seu código de verificação do <strong>SisEve</strong> é: <strong>' + otp + '</strong>.</p>'
  });
  return { mensagem: 'Codigo de verificacao enviado para o e-mail informado.' };
};

exports.validarCodigoEmail = async (email, codigo) => {
  const registro = await otpRepo.buscarUltimaVerificacaoEmail(email);
  if (!registro || registro.verifiedAt) throw new AppError('Nenhum codigo pendente para este e-mail', 400);
  if (new Date(registro.expiresAt).getTime() <= Date.now()) throw new AppError('Codigo expirado', 400);
  if (registro.attempts >= 5) throw new AppError('Numero maximo de tentativas excedido', 429);

  if (!safeCompareStrings(hashSha256(codigo), registro.otpHash)) {
    await otpRepo.incrementarTentativaEmail(registro.id);
    throw new AppError('Codigo de verificacao incorreto', 400);
  }
  await otpRepo.marcarEmailVerificado(registro.id);
  return { mensagem: 'E-mail verificado com sucesso.' };
};

exports.registrar = async (dados) => {
  const descTratado = dados.desc.trim().toLowerCase();
  if (descTratado === ROLES.ADMIN) {
    const adminSecret = process.env.ADMIN_CODE;
    if (!adminSecret || !safeCompareStrings(dados.adminCode || '', adminSecret)) {
      throw new AppError('Codigo de administrador incorreto ou nao configurado', 403);
    }
  }
  const emailVerificado = await otpRepo.emailFoiVerificadoRecentemente(dados.email);
  if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true' && !emailVerificado) {
    throw new AppError('Verifique seu e-mail antes de concluir o cadastro.', 400);
  }
  if (await repo.buscaPorEmail(dados.email)) throw new AppError('E-mail já cadastrado.', 409);
  if (await repo.buscaPorCPF(dados.cpf)) throw new AppError('CPF já cadastrado', 409);

  return await repo.registrar({ ...dados, emailVerified: emailVerificado });
};

exports.login = async ({ email, identificador, senha }, context = {}) => {
  const chave = (email || identificador || '').trim();
  const user = chave.includes('@') ? await repo.buscaPorEmail(chave) : await repo.buscaPorSiape(chave);

  if (!user || user.deletedAt) throw new AppError('Credenciais invalidas', 401);
  if (user.suspendedUntil && new Date(user.suspendedUntil).getTime() > Date.now()) {
    throw new AppError('Conta temporariamente suspensa', 403);
  }
  if (!user.isActive) throw new AppError('Conta inativa. Contate o administrador', 403);
  if (!(await repo.autenticaSenha(user.email, senha))) throw new AppError('Credenciais invalidas', 401);

  const sessionData = await createSessionForUser(user, context);
  return { mensagem: 'Login efetuado com sucesso', ...sessionData };
};

exports.loginGoogle = async (idToken, context = {}) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new AppError('Google OAuth nao configurado (GOOGLE_CLIENT_ID ausente)', 503);

  const client = new OAuth2Client(clientId);
  let ticket;
  try {
    ticket = await client.verifyIdToken({ idToken, audience: clientId });
  } catch {
    throw new AppError('Token Google invalido ou expirado', 401);
  }
  const payload = ticket.getPayload();
  if (!payload || !payload.email || !payload.email_verified) {
    throw new AppError('Conta Google sem e-mail verificado', 401);
  }
  const user = await repo.buscaPorEmail(payload.email);
  if (!user || user.deletedAt) throw new AppError('Conta SisEve nao encontrada para este e-mail Google', 404);
  if (!user.isActive) throw new AppError('Conta inativa. Contate o administrador', 403);

  const sessionData = await createSessionForUser(user, context);
  return { mensagem: 'Login com Google efetuado com sucesso', ...sessionData };
};

exports.refreshSession = async (refreshToken) => {
  if (!refreshToken) throw new AppError('Refresh token nao fornecido', 401);
  const sessao = await sessionsRepo.buscarPorRefreshHash(hashSha256(refreshToken));
  if (!sessao) throw new AppError('Refresh token invalido', 401);
  if (sessao.revokedAt) {
    await sessionsRepo.revogarTodasDoUsuario(sessao.Usuario_ID);
    throw new AppError('Reuso de refresh token detectado. Sessoes revogadas.', 401);
  }
  if (new Date(sessao.expiresAt).getTime() <= Date.now()) throw new AppError('Refresh token expirado', 401);

  const user = await repo.buscaPorIDInterno(sessao.Usuario_ID);
  if (!user || user.deletedAt || !user.isActive) {
    await sessionsRepo.revogarSessao(sessao.id, sessao.Usuario_ID);
    throw new AppError('Usuario indisponivel', 401);
  }

  const novoRefresh = generateOpaqueToken(32);
  const days = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS || 7);
  await sessionsRepo.rotacionarRefreshToken(sessao.id, hashSha256(novoRefresh), new Date(Date.now() + days * 86400000));
  const { token, payload } = buildAuthToken(user, sessao.id);
  return { mensagem: 'Token renovado com sucesso', token, refreshToken: novoRefresh, sessionId: sessao.id, usuario: payload };
};

exports.logout = async (usuarioId, sessionId) => {
  if (sessionId) await sessionsRepo.revogarSessao(sessionId, usuarioId);
  return { mensagem: 'Logout realizado com sucesso' };
};

exports.logoutAll = async (usuarioId) => {
  await sessionsRepo.revogarTodasDoUsuario(usuarioId);
  return { mensagem: 'Todas as sessoes foram encerradas' };
};

exports.listarSessoes = async (usuarioId) => await sessionsRepo.listarPorUsuario(usuarioId);

exports.revogarSessao = async (usuarioId, sessionId) => {
  const ok = await sessionsRepo.revogarSessao(sessionId, usuarioId);
  if (!ok) throw new AppError('Sessao nao encontrada', 404);
  return { mensagem: 'Sessao encerrada com sucesso' };
};

exports.solicitarRecuperacaoSenha = async (email) => {
  const user = await repo.buscaPorEmail(email);
  if (!user || user.deletedAt || !user.isActive) {
    return { mensagem: 'Se o e-mail estiver cadastrado, enviaremos um codigo de recuperacao.' };
  }
  const otp = generateFiveDigitOtp();
  await otpRepo.invalidarResetsAnteriores(email);
  await otpRepo.criarResetSenha({ usuarioId: user.id, email, otpHash: hashSha256(otp), expiresAt: new Date(Date.now() + 15 * 60 * 1000) });
  await sendEmail({
    to: user.email,
    subject: 'SisEve IFCE — Recuperacao de senha',
    text: 'Seu codigo de recuperação de senha é: ' + otp + ' (valido por 15 minutos).',
    html: '<p>Codigo de recuperação do <strong>SisEve</strong>: <strong>' + otp + '</strong>.</p>'
  });
  return { mensagem: 'Se o e-mail estiver cadastrado, enviaremos um codigo de recuperacao.' };
};

exports.verificarCodigoRecuperacao = async (email, codigo) => {
  const registro = await otpRepo.buscarUltimoReset(email);
  if (!registro) throw new AppError('Codigo invalido ou expirado', 400);
  if (new Date(registro.expiresAt).getTime() <= Date.now()) throw new AppError('Codigo expirado', 400);
  if (registro.attempts >= 5) throw new AppError('Numero maximo de tentativas excedido', 429);
  if (!safeCompareStrings(hashSha256(codigo), registro.otpHash)) {
    await otpRepo.incrementarTentativaReset(registro.id);
    throw new AppError('Codigo incorreto', 400);
  }
  return { mensagem: 'Codigo valido para redefinicao.' };
};

exports.redefinirSenha = async (email, codigo, novaSenha) => {
  const registro = await otpRepo.buscarUltimoReset(email);
  if (!registro) throw new AppError('Solicitacao invalida ou expirada', 400);
  if (new Date(registro.expiresAt).getTime() <= Date.now()) throw new AppError('Codigo expirado', 400);
  if (registro.attempts >= 5) throw new AppError('Numero maximo de tentativas excedido', 429);
  if (!safeCompareStrings(hashSha256(codigo), registro.otpHash)) {
    await otpRepo.incrementarTentativaReset(registro.id);
    throw new AppError('Codigo incorreto', 400);
  }
  await repo.atualizarSenha(registro.Usuario_ID, novaSenha);
  await otpRepo.marcarResetUsado(registro.id);
  await sessionsRepo.revogarTodasDoUsuario(registro.Usuario_ID);
  return { mensagem: 'Senha redefinida com sucesso.' };
};

exports.obterPerfilLogado = async (id) => {
  const user = await repo.buscaPorID(id);
  if (!user) throw new AppError('Usuario nao encontrado', 404);
  return user;
};

exports.atualizarProprioPerfil = async (id, dados) => {
  const atualizado = await repo.atualizarPerfil(id, dados);
  if (!atualizado) throw new AppError('Usuario nao encontrado', 404);
  return atualizado;
};

exports.alterarPropriaSenha = async (id, senhaAtual, novaSenha, currentSessionId) => {
  const user = await repo.buscaPorIDInterno(id);
  if (!user || user.deletedAt) throw new AppError('Usuario nao encontrado', 404);
  if (!(await repo.autenticaSenha(user.email, senhaAtual))) throw new AppError('Senha atual incorreta', 400);
  await repo.atualizarSenha(id, novaSenha);
  await sessionsRepo.revogarTodasDoUsuario(id, currentSessionId);
  return { mensagem: 'Senha alterada com sucesso.' };
};

exports.atualizarAvatar = async (id, file) => {
  const atual = await repo.buscaPorID(id);
  if (!atual) throw new AppError('Usuario nao encontrado', 404);
  const avatarUrl = saveValidatedImage(file, 'avatars');
  if (atual.avatarUrl) removeUploadedImage(atual.avatarUrl);
  return await repo.atualizarAvatar(id, avatarUrl);
};

exports.removerAvatar = async (id) => {
  const atual = await repo.buscaPorID(id);
  if (!atual) throw new AppError('Usuario nao encontrado', 404);
  if (atual.avatarUrl) removeUploadedImage(atual.avatarUrl);
  return await repo.atualizarAvatar(id, null);
};

exports.excluirPropriaConta = async (id) => {
  await repo.desativarPropriaConta(id);
  await sessionsRepo.revogarTodasDoUsuario(id);
  return { mensagem: 'Conta desativada com sucesso.' };
};

exports.atualizarUsuarioAdmin = async (actorId, targetId, dados, ip) => {
  const existente = await repo.buscaPorID(targetId);
  if (!existente) throw new AppError('Usuario nao encontrado', 404);
  const atualizado = await repo.atualizarAdminDados(targetId, dados);
  await adminRepo.registrarAuditoria({ actorId, acao: 'ADMIN_ATUALIZAR_USUARIO', entidade: 'Usuarios', entidadeId: targetId, detalhes: dados, ip });
  return atualizado;
};

exports.alterarRoleAdmin = async (actorId, targetId, novaRole, ip) => {
  if (actorId === targetId) throw new AppError('Administrador nao pode alterar o proprio perfil', 400);
  const existente = await repo.buscaPorID(targetId);
  if (!existente) throw new AppError('Usuario nao encontrado', 404);
  const atualizado = await repo.atualizarRole(targetId, novaRole);
  await sessionsRepo.revogarTodasDoUsuario(targetId);
  await adminRepo.registrarAuditoria({ actorId, acao: 'ADMIN_ALTERAR_ROLE', entidade: 'tipo_usuario', entidadeId: targetId, detalhes: { de: existente.desc, para: novaRole }, ip });
  return atualizado;
};

exports.alterarStatusAdmin = async (actorId, targetId, isActive, suspendedUntil, ip) => {
  if (actorId === targetId && !isActive) throw new AppError('Administrador nao pode desativar a propria conta', 400);
  const existente = await repo.buscaPorID(targetId);
  if (!existente) throw new AppError('Usuario nao encontrado', 404);
  const atualizado = await repo.atualizarStatus(targetId, isActive, suspendedUntil || null);
  if (!isActive || suspendedUntil) await sessionsRepo.revogarTodasDoUsuario(targetId);
  await adminRepo.registrarAuditoria({ actorId, acao: isActive ? 'ADMIN_ATIVAR_USUARIO' : 'ADMIN_DESATIVAR_USUARIO', entidade: 'Usuarios', entidadeId: targetId, detalhes: { isActive, suspendedUntil: suspendedUntil || null }, ip });
  return atualizado;
};
