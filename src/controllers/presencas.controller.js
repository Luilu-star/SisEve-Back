const service = require('../services/presencas.service');
const asyncHandler = require('../helpers/asyncHandler');
const { sendSuccess } = require('../helpers/apiResponse');

exports.registrar = asyncHandler(async (req, res) => {
  const reg = await service.registrar(req.body, req.usuario);
  return sendSuccess(res, { status: 201, mensagem: 'Presenca registrada com sucesso', dados: reg });
});

exports.corrigir = asyncHandler(async (req, res) => {
  const id = req.validated.params.id;
  const atualizado = await service.corrigir(id, req.body, req.usuario);
  return sendSuccess(res, { mensagem: 'Presenca corrigida com sucesso', dados: atualizado });
});

exports.listar = asyncHandler(async (req, res) => {
  const query = (req.validated && req.validated.query) || req.query;
  const lista = await service.listarFrequencia(Number(query.eventoId), query.codAtv ? Number(query.codAtv) : null, req.usuario);
  return sendSuccess(res, { mensagem: 'Lista de presenca', dados: lista });
});

exports.listarPorEvento = asyncHandler(async (req, res) => {
  const eventoId = req.validated.params.eventoId;
  const lista = await service.listarFrequencia(eventoId, null, req.usuario);
  return sendSuccess(res, { mensagem: 'Frequencia do evento', dados: lista });
});

exports.listarPorAtividade = asyncHandler(async (req, res) => {
  const codAtv = req.validated.params.codAtv;
  const atv = await require('../repositories/atividades.repository').buscarPorId(codAtv);
  if (!atv) throw new (require('../helpers/AppError'))('Atividade nao encontrada', 404);
  const lista = await service.listarFrequencia(atv.Evento_ID, codAtv, req.usuario);
  return sendSuccess(res, { mensagem: 'Frequencia da atividade', dados: lista });
});
