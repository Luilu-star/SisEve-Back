import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_vitest_only_32_chars';
process.env.ADMIN_CODE = 'ADMIN_SECRET_2026';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const app = require('../../app');

describe('SisEve-Back — Integracao HTTP, Seguranca e Regras de Negocio', () => {
  const tokenAluno = jwt.sign({ id: 10, nome: 'Ana Aluna', email: 'ana@ifce.edu.br', role: 'aluno' }, process.env.JWT_SECRET, { algorithm: 'HS256' });
  const tokenOrgA = jwt.sign({ id: 20, nome: 'Prof A', email: 'profa@ifce.edu.br', role: 'organizador' }, process.env.JWT_SECRET, { algorithm: 'HS256' });
  const tokenAdmin = jwt.sign({ id: 1, nome: 'Admin', email: 'admin@ifce.edu.br', role: 'admin' }, process.env.JWT_SECRET, { algorithm: 'HS256' });

  let querySpy;

  beforeAll(() => {
    querySpy = vi.spyOn(pool, 'query');
  });

  beforeEach(() => {
    querySpy.mockReset();
  });

  it('GET /api/health responde 200 sem exigir autenticacao', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/eventos funciona com query params no Express 5 sem erro de setter', async () => {
    querySpy
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({ rows: [{ id: 1, nome: 'Tech Week', categoria: 'Tech', local: 'IFCE', capacidade: 50, horario: '08:00', data: '2026-12-10', statusEvent: true }] });

    const res = await request(app).get('/api/eventos?nome=Tech&dataInicio=2026-01-01');
    expect(res.status).toBe(200);
    expect(res.body.sucesso).toBe(true);
    expect(res.body.dados).toHaveLength(1);
    expect(res.body.meta.total).toBe(1);
  });

  it('POST /api/auth/register bloqueia admin sem ADMIN_CODE valido com 422 ou 403', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        nome: 'Invasor',
        email: 'invasor@ifce.edu.br',
        senha: 'password123',
        cpf: '12345678909',
        desc: 'admin',
        key: '001',
        adminCode: 'ERRADO'
      });
    expect(res.status).toBe(403);
  });

  it('GET /api/certificados/meus permite acesso de aluno autenticado (corrige bloqueio anterior)', async () => {
    querySpy
      .mockResolvedValueOnce({ rows: [{ id: 10, nome: 'Ana Aluna', email: 'ana@ifce.edu.br', isActive: true, desc: 'aluno', deletedAt: null }] })
      .mockResolvedValueOnce({ rows: [{ codCertif: 5, codigoValidacao: 'SISEVE-ABC', evento_nome: 'Semana TI', atividade_titulo: 'Oficina' }] });

    const res = await request(app)
      .get('/api/certificados/meus')
      .set('Authorization', 'Bearer ' + tokenAluno);

    expect(res.status).toBe(200);
    expect(res.body.sucesso).toBe(true);
    expect(res.body.dados).toHaveLength(1);
  });

  it('GET /api/certificados/validar/:codCertif nao expoe CPF na rota publica', async () => {
    querySpy.mockResolvedValueOnce({
      rows: [{
        codCertif: 5,
        codigoValidacao: 'SISEVE-ABC',
        dataEmissao: '10/12/2026',
        cargaHoraria: 4,
        participante_nome: 'Ana Aluna',
        evento_nome: 'Semana TI',
        evento_data: '2026-12-10',
        evento_local: 'IFCE',
        atividade_titulo: 'Oficina'
      }]
    });

    const res = await request(app).get('/api/certificados/validar/SISEVE-ABC');
    expect(res.status).toBe(200);
    expect(res.body.participante_cpf).toBeUndefined();
    expect(res.body.dados.participante_cpf).toBeUndefined();
  });

  it('GET /api/certificados/:codCertif/download bloqueia terceiros (IDOR) com 403 e gera PDF para o dono', async () => {
    querySpy
      .mockResolvedValueOnce({ rows: [{ id: 10, nome: 'Ana Aluna', email: 'ana@ifce.edu.br', isActive: true, desc: 'aluno', deletedAt: null }] })
      .mockResolvedValueOnce({ rows: [{ codCertif: 5, Usuario_ID: 99, Evento_ID: 1, participante_nome: 'Outro', evento_nome: 'E', atividade_titulo: 'A', evento_data: '2026-12-10', evento_local: 'L', dataEmissao: '10/12/2026', cargaHoraria: 4 }] });

    const resForbidden = await request(app)
      .get('/api/certificados/5/download')
      .set('Authorization', 'Bearer ' + tokenAluno);
    expect(resForbidden.status).toBe(403);

    querySpy
      .mockResolvedValueOnce({ rows: [{ id: 10, nome: 'Ana Aluna', email: 'ana@ifce.edu.br', isActive: true, desc: 'aluno', deletedAt: null }] })
      .mockResolvedValueOnce({ rows: [{ codCertif: 5, codigoValidacao: 'SISEVE-ABC', Usuario_ID: 10, Evento_ID: 1, participante_nome: 'Ana Aluna', evento_nome: 'Semana TI', atividade_titulo: 'Oficina', evento_data: '2026-12-10', evento_local: 'IFCE', dataEmissao: '10/12/2026', cargaHoraria: 4 }] });

    const resOk = await request(app)
      .get('/api/certificados/5/download')
      .set('Authorization', 'Bearer ' + tokenAluno);
    expect(resOk.status).toBe(200);
    expect(resOk.headers['content-type']).toContain('application/pdf');
  });

  it('PUT /api/eventos/:id bloqueia organizador que nao e dono do evento (IDOR)', async () => {
    querySpy
      .mockResolvedValueOnce({ rows: [{ id: 20, nome: 'Prof A', email: 'profa@ifce.edu.br', isActive: true, desc: 'organizador', deletedAt: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 8, nome: 'Evento do Prof B', organizadorId: 30, data: '2026-12-20', horario: '08:00', statusEvent: true, inscritosCount: 0 }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .put('/api/eventos/8')
      .set('Authorization', 'Bearer ' + tokenOrgA)
      .send({ nome: 'Tentativa Invasao' });

    expect(res.status).toBe(403);
  });

  it('GET /api/admin/metricas bloqueia nao-admin e retorna dados agregados para admin', async () => {
    querySpy.mockResolvedValueOnce({ rows: [{ id: 10, nome: 'Ana', email: 'ana@ifce.edu.br', isActive: true, desc: 'aluno', deletedAt: null }] });
    const resAluno = await request(app)
      .get('/api/admin/metricas')
      .set('Authorization', 'Bearer ' + tokenAluno);
    expect(resAluno.status).toBe(403);

    querySpy
      .mockResolvedValueOnce({ rows: [{ id: 1, nome: 'Admin', email: 'admin@ifce.edu.br', isActive: true, desc: 'admin', deletedAt: null }] })
      .mockResolvedValueOnce({ rows: [{ totalUsuarios: 10, totalAlunos: 7, totalOrganizadores: 2, totalAdmins: 1, totalExternos: 0 }] })
      .mockResolvedValueOnce({ rows: [{ totalEventos: 3, eventosAtivos: 2, eventosEncerrados: 1 }] })
      .mockResolvedValueOnce({ rows: [{ totalInscricoes: 15, totalConfirmados: 12, totalListaEspera: 3 }] })
      .mockResolvedValueOnce({ rows: [{ totalCertificados: 5 }] })
      .mockResolvedValueOnce({ rows: [{ categoria: 'Tech', total: 2 }] });

    const resAdmin = await request(app)
      .get('/api/admin/metricas')
      .set('Authorization', 'Bearer ' + tokenAdmin);
    expect(resAdmin.status).toBe(200);
    expect(resAdmin.body.dados.totalUsuarios).toBe(10);
  });
});
