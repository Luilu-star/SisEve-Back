function sendSuccess(res, { status = 200, mensagem = 'Operacao realizada com sucesso', dados = null, meta = null, extra = {} } = {}) {
  return res.status(status).json({
    sucesso: true,
    mensagem,
    dados,
    meta,
    ...extra
  });
}

module.exports = { sendSuccess };
