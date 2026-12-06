const router = require('express').Router();
const c = require('../controllers/auth.controller');
const nc = require('../controllers/notificacoes.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { authLimiter, otpLimiter } = require('../middlewares/rateLimit.middleware');
const { upload } = require('../middlewares/upload.middleware');
const { ROLES } = require('../constants/roles');
const {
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
} = require('../schemas/auth.schema');
const { updateNotificacaoPrefSchema } = require('../schemas/domain.schema');

router.post('/send-verification', otpLimiter, validate(sendOtpSchema), c.sendVerification);
router.post('/verify-email', authLimiter, validate(verifyOtpSchema), c.verifyEmail);
router.post('/register', authLimiter, validate(registrarSchema), c.registrar);
router.post('/login', authLimiter, validate(loginSchema), c.login);
router.post('/google', authLimiter, validate(googleLoginSchema), c.loginGoogle);
router.post('/refresh', authLimiter, c.refresh);

router.post('/forgot-password', otpLimiter, validate(sendOtpSchema), c.forgotPassword);
router.post('/verify-reset-code', authLimiter, validate(verifyOtpSchema), c.verifyResetCode);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), c.resetPassword);

router.post('/logout', authenticate, c.logout);
router.post('/logout-all', authenticate, c.logoutAll);
router.get('/sessions', authenticate, c.listarSessoes);
router.delete('/sessions/:id', authenticate, validate(sessionIdParamSchema), c.revogarSessao);

router.get('/me', authenticate, c.me);
router.patch('/me', authenticate, validate(updateMeSchema), c.updateMe);
router.put('/me/password', authenticate, validate(updatePasswordSchema), c.updateMyPassword);
router.post('/me/avatar', authenticate, upload.single('avatar'), c.uploadAvatar);
router.delete('/me/avatar', authenticate, c.removeAvatar);
router.delete('/me', authenticate, c.deleteMe);
router.get('/me/notificacoes', authenticate, nc.obterPreferencias);
router.put('/me/notificacoes', authenticate, validate(updateNotificacaoPrefSchema), nc.salvarPreferencias);

router.get('/', authenticate, authorize(ROLES.ADMIN), validate(listUsersQuerySchema), c.listar);
router.get('/active', authenticate, authorize(ROLES.ADMIN, ROLES.ORGANIZADOR), c.listarA);
router.get('/buscar', authenticate, authorize(ROLES.ADMIN), validate(buscaEmailSchema), c.buscaE);
router.get('/:id', authenticate, authorize(ROLES.ADMIN), validate(idParamSchema), c.buscaID);
router.patch('/:id', authenticate, authorize(ROLES.ADMIN), validate(updateAdminUserSchema), c.adminUpdateUser);
router.patch('/:id/role', authenticate, authorize(ROLES.ADMIN), validate(updateAdminRoleSchema), c.adminUpdateRole);
router.patch('/:id/status', authenticate, authorize(ROLES.ADMIN), validate(updateAdminStatusSchema), c.adminUpdateStatus);

module.exports = router;
