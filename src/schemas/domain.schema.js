const { z } = require('zod');

const inscreverSchema = z.object({
  body: z.object({
    eventoId: z.number().int().positive('eventoId invalido'),
    codAtv: z.number().int().positive('codAtv invalido').optional()
  })
});

const codInscParamSchema = z.object({
  params: z.object({ codInsc: z.string().regex(/^\d+$/, 'codInsc deve ser numerico').transform(Number) })
});

const eventoIdParamSchema = z.object({
  params: z.object({ eventoId: z.string().regex(/^\d+$/, 'eventoId deve ser numerico').transform(Number) })
});

const inscricaoAtividadeBodySchema = z.object({
  params: z.object({ codInsc: z.string().regex(/^\d+$/).transform(Number) }),
  body: z.object({ codAtv: z.number().int().positive('codAtv invalido') })
});

const inscricaoAtividadeDeleteSchema = z.object({
  params: z.object({
    codInsc: z.string().regex(/^\d+$/).transform(Number),
    codAtv: z.string().regex(/^\d+$/).transform(Number)
  })
});

const criarAtividadeSchema = z.object({
  body: z.object({
    titulo: z.string().trim().min(2, 'Titulo obrigatorio').max(45),
    descricao: z.string().trim().max(255).optional().default(''),
    capacidade: z.number().int().positive('Capacidade deve ser maior que zero'),
    eventoId: z.number().int().positive('eventoId invalido'),
    dataAtividade: z.string().trim().max(45).optional().nullable(),
    horarioInicio: z.string().trim().max(45).optional().nullable(),
    horarioFim: z.string().trim().max(45).optional().nullable()
  })
});

const atualizarAtividadeSchema = z.object({
  params: z.object({ codAtv: z.string().regex(/^\d+$/).transform(Number) }),
  body: z.object({
    titulo: z.string().trim().min(2).max(45).optional(),
    descricao: z.string().trim().max(255).optional(),
    capacidade: z.number().int().positive().optional(),
    dataAtividade: z.string().trim().max(45).optional().nullable(),
    horarioInicio: z.string().trim().max(45).optional().nullable(),
    horarioFim: z.string().trim().max(45).optional().nullable()
  }).refine((d) => Object.keys(d).length > 0, { message: 'Informe ao menos um campo' })
});

const codAtvParamSchema = z.object({
  params: z.object({ codAtv: z.string().regex(/^\d+$/).transform(Number) })
});

const registrarPresencaSchema = z.object({
  body: z.object({
    usuarioId: z.number().int().positive('usuarioId invalido'),
    eventoId: z.number().int().positive('eventoId invalido'),
    codAtv: z.number().int().positive('codAtv invalido').nullable(),
    etapa: z.string().trim().min(1).max(45).optional().default('Geral'),
    isPresente: z.boolean()
  })
});

const atualizarPresencaSchema = z.object({
  params: z.object({ id: z.string().regex(/^\d+$/).transform(Number) }),
  body: z.object({
    isPresente: z.boolean().optional(),
    etapa: z.string().trim().min(1).max(45).optional()
  }).refine((d) => Object.keys(d).length > 0, { message: 'Informe isPresente ou etapa' })
});

const listarPresencasQuerySchema = z.object({
  query: z.object({
    eventoId: z.string().regex(/^\d+$/, 'eventoId obrigatorio e numerico').transform(Number),
    codAtv: z.string().regex(/^\d+$/).transform(Number).optional()
  })
});

const gerarCertificadoSchema = z.object({
  body: z.object({
    eventoId: z.number().int().positive('eventoId invalido'),
    codAtv: z.number().int().positive('codAtv invalido').nullable(),
    usuarioId: z.number().int().positive('usuarioId invalido').optional()
  })
});

const validarCertificadoParamSchema = z.object({
  params: z.object({ codCertif: z.string().trim().min(1).max(64) })
});

const codCertifNumericParamSchema = z.object({
  params: z.object({ codCertif: z.string().regex(/^\d+$/).transform(Number) })
});

const updateNotificacaoPrefSchema = z.object({
  body: z.object({
    email: z.boolean().optional(),
    sistema: z.boolean().optional(),
    alteracaoEvento: z.boolean().optional()
  }).refine((d) => Object.keys(d).length > 0, { message: 'Informe ao menos uma preferencia' })
});

const suporteSchema = z.object({
  body: z.object({
    categoria: z.string().trim().min(2).max(45),
    assunto: z.string().trim().min(3).max(120),
    descricao: z.string().trim().min(10).max(2000)
  })
});

module.exports = {
  inscreverSchema,
  codInscParamSchema,
  eventoIdParamSchema,
  inscricaoAtividadeBodySchema,
  inscricaoAtividadeDeleteSchema,
  criarAtividadeSchema,
  atualizarAtividadeSchema,
  codAtvParamSchema,
  registrarPresencaSchema,
  atualizarPresencaSchema,
  listarPresencasQuerySchema,
  gerarCertificadoSchema,
  validarCertificadoParamSchema,
  codCertifNumericParamSchema,
  updateNotificacaoPrefSchema,
  suporteSchema
};
