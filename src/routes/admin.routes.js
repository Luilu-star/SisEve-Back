const router = require('express').Router();
const c = require('../controllers/admin.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { ROLES } = require('../constants/roles');

router.get('/metricas', authenticate, authorize(ROLES.ADMIN), c.metricas);
router.get('/audit-logs', authenticate, authorize(ROLES.ADMIN), c.auditLogs);

module.exports = router;
