const { z } = require('zod');
const { ROLES_LISTA, ROLES } = require('../constants/roles');

const registrarSchema = z.object({
  body: z.object({
    nome: z.string().trim().min(3, 'Nome deve ter no minimo 3 caracteres').max(45),
    email: z.string().trim().toLowerCase().email('E-mail invalido').max(90),
    senha: z.string().min(6, 'Senha deve ter no minimo 6 caracteres').max(100),
    cpf: z.string().trim().regex(/^\d{11}$/, 'CPF deve ter exatamente 11 digitos numericos'),
    desc: z.enum(ROLES_LISTA, { message: 'Perfil invalido. Use: ' + ROLES_LISTA.join(', ') }),
    key: z.string().trim().max(45).optional().default(''),
    adminCode: z.string().optional()
  }).refine((data) => data.desc === ROLES.EXTERNO || (data.key && data.key.trim().length > 0), {
    message: 'Chave de identificacao (matricula/SIAPE) e obrigatoria para este perfil',
    path: ['key']
  }).refine((data) => data.desc !== ROLES.ADMIN || (data.adminCode && data.adminCode.trim() !== ''), {
    message: 'adminCode e obrigatorio para cadastro de admin',
    path: ['adminCode']
  })
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email('E-mail invalido').optional(),
    identificador: z.string().trim().min(3, 'Informe e-mail ou SIAPE').optional(),
    senha: z.string().min(1, 'Senha e obrigatoria')
  }).refine((data) => Boolean(data.email || data.identificador), {
    message: 'Informe e-mail ou identificador (SIAPE)',
    path: ['email']
  })
});

const googleLoginSchema = z.object({
  body: z.object({ idToken: z.string().trim().min(10, 'idToken do Google obrigatorio') })
});

const sendOtpSchema = z.object({
  body: z.object({ email: z.string().trim().toLowerCase().email('E-mail invalido').max(90) })
});

const verifyOtpSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email('E-mail invalido').max(90),
    codigo: z.string().trim().regex(/^\d{5}$/, 'Codigo deve possuir exatamente 5 digitos')
  })
});

const resetPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email('E-mail invalido').max(90),
    codigo: z.string().trim().regex(/^\d{5}$/, 'Codigo deve possuir exatamente 5 digitos'),
    novaSenha: z.string().min(8, 'Nova senha deve ter no minimo 8 caracteres').max(100)
  })
});

const updateMeSchema = z.object({
  body: z.object({
    nome: z.string().trim().min(3).max(45).optional(),
    bio: z.string().trim().max(1000).optional().nullable(),
    featuredEventIds: z.array(z.number().int().positive()).max(2).optional(),
    idioma: z.string().trim().max(20).optional(),
    fusoHorario: z.string().trim().max(60).optional()
  }).refine((d) => Object.keys(d).length > 0, { message: 'Informe ao menos um campo para atualizar' })
});

const updatePasswordSchema = z.object({
  body: z.object({
    senhaAtual: z.string().min(1, 'Senha atual e obrigatoria'),
    novaSenha: z.string().min(8, 'Nova senha deve ter no minimo 8 caracteres').max(100)
  })
});

const updateAdminUserSchema = z.object({
  params: z.object({ id: z.string().regex(/^\d+$/, 'ID deve ser numerico').transform(Number) }),
  body: z.object({
    nome: z.string().trim().min(3).max(45).optional(),
    key: z.string().trim().min(1).max(45).optional()
  }).refine((d) => Object.keys(d).length > 0, { message: 'Informe ao menos um campo para atualizar' })
});

const updateAdminRoleSchema = z.object({
  params: z.object({ id: z.string().regex(/^\d+$/, 'ID deve ser numerico').transform(Number) }),
  body: z.object({ desc: z.enum(ROLES_LISTA, { message: 'Perfil invalido' }) })
});

const updateAdminStatusSchema = z.object({
  params: z.object({ id: z.string().regex(/^\d+$/, 'ID deve ser numerico').transform(Number) }),
  body: z.object({
    isActive: z.boolean(),
    suspendedUntil: z.string().datetime().optional().nullable()
  })
});

const buscaEmailSchema = z.object({
  query: z.object({ email: z.string().trim().toLowerCase().email('E-mail invalido') })
});

const listUsersQuerySchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/).transform(Number).optional(),
    limit: z.string().regex(/^\d+$/).transform(Number).optional(),
    role: z.enum(ROLES_LISTA).optional(),
    ativo: z.enum(['true', 'false']).optional(),
    nome: z.string().trim().optional()
  })
});

const idParamSchema = z.object({
  params: z.object({ id: z.string().regex(/^\d+$/, 'ID deve ser numerico').transform(Number) })
});

const sessionIdParamSchema = z.object({
  params: z.object({ id: z.string().trim().min(4, 'ID de sessao invalido') })
});

module.exports = {
  registrarSchema,
  loginSchema,
  googleLoginSchema,
  sendOtpSchema,
  verifyOtpSchema,
  resetPasswordSchema,
  updateMeSchema,
  updatePasswordSchema,
  updateAdminUserSchema,
  updateAdminRoleSchema,
  updateAdminStatusSchema,
  buscaEmailSchema,
  listUsersQuerySchema,
  idParamSchema,
  sessionIdParamSchema
};
