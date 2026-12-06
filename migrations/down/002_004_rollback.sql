-- Script de reversao controlada das migracoes 004, 003 e 002 (nao remove dados base da 001)
DROP TABLE IF EXISTS audit_logs, suporte_chamados, preferencias_notificacao, notificacoes, inscricao_atividades;
DROP TABLE IF EXISTS user_sessions, password_resets, email_verifications;
DROP INDEX IF EXISTS idx_certificado_unico, idx_certificado_codigo_unique, idx_presenca_unica;
DROP INDEX IF EXISTS idx_evento_data_cat, idx_inscricao_evento_status, idx_inscricao_ativa_unique;
DROP INDEX IF EXISTS idx_gerencia_evento_unique, idx_usuarios_google_unique, idx_usuarios_cpf_unique;
