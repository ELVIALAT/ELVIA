const express = require('express');
const request = require('supertest');

const mockRange = jest.fn();

jest.mock('../src/lib/supabase', () => ({
  supabaseAdmin: {
    from: jest.fn(() => ({
      select: () => ({
        order: () => ({
          range: (...args) => mockRange(...args),
        }),
      }),
    })),
  },
}));

jest.mock('../src/middleware/auth', () => (req, _res, next) => {
  req.user = { id: 'admin-1' };
  next();
});

jest.mock('../src/middleware/requireStaffPermission', () => () => (req, _res, next) => {
  req.staffRole = 'super_admin';
  next();
});

jest.mock('../src/modules/admin/audit.service', () => ({
  recordAuditEvent: jest.fn(async () => {}),
}));

const knowledgeRouter = require('../src/modules/admin/admin.knowledge');

const app = express();
app.use(express.json());
app.use('/api/admin', knowledgeRouter);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('GET /api/admin/knowledge/logs', () => {
  test('responde 200 [] cuando knowledge_logs no existe en este entorno (PGRST205)', async () => {
    mockRange.mockResolvedValue({
      data: null,
      error: { code: 'PGRST205', message: 'Could not find table knowledge_logs' },
    });

    const res = await request(app).get('/api/admin/knowledge/logs');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('responde 200 con filas cuando knowledge_logs existe', async () => {
    const sample = [{ id: '1', filename: 'manual.pdf', total_chunks: 12 }];
    mockRange.mockResolvedValue({ data: sample, error: null });

    const res = await request(app).get('/api/admin/knowledge/logs');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(sample);
  });

  test('responde 500 ante errores reales de BD distintos de tabla faltante', async () => {
    mockRange.mockResolvedValue({
      data: null,
      error: { code: 'XX000', message: 'Connection failed' },
    });

    const res = await request(app).get('/api/admin/knowledge/logs');
    expect(res.status).toBe(500);
  });
});
