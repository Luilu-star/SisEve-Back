const repo = require('../repositories/notificacoes.repository');
const AppError = require('../helpers/AppError');

exports.listar = async (usuarioId, apenasNaoLidas) => await repo.listarDoUsuario(usuarioId, apenasNaoLidas);

exports.obter = async (id, usuarioId) => {
  const notif = await repo.buscarPorId(id, usuarioId);
  if (!notif) throw new AppError('Notificacao nao encontrada', 404);
  return notif;
};

exports.marcarLida = async (id, usuarioId) => {
  const notif = await repo.marcarLida(id, usuarioId);
  if (!notif) throw new AppError('Notificacao nao encontrada', 404);
  return notif;
};

exports.marcarTodasLidas = async (usuarioId) => {
  const atualizadas = await repo.marcarTodasLidas(usuarioId);
  return { atualizadas };
};

exports.excluir = async (id, usuarioId) => {
  const ok = await repo.excluir(id, usuarioId);
  if (!ok) throw new AppError('Notificacao nao encontrada', 404);
  return { mensagem: 'Notificacao removida' };
};

exports.obterPreferencias = async (usuarioId) => await repo.obterPreferencias(usuarioId);
exports.salvarPreferencias = async (usuarioId, dados) => await repo.salvarPreferencias(usuarioId, dados);
