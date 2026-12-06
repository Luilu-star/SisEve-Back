const service = require('../services/inscricoes.service');
const asyncHandler = require('../helpers/asyncHandler');
const { sendSuccess } = require('../helpers/apiResponse');

exports.inscrever = asyncHandler(async (req, res) => {
  const { eventoId, codAtv } = req.body;
  const result = await service.inscrever(req.usuario.id, eventoId, codAtv);
  return sendSuccess(res, {
    status: 201,
    mensagem: result.mensagem,
    dados: result.inscricao,
    extra: { comprovanteInscricao: result.comprovanteInscricao }
  });
});

exports.vincularAtividade = asyncHandler(async (req, res) => {
  const codInsc = req.validated.params.codInsc;
  const result = await service.vincularAtividade(req.usuario.id, codInsc, req.body.codAtv);
  return sendSuccess(res, { status: 201, mensagem: result.mensagem });
});

exports.desvincularAtividade = asyncHandler(async (req, res) => {
  const { codInsc, codAtv } = req.validated.params;
  const result = await service.desvincularAtividade(req.usuario.id, codInsc, codAtv);
  return sendSuccess(res, { mensagem: result.mensagem });
});

exports.cancelar = asyncHandler(async (req, res) => {
  const codInsc = req.validated ? req.validated.params.codInsc : Number(req.params.codInsc);
  const result = await service.cancelar(req.usuario.id, codInsc, req.usuario.role);
  return sendSuccess(res, {
    mensagem: result.mensagem,
    dados: result.inscricao,
    extra: { vagaRepassadaPara: result.vagaRepassadaPara }
  });
});

exports.listarMinhas = asyncHandler(async (req, res) => {
  const lista = await service.listarMinhas(req.usuario.id);
  return sendSuccess(res, { mensagem: 'Inscricoes listadas', dados: lista });
});

exports.listarPorEvento = asyncHandler(async (req, res) => {
  const eventoId = req.validated ? req.validated.params.eventoId : Number(req.params.eventoId);
  const lista = await service.listarPorEvento(eventoId, req.usuario);
  return sendSuccess(res, { mensagem: 'Inscritos do evento listados', dados: lista });
});
