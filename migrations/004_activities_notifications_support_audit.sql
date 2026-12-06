CREATE TABLE IF NOT EXISTS inscricao_atividades (
  "id" SERIAL PRIMARY KEY,
  "codInsc" INT REFERENCES Inscricao("codInsc") ON DELETE CASCADE NOT NULL,
  "codAtv" INT REFERENCES Atividades("codAtv") ON DELETE CASCADE NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_inscricao_atividades_unique ON inscricao_atividades ("codInsc", "codAtv");

CREATE TABLE IF NOT EXISTS notificacoes (
  "id" SERIAL PRIMARY KEY,
  "Usuario_ID" INT REFERENCES Usuarios("id") ON DELETE CASCADE NOT NULL,
  "Evento_ID" INT REFERENCES Evento("id") ON DELETE SET NULL,
  "tipo" VARCHAR(45) NOT NULL,
  "titulo" VARCHAR(120) NOT NULL,
  "mensagem" TEXT NOT NULL,
  "lida" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario_lida ON notificacoes ("Usuario_ID", "lida", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS preferencias_notificacao (
  "Usuario_ID" INT PRIMARY KEY REFERENCES Usuarios("id") ON DELETE CASCADE,
  "email" BOOLEAN NOT NULL DEFAULT true,
  "sistema" BOOLEAN NOT NULL DEFAULT true,
  "alteracaoEvento" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS suporte_chamados (
  "id" SERIAL PRIMARY KEY,
  "Usuario_ID" INT REFERENCES Usuarios("id") ON DELETE CASCADE NOT NULL,
  "categoria" VARCHAR(45) NOT NULL,
  "assunto" VARCHAR(120) NOT NULL,
  "descricao" TEXT NOT NULL,
  "status" VARCHAR(30) NOT NULL DEFAULT 'aberto',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  "id" SERIAL PRIMARY KEY,
  "actorId" INT REFERENCES Usuarios("id") ON DELETE SET NULL,
  "acao" VARCHAR(60) NOT NULL,
  "entidade" VARCHAR(45) NOT NULL,
  "entidadeId" VARCHAR(45),
  "detalhes" JSONB DEFAULT '{}'::jsonb,
  "ip" VARCHAR(64),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs ("createdAt" DESC);
