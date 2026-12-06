const pool = require('../config/db');
const repo = require('../repositories/inscricoes.repository');
const repoEventos = require('../repositories/eventos.repository');
const repoAtividades = require('../repositories/atividades.repository');
const notifRepo = require('../repositories/notificacoes.repository');
const AppError = require('../helpers/AppError');
const { STATUS_INSCRICAO } = require('../constants/inscricaoStatus');
const { ROLES } = require('../constants/roles');
const { hasEventStarted, intervalsOverlap, isPastDeadline, parseEventDateTime } = require('../helpers/dateUtils');

function checarConflitoAtividade(atvNova, atvsExistentes) {
  if (!atvNova.dataAtividade || !atvNova.horarioInicio || !atvNova.horarioFim) return false;
  const startA = parseEventDateTime(atvNova.dataAtividade, atvNova.horarioInicio);
  const endA = parseEventDateTime(atvNova.dataAtividade, atvNova.horarioFim);
  for (const ex of atvsExistentes) {
    if (!ex.dataAtividade || !ex.horarioInicio || !ex.horarioFim) continue;
    const startB = parseEventDateTime(ex.dataAtividade, ex.horarioInicio);
    const endB = parseEventDateTime(ex.dataAtividade, ex.horarioFim);
    if (intervalsOverlap(startA, endA, startB, endB)) return true;
  }
  return false;
}

