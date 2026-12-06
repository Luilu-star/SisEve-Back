const repo = require('../repositories/admin.repository');
const asyncHandler = require('../helpers/asyncHandler');
const { sendSuccess } = require('../helpers/apiResponse');

exports.metricas = asyncHandler(async (req, res) => {
  const dados = await repo.obterMetricas();
  return sendSuccess(res, { mensagem: 'Metricas administrativas carregadas', dados });
});

exports.auditLogs = asyncHandler(async (req, res) => {
  const limit = req.query.limit || 50;
  const logs = await repo.listarAuditLogs(limit);
  return sendSuccess(res, { mensagem: 'Logs de auditoria', dados: logs });
});
