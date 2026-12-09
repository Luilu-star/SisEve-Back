BEGIN;

ALTER TABLE atividade_presenca
  ALTER COLUMN "codAtv" DROP NOT NULL;

DROP INDEX IF EXISTS idx_presenca_unica;

CREATE UNIQUE INDEX IF NOT EXISTS idx_presenca_com_atividade_unica
  ON atividade_presenca ("Usuario_ID", "Evento_ID", "codAtv", "etapa")
  WHERE "codAtv" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_presenca_geral_unica
  ON atividade_presenca ("Usuario_ID", "Evento_ID", "etapa")
  WHERE "codAtv" IS NULL;

ALTER TABLE "Certificado"
  ALTER COLUMN "codAtv" DROP NOT NULL;

COMMIT;