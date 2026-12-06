const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const routes = require('./src/routes');
const errorHandler = require('./src/middlewares/errorHandler');
const AppError = require('./src/helpers/AppError');
const { apiLimiter } = require('./src/middlewares/rateLimit.middleware');

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const rawOrigin = process.env.CORS_ORIGIN || '*';
const allowAllOrigins = rawOrigin === '*';
const allowedOrigins = allowAllOrigins ? [] : rawOrigin.split(',').map((o) => o.trim()).filter(Boolean);

app.use(cors({
  origin: allowAllOrigins
    ? true
    : (origin, cb) => (!origin || allowedOrigins.includes(origin) ? cb(null, true) : cb(new AppError('Origem nao permitida pelo CORS', 403))),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));

if (process.env.NODE_ENV !== 'test') {
  app.use('/api', apiLimiter);
}

app.use('/api/uploads', express.static(path.join(__dirname, 'uploads'), {
  fallthrough: true,
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');
  }
}));

app.use('/api', routes);

app.use((req, res, next) => {
  next(new AppError('Rota nao encontrada: ' + req.method + ' ' + req.originalUrl, 404));
});

app.use(errorHandler);
module.exports = app;
