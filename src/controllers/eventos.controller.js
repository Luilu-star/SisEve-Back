const service = require('../services/eventos.service');
const asyncHandler = require('../helpers/asyncHandler');
const { sendSuccess } = require('../helpers/apiResponse');

exports.listar = asyncHandler(async (req, res) => {
  const filtros = (req.validated && req.validated.query) || req.query || {};
  const result = await service.listar(filtros);
  return sendSuccess(res, {
    mensagem: 'Eventos listados com sucesso',
    dados: result.items,
    meta: { total: result.total, page: result.page, limit: result.limit }
  });
});

exports.obter = asyncHandler(async (req, res) => {
  const id = req.validated && req.validated.params ? req.validated.params.id : Number(req.params.id);
  const evento = await service.obter(id);
  return sendSuccess(res, { mensagem: 'Evento encontrado', dados: evento });
});

exports.criar = asyncHandler(async (req, res) => {
  const usuarioId = req.usuario ? req.usuario.id : null;
  const criado = await service.criar(req.body, usuarioId);
  return sendSuccess(res, { status: 201, mensagem: 'Evento criado com sucesso', dados: criado });
});

exports.update = asyncHandler(async (req, res) => {
  const id = req.validated && req.validated.params ? req.validated.params.id : Number(req.params.id);
  const atualizado = await service.update(id, req.body, req.usuario);
  return sendSuccess(res, { mensagem: 'Evento atualizado com sucesso', dados: atualizado });
});

exports.uploadBanner = asyncHandler(async (req, res) => {
  const id = req.validated && req.validated.params ? req.validated.params.id : Number(req.params.id);
  const atualizado = await service.atualizarBanner(id, req.file, req.usuario);
  return sendSuccess(res, { mensagem: 'Banner do evento atualizado', dados: atualizado });
});

exports.excluir = asyncHandler(async (req, res) => {
  const id = req.validated && req.validated.params ? req.validated.params.id : Number(req.params.id);
  const result = await service.excluir(id, req.usuario);
  return sendSuccess(res, { mensagem: result.mensagem });
});
