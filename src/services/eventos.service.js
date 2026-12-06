const pool = require('../config/db');
const repo = require('../repositories/eventos.repository');
const repoInsc = require('../repositories/inscricoes.repository');
const notifRepo = require('../repositories/notificacoes.repository');
const AppError = require('../helpers/AppError');
const { ROLES } = require('../constants/roles');
const { hasEventStarted } = require('../helpers/dateUtils');
const { removeUploadedImage, saveValidatedImage } = require('../middlewares/upload.middleware');

async function garantirPermissaoEvento(eventoId, usuario) {
  const evento = await repo.buscarPorId(eventoId);
  if (!evento) throw new AppError('Evento nao encontrado', 404);
  if (usuario.role === ROLES.ADMIN) return evento;
  const gerencia = await repo.usuarioGerenciaEvento(usuario.id, eventoId);
  if (!gerencia) {
    throw new AppError('Voce nao tem permissao para gerenciar este evento (RF-004)', 403);
  }
  return evento;
}

exports.garantirPermissaoEvento = garantirPermissaoEvento;
exports.listar = async (filtros) => await repo.listar(filtros);

exports.obter = async (id) => {
  const evento = await repo.buscarPorId(id);
  if (!evento) throw new AppError('Evento nao encontrado', 404);
  return evento;
};

exports.criar = async (dados, usuarioId) => {
  if (dados.capacidade <= 0) throw new AppError('A capacidade deve ser maior que zero', 400);
  return await repo.criar(dados, usuarioId);
};

exports.update = async (id, dados, usuario) => {
  const atual = await garantirPermissaoEvento(id, usuario);

  if (hasEventStarted(atual.data, atual.horario)) {
    const mudouData = dados.data !== undefined && dados.data !== atual.data;
    const mudouHorario = dados.horario !== undefined && dados.horario !== atual.horario;
    if (mudouData || mudouHorario) {
      throw new AppError('Evento ja iniciado nao pode ter data ou horario alterados (RN003)', 400);
    }
  }

  if (dados.capacidade !== undefined && dados.capacidade < atual.inscritosCount) {
    throw new AppError('Capacidade nao pode ser menor que o total de inscritos confirmados (' + atual.inscritosCount + ')', 400);
  }

  const atualizado = await repo.update(id, dados, usuario.id);
  const inscritosIds = await repoInsc.listarUsuariosAtivosPorEvento(id);

  // RN004: Cancelamento de evento cancela inscricoes vinculadas
  if (atual.statusEvent === true && dados.statusEvent === false) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await repoInsc.cancelarTodasDoEvento(id, client);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    await notifRepo.criarParaUsuarios({
      usuarioIds: inscritosIds,
      eventoId: id,
      tipo: 'EVENTO_CANCELADO',
      titulo: 'Evento cancelado: ' + atualizado.nome,
      mensagem: 'O evento "' + atualizado.nome + '" foi cancelado e sua inscricao foi encerrada (RN004).'
    });
  } else if (inscritosIds.length > 0) {
    // RN013: Notificar sobre alteracoes de data, horario ou local
    const alterouInfo =
      (dados.data !== undefined && dados.data !== atual.data) ||
      (dados.horario !== undefined && dados.horario !== atual.horario) ||
      (dados.local !== undefined && dados.local !== atual.local);

    if (alterouInfo) {
      await notifRepo.criarParaUsuarios({
        usuarioIds: inscritosIds,
        eventoId: id,
        tipo: 'EVENTO_ALTERADO',
        titulo: 'Alteracao no evento: ' + atualizado.nome,
        mensagem: 'Novas informacoes: ' + atualizado.data + ' as ' + atualizado.horario + ' — ' + atualizado.local + ' (RN013).'
      });
    }
  }

  return atualizado;
};

exports.atualizarBanner = async (id, file, usuario) => {
  const atual = await garantirPermissaoEvento(id, usuario);
  const bannerUrl = saveValidatedImage(file, 'banners');
  if (atual.bannerUrl) removeUploadedImage(atual.bannerUrl);
  return await repo.atualizarBanner(id, bannerUrl);
};

exports.excluir = async (id, usuario) => {
  const atual = await garantirPermissaoEvento(id, usuario);
  const inscritosIds = await repoInsc.listarUsuariosAtivosPorEvento(id);

  await notifRepo.criarParaUsuarios({
    usuarioIds: inscritosIds,
    eventoId: null,
    tipo: 'EVENTO_EXCLUIDO',
    titulo: 'Evento cancelado e removido: ' + atual.nome,
    mensagem: 'O evento "' + atual.nome + '" foi removido pelos organizadores.'
  });

  if (atual.bannerUrl) removeUploadedImage(atual.bannerUrl);
  await repo.excluir(id);
  return { mensagem: 'Evento excluido com sucesso' };
};
