const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const multer = require('multer');
const AppError = require('../helpers/AppError');

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new AppError('Formato de imagem nao permitido. Use JPG, PNG ou WEBP.', 400));
    }
    cb(null, true);
  }
});

function detectImageExtension(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

function saveValidatedImage(file, subfolder) {
  if (!file || !file.buffer) throw new AppError('Nenhum arquivo enviado', 400);
  const ext = detectImageExtension(file.buffer);
  if (!ext) throw new AppError('Arquivo nao corresponde a uma imagem JPG, PNG ou WEBP valida', 400);

  const safeFolder = subfolder === 'banners' ? 'banners' : 'avatars';
  const dir = path.join(__dirname, '..', '..', 'uploads', safeFolder);
  fs.mkdirSync(dir, { recursive: true });

  const filename = crypto.randomBytes(16).toString('hex') + '.' + ext;
  fs.writeFileSync(path.join(dir, filename), file.buffer);
  return '/api/uploads/' + safeFolder + '/' + filename;
}

function removeUploadedImage(publicUrl) {
  if (!publicUrl || typeof publicUrl !== 'string') return;
  const prefix = '/api/uploads/';
  if (!publicUrl.startsWith(prefix)) return;
  const relative = publicUrl.slice(prefix.length);
  if (relative.includes('..')) return;
  const fullPath = path.join(__dirname, '..', '..', 'uploads', relative);
  if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
}

module.exports = { upload, detectImageExtension, saveValidatedImage, removeUploadedImage };