exports.inscrever = async (usuarioId, eventoId, codAtv = null) => {
  const client = await pool.connect();
  let inscricao;
  let statusTexto;
  let evento;

  try {
    await client.query('BEGIN');

    // Lock na linha do evento evita race condition / overbooking
    const evRes = await client.query('SELECT * FROM Evento WHERE id = $1 FOR UPDATE;', [eventoId]);
    evento = evRes.rows[0];
    if (!evento) throw new AppError('Evento nao encontrado', 404);

    if (!evento.statusEvent) {
      throw new AppError('Este evento esta com inscricoes encerradas ou cancelado (RN001/RN004)', 400);
    }
    if (evento.dataLimiteInscricao && isPastDeadline(evento.dataLimiteInscricao)) {
      throw new AppError('O prazo limite de inscricoes para este evento encerrou (RN002)', 400);
    }
    if (hasEventStarted(evento.data, evento.horario)) {
      throw new AppError('Nao e possivel se inscrever em um evento que ja iniciou (RN001)', 400);
    }

    const jaInscrito = await repo.buscarInscricaoAtiva(usuarioId, eventoId, client);
    if (jaInscrito) {
      const msg = jaInscrito.statusInsc === STATUS_INSCRICAO.CONFIRMADA
        ? 'Voce ja esta confirmado neste evento'
        : 'Voce ja esta na lista de espera deste evento';
      throw new AppError(msg, 409);
    }

    let atividade = null;
    if (codAtv) {
      atividade = await repoAtividades.buscarPorId(codAtv);
      if (!atividade || atividade.Evento_ID !== eventoId) {
        throw new AppError('Atividade nao pertence ao evento informado', 400);
      }
      const ocupadasAtv = await repo.contarInscritosAtividade(codAtv, client);
      if (ocupadasAtv >= atividade.capacidade) {
        throw new AppError('Capacidade da atividade esgotada', 400);
      }
    }

    const vagasOcupadas = await repo.contarConfirmadas(eventoId, client);
    let statusInsc = STATUS_INSCRICAO.CONFIRMADA;
    statusTexto = 'Inscricao Confirmada';

    if (vagasOcupadas >= evento.capacidade) {
      statusInsc = STATUS_INSCRICAO.FILA_ESPERA;
      statusTexto = 'Vagas esgotadas. Alocado na Lista de Espera (RF-006 / RN002)';
    }

    inscricao = await repo.criar({ usuarioId, eventoId, statusInsc }, client);
    if (atividade && statusInsc === STATUS_INSCRICAO.CONFIRMADA) {
      await repo.vincularAtividade(inscricao.codInsc, atividade.codAtv, client);
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await notifRepo.criarParaUsuarios({
    usuarioIds: [usuarioId],
    eventoId,
    tipo: inscricao.statusInsc === STATUS_INSCRICAO.CONFIRMADA ? 'INSCRICAO_CONFIRMADA' : 'LISTA_ESPERA',
    titulo: statusTexto,
    mensagem: 'Evento "' + evento.nome + '" — Codigo #' + inscricao.codInsc
  });

  return {
    mensagem: statusTexto,
    comprovanteInscricao: 'IFCE-CEDRO-' + inscricao.codInsc + '-' + eventoId,
    inscricao
  };
};

exports.vincularAtividade = async (usuarioId, codInsc, codAtv) => {
  const inscricao = await repo.buscarPorId(codInsc);
  if (!inscricao || inscricao.Usuario_ID !== usuarioId) {
    throw new AppError('Inscricao nao encontrada para este usuario', 404);
  }
  if (inscricao.statusInsc !== STATUS_INSCRICAO.CONFIRMADA) {
    throw new AppError('Apenas inscricoes confirmadas podem selecionar atividades', 400);
  }
  const atividade = await repoAtividades.buscarPorId(codAtv);
  if (!atividade || atividade.Evento_ID !== inscricao.Evento_ID) {
    throw new AppError('Atividade nao pertence ao evento desta inscricao', 400);
  }
  const existentes = await repo.listarAtividadesDaInscricao(codInsc);
  if (checarConflitoAtividade(atividade, existentes)) {
    throw new AppError('Conflito de horario com outra atividade ja selecionada (RN011)', 409);
  }
  const ocupadas = await repo.contarInscritosAtividade(codAtv);
  if (ocupadas >= atividade.capacidade) {
    throw new AppError('Vagas esgotadas nesta atividade', 400);
  }
  await repo.vincularAtividade(codInsc, codAtv);
  return { mensagem: 'Atividade vinculada a inscricao com sucesso' };
};

exports.desvincularAtividade = async (usuarioId, codInsc, codAtv) => {
  const inscricao = await repo.buscarPorId(codInsc);
  if (!inscricao || inscricao.Usuario_ID !== usuarioId) {
    throw new AppError('Inscricao nao encontrada para este usuario', 404);
  }
  await repo.desvincularAtividade(codInsc, codAtv);
  return { mensagem: 'Atividade removida da inscricao' };
};

exports.cancelar = async (usuarioId, codInsc, perfilUsuario) => {
  const client = await pool.connect();
  let cancelada;
  let promovido = null;
  let evento;

  try {
    await client.query('BEGIN');

    const inscRes = await client.query('SELECT * FROM Inscricao WHERE "codInsc" = $1 FOR UPDATE;', [codInsc]);
    const inscricao = inscRes.rows[0];
    if (!inscricao) throw new AppError('Inscricao nao encontrada', 404);

    if (inscricao.Usuario_ID !== usuarioId && perfilUsuario !== ROLES.ADMIN) {
      const gerencia = perfilUsuario === ROLES.ORGANIZADOR
        ? await repoEventos.usuarioGerenciaEvento(usuarioId, inscricao.Evento_ID)
        : false;
      if (!gerencia) {
        throw new AppError('Voce nao tem permissao para cancelar esta inscricao', 403);
      }
    }

    if (inscricao.statusInsc === STATUS_INSCRICAO.CANCELADA) {
      throw new AppError('Esta inscricao ja esta cancelada', 400);
    }

    const evRes = await client.query('SELECT * FROM Evento WHERE id = $1 FOR UPDATE;', [inscricao.Evento_ID]);
    evento = evRes.rows[0];

    const eraConfirmada = inscricao.statusInsc === STATUS_INSCRICAO.CONFIRMADA;
    cancelada = await repo.atualizarStatus(codInsc, STATUS_INSCRICAO.CANCELADA, client);

    if (eraConfirmada) {
      const primeiroFila = await repo.obterPrimeiroFilaBloqueado(inscricao.Evento_ID, client);
      if (primeiroFila) {
        promovido = await repo.atualizarStatus(primeiroFila.codInsc, STATUS_INSCRICAO.CONFIRMADA, client);
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (promovido) {
    await notifRepo.criarParaUsuarios({
      usuarioIds: [promovido.Usuario_ID],
      eventoId: promovido.Evento_ID,
      tipo: 'SEGUNDA_CHAMADA',
      titulo: 'Vaga confirmada! (Segunda chamada)',
      mensagem: 'Uma vaga foi aberta no evento "' + (evento ? evento.nome : '') + '" e sua inscricao foi confirmada (RN006).'
    });
  }

  return {
    mensagem: 'Inscricao cancelada com sucesso',
    inscricao: cancelada,
    vagaRepassadaPara: promovido ? { codInsc: promovido.codInsc, usuarioId: promovido.Usuario_ID } : null
  };
};

exports.listarMinhas = async (usuarioId) => await repo.listarPorUsuario(usuarioId);

exports.listarPorEvento = async (eventoId, usuario) => {
  const evento = await repoEventos.buscarPorId(eventoId);
  if (!evento) throw new AppError('Evento nao encontrado', 404);
  if (usuario.role !== ROLES.ADMIN) {
    const gerencia = await repoEventos.usuarioGerenciaEvento(usuario.id, eventoId);
    if (!gerencia) throw new AppError('Voce nao tem permissao para consultar inscritos deste evento', 403);
  }
  return await repo.listarPorEvento(eventoId);
};
