const router = require('express').Router();
const c = require('../controllers/atividades.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { ROLES } = require('../constants/roles');
const {
  criarAtividadeSchema,
  atualizarAtividadeSchema,
  codAtvParamSchema,
  eventoIdParamSchema
} = require('../schemas/domain.schema');

router.get('/evento/:eventoId', validate(eventoIdParamSchema), c.listarPorEvento);
router.get('/:codAtv', validate(codAtvParamSchema), c.obter);
router.post('/', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(criarAtividadeSchema), c.criar);
router.put('/:codAtv', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(atualizarAtividadeSchema), c.atualizar);
router.delete('/:codAtv', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(codAtvParamSchema), c.excluir);

module.exports = router;
