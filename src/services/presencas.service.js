
const repo = require('../repositories/presencas.repository');
const repoInscricoes = require('../repositories/inscricoes.repository');
const repoAtividades = require('../repositories/atividades.repository');
const repoEventos = require('../repositories/eventos.repository');
const AppError = require('../helpers/AppError');
const { ROLES } = require('../constants/roles');
const { STATUS_INSCRICAO } = require('../constants/inscricaoStatus');
const { intervalsOverlap, parseEventDateTime } = require('../helpers/dateUtils');

function verificarPrazoCorrecao(evento) {
  const diasPrazo = Number(process.env.PRESENCE_CORRECTION_DAYS || 7);
  const inicio = parseEventDateTime(
    evento.dataFim || evento.data,
    evento.horarioFim || evento.horario
  );

  if (!inicio) return;

  const limite = new Date(
    inicio.getTime() + diasPrazo * 24 * 60 * 60 * 1000
  );

  if (Date.now() > limite.getTime()) {
    throw new AppError(
      'Prazo institucional (' + diasPrazo + ') dias para alteracao de presenca expirado (RN010)',
      400
    );
  }
}

async function verificarGestaoEvento(eventoId, usuario) {
  const evento = await repoEventos.buscarPorId(eventoId);

  if (!evento) {
    throw new AppError('Evento nao encontrado', 404);
  }

  if (usuario.role !== ROLES.ADMIN) {
    const gerencia = await repoEventos.usuarioGerenciaEvento(
      usuario.id,
      eventoId
    );

    if (!gerencia) {
      throw new AppError('Voce nao gerencia este evento', 403);
    }
  }

  return evento;
}

async function verificarInscricaoConfirmada(usuarioId, eventoId) {
  const inscricao = await repoInscricoes.buscarInscricaoAtiva(
    usuarioId,
    eventoId
  );

  if (!inscricao || inscricao.statusInsc !== STATUS_INSCRICAO.CONFIRMADA) {
    throw new AppError(
      'Nao e permitido registrar frequencia para usuarios sem inscricao confirmada (RN009)',
      400
    );
  }

  return inscricao;
}

async function verificarVinculoAtividade(usuarioId, eventoId, codAtv) {
  const vinculado = await repoInscricoes.possuiVinculoAtividade(
    usuarioId,
    eventoId,
    codAtv
  );

  if (!vinculado) {
    throw new AppError(
      'Participante nao esta inscrito nesta atividade. Nao e permitido registrar presenca ou falta.',
      400
    );
  }
}

async function verificarConflitoHorario(usuarioId, codAtv, atividade) {
  if (
    !atividade.dataAtividade ||
    !atividade.horarioInicio ||
    !atividade.horarioFim
  ) {
    return;
  }

  const inicioAtual = parseEventDateTime(
    atividade.dataAtividade,
    atividade.horarioInicio
  );

  const fimAtual = parseEventDateTime(
    atividade.dataAtividade,
    atividade.horarioFim
  );

  const anteriores = await repo.listarPresencasPositivasUsuario(usuarioId);

  for (const anterior of anteriores) {
    // Frequências gerais não representam presença em uma atividade.
    if (anterior.codAtv == null) continue;

    if (Number(anterior.codAtv) === Number(codAtv)) continue;

    if (
      anterior.dataAtividade &&
      anterior.horarioInicio &&
      anterior.horarioFim
    ) {
      const inicioAnterior = parseEventDateTime(
        anterior.dataAtividade,
        anterior.horarioInicio
      );

      const fimAnterior = parseEventDateTime(
        anterior.dataAtividade,
        anterior.horarioFim
      );

      if (intervalsOverlap(
        inicioAtual,
        fimAtual,
        inicioAnterior,
        fimAnterior
      )) {
        throw new AppError(
          'Participante ja possui presenca em outra atividade no mesmo horario (RN011)',
          400
        );
      }
    }
  }
}

exports.registrar = async (
  { usuarioId, eventoId, codAtv, etapa, isPresente },
  usuarioResponsavel
) => {
  const evento = await verificarGestaoEvento(
    eventoId,
    usuarioResponsavel
  );

  verificarPrazoCorrecao(evento);

  await verificarInscricaoConfirmada(usuarioId, eventoId);

  const atividades = await repoAtividades.listarPorEvento(eventoId);
  const eventoPossuiAtividades = atividades.length > 0;

  let atividade = null;
  let codAtvFinal = null;

  if (eventoPossuiAtividades) {
    if (codAtv == null || codAtv === '') {
      throw new AppError(
        'Selecione uma atividade para registrar a frequencia deste evento',
        400
      );
    }

    const codAtvNumero = Number(codAtv);

    if (!Number.isInteger(codAtvNumero) || codAtvNumero <= 0) {
      throw new AppError('Codigo de atividade invalido', 400);
    }

    atividade = await repoAtividades.buscarPorId(codAtvNumero);

    if (!atividade || Number(atividade.Evento_ID) !== Number(eventoId)) {
      throw new AppError(
        'Atividade informada nao pertence ao evento selecionado',
        400
      );
    }

    await verificarVinculoAtividade(
      usuarioId,
      eventoId,
      codAtvNumero
    );

    codAtvFinal = codAtvNumero;

    if (isPresente) {
      await verificarConflitoHorario(
        usuarioId,
        codAtvFinal,
        atividade
      );
    }
  } else if (codAtv != null && codAtv !== '') {
    throw new AppError(
      'Este evento nao possui atividades. A frequencia deve ser registrada como frequencia geral.',
      400
    );
  }

  return repo.registrarPresenca({
    usuarioId,
    eventoId,
    codAtv: codAtvFinal,
    etapa: etapa || 'Geral',
    isPresente: Boolean(isPresente),
    updatedBy: usuarioResponsavel.id
  });
};

exports.corrigir = async (id, dados, usuarioResponsavel) => {
  const atual = await repo.buscarPorId(id);

  if (!atual) {
    throw new AppError('Registro de presenca nao encontrado', 404);
  }

  const evento = await verificarGestaoEvento(
    atual.Evento_ID,
    usuarioResponsavel
  );

  verificarPrazoCorrecao(evento);

  await verificarInscricaoConfirmada(
    atual.Usuario_ID,
    atual.Evento_ID
  );

  const atividades = await repoAtividades.listarPorEvento(
    atual.Evento_ID
  );

  if (atual.codAtv == null) {
    if (atividades.length > 0) {
      throw new AppError(
        'Este registro e de frequencia geral, mas o evento agora possui atividades. Nao e possivel corrigi-lo neste modo.',
        400
      );
    }
  } else {
    const atividade = await repoAtividades.buscarPorId(atual.codAtv);

    if (
      !atividade ||
      Number(atividade.Evento_ID) !== Number(atual.Evento_ID)
    ) {
      throw new AppError(
        'Atividade nao encontrada ou nao pertence ao evento',
        400
      );
    }

    await verificarVinculoAtividade(
      atual.Usuario_ID,
      atual.Evento_ID,
      atual.codAtv
    );
  }

  return repo.atualizarPorId(id, {
    ...dados,
    updatedBy: usuarioResponsavel.id
  });
};

exports.listarFrequencia = async (
  eventoId,
  codAtv,
  usuarioResponsavel
) => {
  await verificarGestaoEvento(eventoId, usuarioResponsavel);

  return repo.listarFrequencia(
    eventoId,
    codAtv || null
  );
};
  