CREATE TABLE IF NOT EXISTS email_verifications (
  "id" SERIAL PRIMARY KEY,
  "email" VARCHAR(90) NOT NULL,
  "otpHash" VARCHAR(128) NOT NULL,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "attempts" INT NOT NULL DEFAULT 0,
  "verifiedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_verif_email ON email_verifications ("email");

CREATE TABLE IF NOT EXISTS password_resets (
  "id" SERIAL PRIMARY KEY,
  "Usuario_ID" INT REFERENCES Usuarios("id") ON DELETE CASCADE NOT NULL,
  "email" VARCHAR(90) NOT NULL,
  "otpHash" VARCHAR(128) NOT NULL,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "attempts" INT NOT NULL DEFAULT 0,
  "usedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_resets_email ON password_resets ("email");

CREATE TABLE IF NOT EXISTS user_sessions (
  "id" VARCHAR(64) PRIMARY KEY,
  "Usuario_ID" INT REFERENCES Usuarios("id") ON DELETE CASCADE NOT NULL,
  "refreshTokenHash" VARCHAR(128) NOT NULL UNIQUE,
  "userAgent" VARCHAR(300),
  "ip" VARCHAR(64),
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "revokedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "lastUsedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_usuario ON user_sessions ("Usuario_ID", "revokedAt");
