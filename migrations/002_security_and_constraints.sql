-- Evolucao segura do schema existente preservando dados e identificadores

ALTER TABLE Usuarios
  ADD COLUMN IF NOT EXISTS "bio" TEXT,
  ADD COLUMN IF NOT EXISTS "avatarUrl" VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "coverUrl" VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "featuredEventIds" JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "idioma" VARCHAR(20) DEFAULT 'pt-BR',
  ADD COLUMN IF NOT EXISTS "fusoHorario" VARCHAR(60) DEFAULT 'America/Fortaleza',
  ADD COLUMN IF NOT EXISTS "googleId" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "emailVerified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "suspendedUntil" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_cpf_unique ON Usuarios ("cpf");
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_google_unique ON Usuarios ("googleId") WHERE "googleId" IS NOT NULL;

ALTER TABLE Evento
  ADD COLUMN IF NOT EXISTS "organizadorId" INT REFERENCES Usuarios("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "duracao" VARCHAR(45),
  ADD COLUMN IF NOT EXISTS "horarioFim" VARCHAR(45),
  ADD COLUMN IF NOT EXISTS "dataFim" VARCHAR(45),
  ADD COLUMN IF NOT EXISTS "dataLimiteInscricao" VARCHAR(45),
  ADD COLUMN IF NOT EXISTS "cargaHoraria" INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "bannerUrl" VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "tags" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE Evento e
SET "organizadorId" = sub."Usuario_ID"
FROM (
  SELECT DISTINCT ON ("Evento_ID") "Evento_ID", "Usuario_ID"
  FROM gerencia_evento
  ORDER BY "Evento_ID", "updateTime" ASC
) sub
WHERE e.id = sub."Evento_ID" AND e."organizadorId" IS NULL;

DELETE FROM gerencia_evento a
USING gerencia_evento b
WHERE a.ctid < b.ctid
  AND a."Usuario_ID" = b."Usuario_ID"
  AND a."Evento_ID" = b."Evento_ID";

CREATE UNIQUE INDEX IF NOT EXISTS idx_gerencia_evento_unique ON gerencia_evento ("Usuario_ID", "Evento_ID");

CREATE UNIQUE INDEX IF NOT EXISTS idx_inscricao_ativa_unique
  ON Inscricao ("Usuario_ID", "Evento_ID")
  WHERE "statusInsc" IN (1, 2);

CREATE INDEX IF NOT EXISTS idx_inscricao_evento_status ON Inscricao ("Evento_ID", "statusInsc", "codInsc");
CREATE INDEX IF NOT EXISTS idx_evento_data_cat ON Evento ("data", "categoria", "statusEvent");

ALTER TABLE Atividades
  ADD COLUMN IF NOT EXISTS "dataAtividade" VARCHAR(45),
  ADD COLUMN IF NOT EXISTS "horarioInicio" VARCHAR(45),
  ADD COLUMN IF NOT EXISTS "horarioFim" VARCHAR(45);

ALTER TABLE atividade_presenca
  ADD COLUMN IF NOT EXISTS "id" SERIAL PRIMARY KEY,
  ADD COLUMN IF NOT EXISTS "updatedBy" INT REFERENCES Usuarios("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW();

DELETE FROM atividade_presenca a
USING atividade_presenca b
WHERE a."id" < b."id"
  AND a."Usuario_ID" = b."Usuario_ID"
  AND a."Evento_ID" = b."Evento_ID"
  AND a."codAtv" = b."codAtv"
  AND a."etapa" = b."etapa";

CREATE UNIQUE INDEX IF NOT EXISTS idx_presenca_unica
  ON atividade_presenca ("Usuario_ID", "Evento_ID", "codAtv", "etapa");

ALTER TABLE Certificado
  ADD COLUMN IF NOT EXISTS "codigoValidacao" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "cargaHoraria" INT NOT NULL DEFAULT 0;

UPDATE Certificado
SET "codigoValidacao" = 'SISEVE-' || LPAD("codCertif"::text, 6, '0')
WHERE "codigoValidacao" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_certificado_codigo_unique ON Certificado ("codigoValidacao");
CREATE UNIQUE INDEX IF NOT EXISTS idx_certificado_unico ON Certificado ("Usuario_ID", "Evento_ID", "codAtv");
