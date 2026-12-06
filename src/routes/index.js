const router = require('express').Router();
const pool = require('../config/db');
const { isDbReady } = require('../helpers/healthState');

router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    servico: 'SisEve-Back API'
  });
});

router.get('/health/ready', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ready', db: 'connected', initialized: isDbReady() });
  } catch (err) {
    res.status(503).json({ status: 'unavailable', db: 'disconnected', erro: err.message });
  }
});

router.use('/auth', require('./auth.routes'));
router.use('/eventos', require('./eventos.routes'));
router.use('/inscricoes', require('./inscricoes.routes'));
router.use('/atividades', require('./atividades.routes'));
router.use('/presencas', require('./presencas.routes'));
router.use('/certificados', require('./certificados.routes'));
router.use('/notificacoes', require('./notificacoes.routes'));
router.use('/suporte', require('./suporte.routes'));
router.use('/admin', require('./admin.routes'));

module.exports = router;
