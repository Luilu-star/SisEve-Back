const jwt = require('jsonwebtoken');
const AppError = require('../helpers/AppError');
const usuariosRepo = require('../repositories/usuarios.repository');
const sessionsRepo = require('../repositories/sessions.repository');

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  let token = null;

  if (authHeader) {
    const partes = authHeader.split(' ');
    if (partes.length !== 2 || partes[0] !== 'Bearer') {
      return next(new AppError('Formato de token invalido. Use: Bearer <token>', 401));
    }
    token = partes[1];
  } else if (req.cookies && req.cookies.siseve_access_token) {
    token = req.cookies.siseve_access_token;
  }

  if (!token) {
    return next(new AppError('Token de autenticacao nao fornecido', 401));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!decoded || !decoded.id) {
      return next(new AppError('Token invalido', 401));
    }

    if (decoded.sid) {
      const sessao = await sessionsRepo.buscarAtivaPorId(decoded.sid);
      if (!sessao || sessao.revokedAt || new Date(sessao.expiresAt).getTime() <= Date.now()) {
        return next(new AppError('Sessao revogada ou expirada', 401));
      }
    }

    const usuarioBanco = await usuariosRepo.buscaPorIDInterno(decoded.id);
    if (!usuarioBanco || usuarioBanco.deletedAt) {
      return next(new AppError('Usuario do token nao existe mais', 401));
    }
    if (usuarioBanco.suspendedUntil && new Date(usuarioBanco.suspendedUntil).getTime() > Date.now()) {
      return next(new AppError('Conta temporariamente suspensa', 403));
    }
    if (!usuarioBanco.isActive) {
      return next(new AppError('Usuario inativo no sistema', 403));
    }

    req.usuario = {
      id: usuarioBanco.id,
      nome: usuarioBanco.nome,
      email: usuarioBanco.email,
      role: (usuarioBanco.desc || '').toLowerCase(),
      sid: decoded.sid || null
    };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Token expirado', 401));
    }
    return next(new AppError('Token invalido', 401));
  }
};

const authorize = (...rolesPermitidas) => {
  const rolesNormalizadas = rolesPermitidas.map((r) => String(r).toLowerCase());
  return (req, res, next) => {
    if (!req.usuario) return next(new AppError('Nao autenticado', 401));
    const usuarioRole = (req.usuario.role || '').toLowerCase();
    if (!rolesNormalizadas.includes(usuarioRole)) {
      return next(new AppError('Acesso negado para o perfil: ' + req.usuario.role, 403));
    }
    next();
  };
};

module.exports = { authenticate, authorize };
