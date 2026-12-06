const repo = require('../repositories/atividades.repository');
const repoEventos = require('../repositories/eventos.repository');
const AppError = require('../helpers/AppError');
const { ROLES } = require('../constants/roles');

async function verificarGestaoEvento(eventoId, usuario) {
  const evento = await repoEventos.buscarPorId(eventoId);
  if (!evento) throw new AppError('Evento informado nao existe', 404);
  if (usuario.role !== ROLES.ADMIN) {
    const gerencia = await repoEventos.usuarioGerenciaEvento(usuario.id, eventoId);
    if (!gerencia) throw new AppError('Voce nao tem permissao para gerenciar atividades deste evento', 403);
  }
  return evento;
}

exports.criar = async (dados, usuario) => {
  await verificarGestaoEvento(dados.eventoId, usuario);
  return await repo.criar(dados);
};

exports.listarPorEvento = async (eventoId) => await repo.listarPorEvento(eventoId);

exports.buscarPorId = async (codAtv) => {
  const atv = await repo.buscarPorId(codAtv);
  if (!atv) throw new AppError('Atividade nao encontrada', 404);
  return atv;
};

exports.atualizar = async (codAtv, dados, usuario) => {
  const atv = await repo.buscarPorId(codAtv);
  if (!atv) throw new AppError('Atividade nao encontrada', 404);
  await verificarGestaoEvento(atv.Evento_ID, usuario);
  return await repo.atualizar(codAtv, dados);
};

exports.excluir = async (codAtv, usuario) => {
  const atv = await repo.buscarPorId(codAtv);
  if (!atv) throw new AppError('Atividade nao encontrada', 404);
  await verificarGestaoEvento(atv.Evento_ID, usuario);

  if (await repo.possuiDependencias(codAtv)) {
    throw new AppError('Nao e possivel excluir atividade que possui presencas ou certificados emitidos', 409);
  }
  await repo.excluir(codAtv);
  return { mensagem: 'Atividade excluida com sucesso' };
};
