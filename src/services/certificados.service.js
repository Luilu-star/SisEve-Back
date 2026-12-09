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


const path = require('path');

const LOGO_PATH = path.join(
  process.cwd(),
  'src',
  'assets',
  'siseve-logo.png'
);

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

  if (Number(cert.Usuario_ID) !== Number(actor.id) && actor.role !== ROLES.ADMIN) {
    const gerencia = actor.role === ROLES.ORGANIZADOR
      ? await repoEventos.usuarioGerenciaEvento(actor.id, cert.Evento_ID)
      : false;

    if (!gerencia) {
      throw new AppError(
        'Voce nao tem permissao para baixar o certificado de terceiros',
        403
      );
    }
  }

  return await new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 0,
      bufferPages: true
    });

    const chunks = [];

    const largura = doc.page.width;
    const altura = doc.page.height;

    const verde = '#00A960';
    const verdeEscuro = '#025B36';
    const verdeClaro = '#DDF5E5';
    const verdeSuave = '#EFF9F1';
    const cinza = '#555555';

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => {
      resolve({
        buffer: Buffer.concat(chunks),
        cert
      });
    });
    doc.on('error', reject);

    // --------------------------------------------------
    // DECORAÇÃO DOS CANTOS
    // --------------------------------------------------

    // Canto superior esquerdo
    doc.save();

    doc.opacity(0.75);
    doc.fillColor(verdeClaro);
    doc.moveTo(24, 24)
      .lineTo(250, 24)
      .bezierCurveTo(210, 75, 150, 95, 90, 125)
      .bezierCurveTo(60, 140, 40, 170, 24, 205)
      .closePath()
      .fill();

    doc.opacity(0.65);
    doc.fillColor(verdeSuave);
    doc.moveTo(24, 24)
      .lineTo(155, 24)
      .bezierCurveTo(125, 55, 85, 75, 55, 110)
      .bezierCurveTo(40, 130, 30, 150, 24, 165)
      .closePath()
      .fill();

    doc.restore();

    // Canto inferior direito
    doc.save();

    doc.opacity(0.75);
    doc.fillColor(verdeClaro);
    doc.moveTo(largura - 24, altura - 24)
      .lineTo(largura - 250, altura - 24)
      .bezierCurveTo(
        largura - 210, altura - 75,
        largura - 150, altura - 95,
        largura - 90, altura - 125
      )
      .bezierCurveTo(
        largura - 60, altura - 140,
        largura - 40, altura - 170,
        largura - 24, altura - 205
      )
      .closePath()
      .fill();

    doc.opacity(0.65);
    doc.fillColor(verdeSuave);
    doc.moveTo(largura - 24, altura - 24)
      .lineTo(largura - 155, altura - 24)
      .bezierCurveTo(
        largura - 125, altura - 55,
        largura - 85, altura - 75,
        largura - 55, altura - 110
      )
      .bezierCurveTo(
        largura - 40, altura - 130,
        largura - 30, altura - 150,
        largura - 24, altura - 165
      )
      .closePath()
      .fill();

    doc.restore();

    // --------------------------------------------------
    // MOLDURA
    // --------------------------------------------------

    doc.save();

    doc.roundedRect(24, 24, largura - 48, altura - 48, 25)
      .lineWidth(2.5)
      .stroke(verde);

    doc.roundedRect(31, 31, largura - 62, altura - 62, 20)
      .lineWidth(0.6)
      .stroke('#B8DCC4');

    doc.restore();

    // --------------------------------------------------
    // LOGO SISEVE
    // --------------------------------------------------

    doc.image(
      LOGO_PATH,
      (largura - 115) / 2,
      43,
      {
        fit: [115, 105],
        align: 'center',
        valign: 'center'
      }
    );

    // Identificação da instituição
    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor('#666666')
      .text('INSTITUTO FEDERAL DO CEARÁ', 0, 143, {
        width: largura,
        align: 'center'
      });

    // --------------------------------------------------
    // TÍTULO
    // --------------------------------------------------

    doc
      .font('Helvetica-Bold')
      .fontSize(34)
      .fillColor(verdeEscuro)
      .text('CERTIFICADO DE PARTICIPAÇÃO', 65, 169, {
        width: largura - 130,
        align: 'center',
        characterSpacing: 0.5,
        fit: true
      });

    // Linha divisória
    doc
      .moveTo(75, 226)
      .lineTo(largura - 75, 226)
      .lineWidth(1.5)
      .stroke(verde);

    // --------------------------------------------------
    // TEXTO DO CERTIFICADO
    // --------------------------------------------------

    const nomeParticipante = cert.participante_nome || 'Participante';

    const nomeEvento = cert.evento_nome || 'Evento';

    const dataEvento = cert.evento_data || 'data não informada';

    const cargaHoraria = Number(cert.cargaHoraria) || 0;

    const [ano, mes, dia] = dataEvento.split("-");
    const dataBr = `${dia}/${mes}/${ano}`;


    const textoCertificado = cert.codAtv !== null && cert.codAtv !== undefined
      ? `Certificamos que ${nomeParticipante} participou da atividade "${cert.atividade_titulo || 'Atividade'}", durante o evento "${nomeEvento}", realizado em ${cert.evento_local || 'local não informado'}, na data de ${dataBr}${cargaHoraria ? `, com carga horária de ${cargaHoraria} horas.` : '.'}`
      : `Certificamos que ${nomeParticipante} participou do evento "${nomeEvento}", realizado em ${cert.evento_local || 'local não informado'}, na data de ${dataBr}${cargaHoraria ? `, com carga horária de ${cargaHoraria} horas.` : '.'}`;

    const textoComplementar =
      'Este certificado é concedido em reconhecimento à sua participação no referido evento.';

    const areaTexto = {
      x: 90,
      y: 258,
      width: largura - 180,
      height: 135
    };

    doc
      .font('Helvetica')
      .fontSize(18)
      .fillColor('#202020')
      .text(textoCertificado, areaTexto.x, areaTexto.y, {
        width: areaTexto.width,
        align: 'center',
        lineGap: 9
      });

    const alturaTexto = doc.heightOfString(textoCertificado, {
      width: areaTexto.width,
      font: 'Helvetica',
      fontSize: 18,
      lineGap: 9,
      align: 'center'
    });

    doc
      .font('Helvetica')
      .fontSize(16)
      .fillColor('#303030')
      .text(
        textoComplementar,
        areaTexto.x,
        Math.min(areaTexto.y + alturaTexto + 22, 385),
        {
          width: areaTexto.width,
          align: 'center',
          lineGap: 6
        }
      );

    // --------------------------------------------------
    // DATA DE EMISSÃO E VALIDAÇÃO
    // --------------------------------------------------

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(cinza)
      .text(
        `Emitido em: ${cert.dataEmissao || 'Não informado'}  |  Código de validação: ${cert.codigoValidacao || cert.codCertif}  |  Registro #${cert.codCertif}`,
        70,
        438,
        {
          width: largura - 140,
          align: 'center'
        }
      );

    // --------------------------------------------------
    // ASSINATURAS
    // --------------------------------------------------

    const linhaY = 490;
    const larguraAssinatura = 285;

    const assinaturaEsquerda = 100;
    const assinaturaDireita = largura - assinaturaEsquerda - larguraAssinatura;

    // Linha da organização
    doc
      .moveTo(assinaturaEsquerda, linhaY)
      .lineTo(assinaturaEsquerda + larguraAssinatura, linhaY)
      .lineWidth(1.2)
      .stroke(verdeEscuro);

    doc
      .font('Helvetica')
      .fontSize(14)
      .fillColor(verdeEscuro)
      .text('Organização do Evento', assinaturaEsquerda, linhaY + 10, {
        width: larguraAssinatura,
        align: 'center'
      });

    // Linha da instituição
    doc
      .moveTo(assinaturaDireita, linhaY)
      .lineTo(assinaturaDireita + larguraAssinatura, linhaY)
      .lineWidth(1.2)
      .stroke(verdeEscuro);

    doc
      .font('Helvetica')
      .fontSize(14)
      .fillColor(verdeEscuro)
      .text('Instituição Promotora', assinaturaDireita, linhaY + 10, {
        width: larguraAssinatura,
        align: 'center'
      });

    doc.end();
  });
};

