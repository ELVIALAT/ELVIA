// Tests del TTS natural del módulo interview (Google Cloud Chirp 3 HD + OpenAI fallback).
const tts = require('../../src/modules/interview/interview.tts');

describe('interview.tts', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.GOOGLE_TTS_API_KEY;
    delete process.env.GOOGLE_TTS_VOICE;
  });

  test('expone las voces permitidas y nova como voz femenina por defecto', () => {
    expect(tts.ALLOWED_VOICES).toContain('onyx');
    expect(tts.ALLOWED_VOICES).toContain('nova');
    expect(tts.ALLOWED_VOICES).toContain('shimmer');
    expect(tts.DEFAULT_VOICE).toBe('nova');
  });

  test('resolveGoogleVoice mapea alias a voces Chirp 3 HD LATAM y respeta GOOGLE_TTS_VOICE', () => {
    expect(tts.resolveGoogleVoice('nova')).toEqual({
      name: 'es-US-Chirp3-HD-Aoede',
      languageCode: 'es-US',
    });
    expect(tts.resolveGoogleVoice('shimmer')).toEqual({
      name: 'es-US-Chirp3-HD-Leda',
      languageCode: 'es-US',
    });

    process.env.GOOGLE_TTS_VOICE = 'es-MX-Neural2-A';
    expect(tts.resolveGoogleVoice('nova')).toEqual({
      name: 'es-MX-Neural2-A',
      languageCode: 'es-MX',
    });
  });

  test('synthesize lanza TTS_DISABLED si no hay GOOGLE_TTS_API_KEY ni OPENAI_API_KEY', async () => {
    const prevOpenAI = process.env.OPENAI_API_KEY;
    const prevGoogle = process.env.GOOGLE_TTS_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.GOOGLE_TTS_API_KEY;
    jest.resetModules();
    const fresh = require('../../src/modules/interview/interview.tts');
    await expect(fresh.synthesize('hola')).rejects.toMatchObject({ code: 'TTS_DISABLED' });
    if (prevOpenAI) process.env.OPENAI_API_KEY = prevOpenAI;
    if (prevGoogle) process.env.GOOGLE_TTS_API_KEY = prevGoogle;
  });

  test('synthesize usa Google Cloud TTS (Chirp 3 HD) vía X-Goog-Api-Key y devuelve Buffer MP3', async () => {
    process.env.GOOGLE_TTS_API_KEY = 'AIza-test-key';
    const mp3Mock = Buffer.from('ID3-fake-mp3-audio');
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ audioContent: mp3Mock.toString('base64') }),
    }));

    const out = await tts.synthesize('Cuéntame sobre tu experiencia liderando equipos.', 'nova');
    expect(Buffer.isBuffer(out)).toBe(true);
    expect(out.toString()).toBe('ID3-fake-mp3-audio');
    expect(global.fetch).toHaveBeenCalledTimes(1);

    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toBe('https://texttospeech.googleapis.com/v1/text:synthesize');
    expect(init.headers['X-Goog-Api-Key']).toBe('AIza-test-key');
    const body = JSON.parse(init.body);
    expect(body.voice).toEqual({ languageCode: 'es-US', name: 'es-US-Chirp3-HD-Aoede' });
    expect(body.audioConfig).toEqual({ audioEncoding: 'MP3' });
  });
});
