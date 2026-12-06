const service = require('../services/atividades.service');
const asyncHandler = require('../helpers/asyncHandler');
const { sendSuccess } = require('../helpers/apiResponse');

exports.criar = asyncHandler(async (req, res) => {
  const criada = await service.criar(req.body, req.usuario);
  return sendSuccess(res, { status: 201, mensagem: 'Atividade criada com sucesso', dados: criada });
});

exports.listarPorEvento = asyncHandler(async (req, res) => {
  const eventoId = req.validated ? req.validated.params.eventoId : Number(req.params.eventoId);
  const lista = await service.listarPorEvento(eventoId);
  return sendSuccess(res, { mensagem: 'Atividades listadas', dados: lista });
});

exports.obter = asyncHandler(async (req, res) => {
  const codAtv = req.validated ? req.validated.params.codAtv : Number(req.params.codAtv);
  const atv = await service.buscarPorId(codAtv);
  return sendSuccess(res, { mensagem: 'Atividade encontrada', dados: atv });
});

exports.atualizar = asyncHandler(async (req, res) => {
  const codAtv = req.validated.params.codAtv;
  const atv = await service.atualizar(codAtv, req.body, req.usuario);
  return sendSuccess(res, { mensagem: 'Atividade atualizada com sucesso', dados: atv });
});

exports.excluir = asyncHandler(async (req, res) => {
  const codAtv = req.validated.params.codAtv;
  const result = await service.excluir(codAtv, req.usuario);
  return sendSuccess(res, { mensagem: result.mensagem });
});
