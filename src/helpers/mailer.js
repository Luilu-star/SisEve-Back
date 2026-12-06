const { google } = require('googleapis');
const AppError = require('./AppError');
require('dotenv').config();

function isEmailConfigured() {
  return Boolean(
    process.env.GMAIL_CLIENT_ID &&
    process.env.GMAIL_CLIENT_SECRET &&
    process.env.GMAIL_REFRESH_TOKEN &&
    process.env.GMAIL_USER
  );
}

// Mantido por compatibilidade com os módulos existentes.
const isSmtpConfigured = isEmailConfigured;

function createOAuthClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GMAIL_CLIENT_ID,
    process.env.GMAIL_CLIENT_SECRET
  );

  oauth2Client.setCredentials({
    refresh_token: process.env.GMAIL_REFRESH_TOKEN
  });

  return oauth2Client;
}

function encodeBase64(content) {
  const encoded = Buffer.from(content, 'utf8').toString('base64');
  return encoded.match(/.{1,76}/g).join('\r\n');
}

function createMimeMessage({ to, subject, text, html }) {
  const from = process.env.GMAIL_FROM || process.env.GMAIL_USER;
  const recipient = Array.isArray(to) ? to.join(', ') : to;

  if (!recipient || !subject || (!text && !html)) {
    throw new AppError('Dados do e-mail incompletos', 400);
  }

  const boundary = `siseve_${Date.now()}_${Math.random()
    .toString(16).slice(2)}`;

  const encodedSubject = Buffer
    .from(subject, 'utf8')
    .toString('base64');

  const parts = [
    `From: ${from}`,
    `To: ${recipient}`,
    `Subject: =?UTF-8?B?${encodedSubject}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ''
  ];

  if (text) {
    parts.push(
      `--${boundary}`,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      encodeBase64(text),
      ''
    );
  }

  if (html) {
    parts.push(
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      encodeBase64(html),
      ''
    );
  }

  parts.push(`--${boundary}--`);

  return parts.join('\r\n');
}

async function sendEmail({ to, subject, text, html }) {
  console.log('[GMAIL CONFIG]', {
  clientId: Boolean(process.env.GMAIL_CLIENT_ID?.trim()),
  clientSecret: Boolean(process.env.GMAIL_CLIENT_SECRET?.trim()),
  refreshToken: Boolean(process.env.GMAIL_REFRESH_TOKEN?.trim()),
  user: Boolean(process.env.GMAIL_USER?.trim())
});
  if (!isEmailConfigured()) {
    throw new AppError(
      'Serviço Gmail API não configurado no servidor',
      503
    );
  }

  try {
    const auth = createOAuthClient();

    const gmail = google.gmail({
      version: 'v1',
      auth
    });

    const mimeMessage = createMimeMessage({
      to,
      subject,
      text,
      html
    });

    const raw = Buffer
      .from(mimeMessage, 'utf8')
      .toString('base64url');

    await gmail.users.messages.send({
      userId: 'me',
      requestBody: { raw }
    });

  } catch (error) {
    console.error('[GMAIL API] Falha no envio:', error.message);

    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(
      'Não foi possível enviar o e-mail pelo Gmail',
      502
    );
  }
}

module.exports = {
  isEmailConfigured,
  isSmtpConfigured,
  sendEmail
};
