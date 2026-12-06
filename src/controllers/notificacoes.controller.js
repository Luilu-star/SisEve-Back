const service = require('../services/notificacoes.service');
const asyncHandler = require('../helpers/asyncHandler');
const { sendSuccess } = require('../helpers/apiResponse');

exports.listar = asyncHandler(async (req, res) => {
  const apenasNaoLidas = req.query.naoLidas === 'true';
  const lista = await service.listar(req.usuario.id, apenasNaoLidas);
  return sendSuccess(res, { mensagem: 'Notificacoes listadas', dados: lista });
});

exports.obter = asyncHandler(async (req, res) => {
  const id = req.validated.params.id;
  const notif = await service.obter(id, req.usuario.id);
  return sendSuccess(res, { mensagem: 'Notificacao encontrada', dados: notif });
});

exports.marcarLida = asyncHandler(async (req, res) => {
  const id = req.validated.params.id;
  const notif = await service.marcarLida(id, req.usuario.id);
  return sendSuccess(res, { mensagem: 'Notificacao marcada como lida', dados: notif });
});

exports.marcarTodasLidas = asyncHandler(async (req, res) => {
  const resCount = await service.marcarTodasLidas(req.usuario.id);
  return sendSuccess(res, { mensagem: 'Notificacoes marcadas como lidas', dados: resCount });
});

exports.excluir = asyncHandler(async (req, res) => {
  const id = req.validated.params.id;
  const result = await service.excluir(id, req.usuario.id);
  return sendSuccess(res, { mensagem: result.mensagem });
});

exports.obterPreferencias = asyncHandler(async (req, res) => {
  const prefs = await service.obterPreferencias(req.usuario.id);
  return sendSuccess(res, { mensagem: 'Preferencias de notificacao', dados: prefs });
});

exports.salvarPreferencias = asyncHandler(async (req, res) => {
  const prefs = await service.salvarPreferencias(req.usuario.id, req.body);
  return sendSuccess(res, { mensagem: 'Preferencias atualizadas', dados: prefs });
});
