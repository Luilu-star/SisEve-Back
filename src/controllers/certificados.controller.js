const service = require('../services/certificados.service');
const asyncHandler = require('../helpers/asyncHandler');
const { sendSuccess } = require('../helpers/apiResponse');

exports.gerar = asyncHandler(async (req, res) => {
  const { eventoId, codAtv, usuarioId } = req.body;
  const cert = await service.gerar(req.usuario, eventoId, codAtv, usuarioId);
  return sendSuccess(res, { status: 201, mensagem: 'Certificado gerado com sucesso', dados: cert });
});

exports.validar = asyncHandler(async (req, res) => {
  const cert = await service.validar(req.params.codCertif);
  return sendSuccess(res, { mensagem: 'Certificado valido', dados: cert, extra: cert });
});

exports.listarMeus = asyncHandler(async (req, res) => {
  const lista = await service.listarMeus(req.usuario.id);
  return sendSuccess(res, { mensagem: 'Certificados do participante', dados: lista });
});

exports.download = asyncHandler(async (req, res) => {
  const { buffer, cert } = await service.gerarPdfBuffer(req.params.codCertif, req.usuario);
  const filename = 'certificado-' + (cert.codigoValidacao || cert.codCertif) + '.pdf';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
  res.status(200).send(buffer);
});
