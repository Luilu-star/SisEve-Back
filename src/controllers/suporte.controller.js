const service = require('../services/suporte.service');
const asyncHandler = require('../helpers/asyncHandler');
const { sendSuccess } = require('../helpers/apiResponse');

exports.criar = asyncHandler(async (req, res) => {
  const chamado = await service.abrirChamado(req.usuario.id, req.body);
  return sendSuccess(res, { status: 201, mensagem: 'Solicitacao de suporte registrada', dados: chamado });
});

exports.listarMeus = asyncHandler(async (req, res) => {
  const lista = await service.listarMeus(req.usuario.id);
  return sendSuccess(res, { mensagem: 'Chamados listados', dados: lista });
});
