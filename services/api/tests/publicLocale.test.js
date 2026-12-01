// Tests del endpoint público sin PII GET /api/public/locale.
const express = require('express');
const request = require('supertest');
const publicRouter = require('../src/routes/public');

const app = express();
app.use('/api/public', publicRouter);

describe('GET /api/public/locale — detección de idioma sin PII', () => {
  test('devuelve es para países hispanohablantes vía cf-ipcountry', async () => {
    for (const country of ['MX', 'CO', 'AR', 'CL', 'ES']) {
      const res = await request(app).get('/api/public/locale').set('cf-ipcountry', country);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ country, defaultLang: 'es' });
    }
  });

  test('devuelve en para países no hispanohablantes (US, GB, CA, BR)', async () => {
    for (const country of ['US', 'GB', 'CA', 'BR']) {
      const res = await request(app).get('/api/public/locale').set('x-country', country);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ country, defaultLang: 'en' });
    }
  });

  test('sin header de país usa Accept-Language y hace fallback a es', async () => {
    const rEn = await request(app).get('/api/public/locale').set('Accept-Language', 'en-US,en;q=0.9');
    expect(rEn.body).toEqual({ country: null, defaultLang: 'en' });

    const rEs = await request(app).get('/api/public/locale').set('Accept-Language', 'es-MX,es;q=0.9');
    expect(rEs.body).toEqual({ country: null, defaultLang: 'es' });

    const rDefault = await request(app).get('/api/public/locale');
    expect(rDefault.body).toEqual({ country: null, defaultLang: 'es' });
  });
});
