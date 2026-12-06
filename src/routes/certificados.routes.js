const router = require('express').Router();
const c = require('../controllers/certificados.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const {
  gerarCertificadoSchema,
  validarCertificadoParamSchema
} = require('../schemas/domain.schema');

router.post('/gerar', authenticate, validate(gerarCertificadoSchema), c.gerar);
router.get('/validar/:codCertif', validate(validarCertificadoParamSchema), c.validar);
router.get('/meus', authenticate, c.listarMeus);
router.get('/:codCertif/download', authenticate, validate(validarCertificadoParamSchema), c.download);

module.exports = router;
