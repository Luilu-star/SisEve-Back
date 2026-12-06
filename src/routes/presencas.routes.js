const router = require('express').Router();
const c = require('../controllers/presencas.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { ROLES } = require('../constants/roles');
const {
  registrarPresencaSchema,
  atualizarPresencaSchema,
  listarPresencasQuerySchema,
  eventoIdParamSchema,
  codAtvParamSchema
} = require('../schemas/domain.schema');

router.post('/', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(registrarPresencaSchema), c.registrar);
router.get('/', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(listarPresencasQuerySchema), c.listar);
router.get('/evento/:eventoId', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(eventoIdParamSchema), c.listarPorEvento);
router.get('/atividade/:codAtv', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(codAtvParamSchema), c.listarPorAtividade);
router.put('/:id', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(atualizarPresencaSchema), c.corrigir);
router.patch('/:id', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(atualizarPresencaSchema), c.corrigir);

module.exports = router;
