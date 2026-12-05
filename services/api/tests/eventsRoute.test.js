const express = require('express');
const request = require('supertest');

const mockInsert = jest.fn();
const mockFrom = jest.fn(() => ({ insert: mockInsert }));
const mockAnonFrom = jest.fn();

jest.mock('../src/lib/supabase', () => ({
  supabaseAdmin: { from: (...args) => mockFrom(...args) },
  supabase: { from: (...args) => mockAnonFrom(...args) },
}));

const eventsRouter = require('../src/routes/events');

describe('POST /api/events/track', () => {
  let app;

  beforeEach(() => {
    jest.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
    app = express();
    app.use(express.json());
    app.use('/api/events', eventsRouter);
  });

  test('rechaza event_name desconocido con 400 sin tocar Supabase', async () => {
    const res = await request(app)
      .post('/api/events/track')
      .send({ event_name: 'evento_no_permitido', metadata: { email: 'test@empresa.com' } });

    expect(res.status).toBe(400);
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockAnonFrom).not.toHaveBeenCalled();
  });

  test('inserta con supabaseAdmin (service_role) y filtra claves PII fuera de whitelist', async () => {
    const res = await request(app)
      .post('/api/events/track')
      .send({
        event_name: 'cta_click',
        metadata: {
          section: 'hero',
          button: 'contacto_b2b',
          email: 'confidencial@empresa.com',
          ip: '1.2.3.4',
        },
      });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ status: 'ok' });
    expect(mockAnonFrom).not.toHaveBeenCalled();
    expect(mockFrom).toHaveBeenCalledWith('landing_events');
    expect(mockInsert).toHaveBeenCalledTimes(1);

    const insertedRows = mockInsert.mock.calls[0][0];
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0].event_name).toBe('cta_click');
    expect(insertedRows[0].metadata).toEqual({
      section: 'hero',
      button: 'contacto_b2b',
    });
  });
});
