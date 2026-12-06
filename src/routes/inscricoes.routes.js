const router = require('express').Router();
const c = require('../controllers/inscricoes.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { ROLES } = require('../constants/roles');
const {
  inscreverSchema,
  codInscParamSchema,
  eventoIdParamSchema,
  inscricaoAtividadeBodySchema,
  inscricaoAtividadeDeleteSchema
} = require('../schemas/domain.schema');

router.post('/', authenticate, validate(inscreverSchema), c.inscrever);
router.post('/:codInsc/atividades', authenticate, validate(inscricaoAtividadeBodySchema), c.vincularAtividade);
router.delete('/:codInsc/atividades/:codAtv', authenticate, validate(inscricaoAtividadeDeleteSchema), c.desvincularAtividade);
router.delete('/:codInsc', authenticate, validate(codInscParamSchema), c.cancelar);
router.get('/minhas', authenticate, c.listarMinhas);
router.get('/evento/:eventoId', authenticate, authorize(ROLES.ORGANIZADOR, ROLES.ADMIN), validate(eventoIdParamSchema), c.listarPorEvento);

module.exports = router;
