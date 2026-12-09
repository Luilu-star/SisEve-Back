const PDFDocument = require('pdfkit');
const repo = require('../repositories/certificados.repository');
const repoPresenca = require('../repositories/presencas.repository');
const repoInscricoes = require('../repositories/inscricoes.repository');
const repoAtividades = require('../repositories/atividades.repository');
const repoEventos = require('../repositories/eventos.repository');
const notifRepo = require('../repositories/notificacoes.repository');
const AppError = require('../helpers/AppError');
const { ROLES } = require('../constants/roles');
const { STATUS_INSCRICAO } = require('../constants/inscricaoStatus');
const { generateCertificateCode } = require('../helpers/cryptoTokens');


exports.gerar = async (actor, eventoId, codAtv, targetUsuarioId = null) => {
  const destinatarioId =
    targetUsuarioId &&
    (actor.role === ROLES.ADMIN || actor.role === ROLES.ORGANIZADOR)
      ? targetUsuarioId
      : actor.id;

  if (destinatarioId !== actor.id && actor.role === ROLES.ORGANIZADOR) {
    const gerencia = await repoEventos.usuarioGerenciaEvento(actor.id, eventoId);
    if (!gerencia) throw new AppError('Voce nao gerencia este evento', 403);
  }

  const evento = await repoEventos.buscarPorId(eventoId);
  if (!evento) throw new AppError('Evento nao encontrado', 404);

  const atividadeId = codAtv ?? null;
  let atv = null;

  if (atividadeId !== null) {
    atv = await repoAtividades.buscarPorId(atividadeId);

    if (!atv || Number(atv.Evento_ID) !== Number(eventoId)) {
      throw new AppError('Atividade nao pertence ao evento informado', 400);
    }
  } else {
    const atividadesEvento = await repoAtividades.listarPorEvento(eventoId);

    if (atividadesEvento.length > 0) {
      throw new AppError(
        'Este evento possui atividades. Selecione uma para emitir o certificado.',
        400
      );
    }
  }

  const inscricao = await repoInscricoes.buscarInscricaoAtiva(
    destinatarioId,
    eventoId
  );

  if (
    !inscricao ||
    String(inscricao.statusInsc) !== String(STATUS_INSCRICAO.CONFIRMADA)
  ) {
    throw new AppError(
      'Inscricao confirmada nao encontrada para este participante',
      404
    );
  }

  const presenca = await repoPresenca.verificarPresenca(
    destinatarioId,
    eventoId,
    atividadeId
  );

  if (!presenca) {
    throw new AppError(
      atividadeId !== null
        ? 'Certificado nao disponivel: presenca nao confirmada nesta atividade (RN007)'
        : 'Certificado nao disponivel: presenca geral no evento nao confirmada (RN007)',
      400
    );
  }

  const jaEmitido = await repo.buscarExistente(
    destinatarioId,
    eventoId,
    atividadeId
  );

  if (jaEmitido) {
    return await repo.buscarPorCodigoOuId(jaEmitido.codCertif);
  }

  const dataEmissao = new Date().toLocaleDateString('pt-BR');
  const codigoValidacao = generateCertificateCode();

  const emitido = await repo.emitir({
    dataEmissao,
    codAtv: atividadeId,
    codInsc: inscricao.codInsc,
    eventoId,
    usuarioId: destinatarioId,
    codigoValidacao,
    cargaHoraria: evento.cargaHoraria || 0
  });

  const descricaoCertificado = atv
    ? 'da atividade "' + atv.titulo + '"'
    : 'de participação geral no evento';

  await notifRepo.criarParaUsuarios({
    usuarioIds: [destinatarioId],
    eventoId,
    tipo: 'CERTIFICADO_DISPONIVEL',
    titulo: 'Certificado disponivel: ' + evento.nome,
    mensagem:
      'Seu certificado ' + descricaoCertificado +
      ' foi emitido. Codigo: ' + codigoValidacao
  });

  return await repo.buscarPorCodigoOuId(emitido.codCertif);
};


exports.validar = async (codigoOuId) => {
  const cert = await repo.buscarPorCodigoOuId(codigoOuId);

  if (!cert) {
    throw new AppError('Certificado nao encontrado ou invalido', 404);
  }

  return {
    valido: true,
    codCertif: String(cert.codCertif),
    codigoValidacao: cert.codigoValidacao,
    mensagem: 'Certificado autêntico, emitido e registrado no SisEve.',

    participanteNome: cert.participante_nome,

    eventoNome: cert.evento_nome,
    eventoLocal: cert.evento_local,
    eventoData: cert.evento_data,

    atividadeNome: cert.atividade_titulo || null,
    atividadeDescricao: cert.atividade_descricao || null,

    tipoCertificado: cert.codAtv !== null ? 'atividade' : 'geral',
    cargaHoraria: cert.cargaHoraria,

    dataEmissao: cert.dataEmissao,
    instituicaoEmissora: 'Instituto Federal do Ceará — Campus Cedro'
  };
};

exports.listarMeus = async (usuarioId) => await repo.listarPorUsuario(usuarioId);

exports.gerarPdfBuffer = async (codigoOuId, actor) => {
  const cert = await repo.buscarPorCodigoOuId(codigoOuId);
  if (!cert) throw new AppError('Certificado nao encontrado', 404);

  if (cert.Usuario_ID !== actor.id && actor.role !== ROLES.ADMIN) {
    const gerencia = actor.role === ROLES.ORGANIZADOR
      ? await repoEventos.usuarioGerenciaEvento(actor.id, cert.Evento_ID)
      : false;
    if (!gerencia) {
      throw new AppError('Voce nao tem permissao para baixar o certificado de terceiros', 403);
    }
  }

  return await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 50 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve({ buffer: Buffer.concat(chunks), cert }));
    doc.on('error', reject);

    doc.rect(24, 24, doc.page.width - 48, doc.page.height - 48).lineWidth(3).stroke('#28623B');
    doc.rect(32, 32, doc.page.width - 64, doc.page.height - 64).lineWidth(1).stroke('#8FB59D');

    doc.fillColor('#28623B').fontSize(16).text('INSTITUTO FEDERAL DO CEARA - CAMPUS CEDRO', { align: 'center' });
    doc.moveDown(0.6);
    doc.fillColor('#141B16').fontSize(32).text('CERTIFICADO DE PARTICIPACAO', { align: 'center' });
    doc.moveDown(1.4);

    const textoCertificado = cert.codAtv
  ? 'Certificamos que ' + cert.participante_nome +
    ' participou da atividade "' + cert.atividade_titulo +
    '" durante o evento "' + cert.evento_nome +
    '", realizado em ' + cert.evento_local +
    ' na data de ' + cert.evento_data +
    (cert.cargaHoraria ? ', com carga horaria de ' + cert.cargaHoraria + 'h.' : '.')
  : 'Certificamos que ' + cert.participante_nome +
    ' participou do evento "' + cert.evento_nome +
    '", realizado em ' + cert.evento_local +
    ' na data de ' + cert.evento_data +
    (cert.cargaHoraria ? ', com carga horaria de ' + cert.cargaHoraria + 'h.' : '.');

    doc.fontSize(15).fillColor('#2B2B2B').text(
      textoCertificado,
      { align: 'center', lineGap: 6 }
    );

    doc.moveDown(2);
    doc.fontSize(12).fillColor('#4A4A4A').text('Emitido em: ' + cert.dataEmissao, { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('#28623B').text(
      'Codigo de verificacao: ' + (cert.codigoValidacao || cert.codCertif) + ' (Registro #' + cert.codCertif + ')',
      { align: 'center' }
    );

    doc.end();
  });
};
