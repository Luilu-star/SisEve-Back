const crypto = require('node:crypto');

function hashSha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function generateFiveDigitOtp() {
  return String(crypto.randomInt(10000, 100000));
}

function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function generateCertificateCode() {
  return 'SISEVE-' + crypto.randomBytes(8).toString('hex').toUpperCase();
}

function safeCompareStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = {
  hashSha256,
  generateFiveDigitOtp,
  generateOpaqueToken,
  generateCertificateCode,
  safeCompareStrings
};
