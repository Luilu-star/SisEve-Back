const router = require('express').Router();
const c = require('../controllers/notificacoes.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const { idParamSchema } = require('../schemas/auth.schema');

router.get('/', authenticate, c.listar);
router.patch('/lidas', authenticate, c.marcarTodasLidas);
router.get('/:id', authenticate, validate(idParamSchema), c.obter);
router.patch('/:id/lida', authenticate, validate(idParamSchema), c.marcarLida);
router.delete('/:id', authenticate, validate(idParamSchema), c.excluir);

module.exports = router;
