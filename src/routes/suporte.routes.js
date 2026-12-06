const router = require('express').Router();
const c = require('../controllers/suporte.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const { suporteSchema } = require('../schemas/domain.schema');

router.post('/', authenticate, validate(suporteSchema), c.criar);
router.get('/meus', authenticate, c.listarMeus);

module.exports = router;
