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
  const inicio = parseEventDateTime(evento.dataFim || evento.data, evento.horarioFim || evento.horario);
  if (!inicio) return;
  const limite = new Date(inicio.getTime() + diasPrazo * 24 * 60 * 60 * 1000);
  if (Date.now() > limite.getTime()) {
    throw new AppError('Prazo institucional (' + diasPrazo + ' dias) para alteracao de presenca expirado (RN010)', 400);
  }
}

async function verificarGestaoEvento(eventoId, usuario) {
  const evento = await repoEventos.buscarPorId(eventoId);
  if (!evento) throw new AppError('Evento nao encontrado', 404);
  if (usuario.role !== ROLES.ADMIN) {
    const gerencia = await repoEventos.usuarioGerenciaEvento(usuario.id, eventoId);
    if (!gerencia) throw new AppError('Voce nao gerencia este evento', 403);
  }
  return evento;
}

exports.registrar = async ({ usuarioId, eventoId, codAtv, etapa, isPresente }, usuarioResponsavel) => {
  const evento = await verificarGestaoEvento(eventoId, usuarioResponsavel);
  verificarPrazoCorrecao(evento);

  const inscricao = await repoInscricoes.buscarInscricaoAtiva(usuarioId, eventoId);
  if (!inscricao || inscricao.statusInsc !== STATUS_INSCRICAO.CONFIRMADA) {
    throw new AppError('Nao e permitido registrar presenca para usuarios sem inscricao confirmada (RN009)', 400);
  }

  const atv = await repoAtividades.buscarPorId(codAtv);
  if (!atv) throw new AppError('Atividade nao encontrada', 404);
  if (atv.Evento_ID !== eventoId) {
    throw new AppError('Atividade informada nao pertence ao evento selecionado', 400);
  }

  // RN011: Impede presenca simultanea em duas atividades no mesmo horario
  if (isPresente && atv.dataAtividade && atv.horarioInicio && atv.horarioFim) {
    const sA = parseEventDateTime(atv.dataAtividade, atv.horarioInicio);
    const eA = parseEventDateTime(atv.dataAtividade, atv.horarioFim);
    const anteriores = await repo.listarPresencasPositivasUsuario(usuarioId);
    for (const prev of anteriores) {
      if (prev.codAtv === codAtv) continue;
      if (prev.dataAtividade && prev.horarioInicio && prev.horarioFim) {
        const sB = parseEventDateTime(prev.dataAtividade, prev.horarioInicio);
        const eB = parseEventDateTime(prev.dataAtividade, prev.horarioFim);
        if (intervalsOverlap(sA, eA, sB, eB)) {
          throw new AppError('Participante ja possui presenca em outra atividade no mesmo horario (RN011)', 400);
        }
      }
    }
  }

  return await repo.registrarPresenca({
    usuarioId,
    eventoId,
    codAtv,
    etapa,
    isPresente: Boolean(isPresente),
    updatedBy: usuarioResponsavel.id
  });
};

exports.corrigir = async (id, dados, usuarioResponsavel) => {
  const atual = await repo.buscarPorId(id);
  if (!atual) throw new AppError('Registro de presenca nao encontrado', 404);
  const evento = await verificarGestaoEvento(atual.Evento_ID, usuarioResponsavel);
  verificarPrazoCorrecao(evento);

  return await repo.atualizarPorId(id, {
    ...dados,
    updatedBy: usuarioResponsavel.id
  });
};

exports.listarFrequencia = async (eventoId, codAtv, usuarioResponsavel) => {
  await verificarGestaoEvento(eventoId, usuarioResponsavel);
  return await repo.listarFrequencia(eventoId, codAtv || null);
};
