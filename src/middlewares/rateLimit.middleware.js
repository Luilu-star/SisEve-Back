const rateLimit = require('express-rate-limit');
const skipInTest = () => process.env.NODE_ENV === 'test';

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: { sucesso: false, erro: 'Muitas requisicoes. Tente novamente em alguns minutos.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: { sucesso: false, erro: 'Muitas tentativas de autenticacao. Tente em 15 minutos.' }
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: { sucesso: false, erro: 'Limite de solicitacoes de codigo atingido. Aguarde 15 minutos.' }
});

module.exports = { apiLimiter, authLimiter, otpLimiter };
