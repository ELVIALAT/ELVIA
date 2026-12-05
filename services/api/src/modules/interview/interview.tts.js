// interview.tts — voz natural del entrevistador ELVIA.
// Prioridad de proveedores:
//   1. Google Cloud Text-to-Speech (Chirp 3: HD) si GOOGLE_TTS_API_KEY está configurada
//      (1M chars/mes gratis ≈ ~600 entrevistas/mes a $0; voces femeninas LATAM ultra-naturales).
//   2. OpenAI TTS si OPENAI_API_KEY está configurada.
//   3. Sin claves (o fallo de red/cuota) → lanza TTS_DISABLED y el controlador degrada a 503
//      para que el navegador use voz femenina local sin interrumpir la entrevista.
const OpenAI = require('openai');
const costLedger = require('../../platform/ai/cost/ledger');
const { getAiContext } = require('../../platform/ai/context');

const GOOGLE_TTS_ENDPOINT = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const GOOGLE_DEFAULT_VOICE = 'es-US-Chirp3-HD-Aoede';
const GOOGLE_DEFAULT_VOICE_EN = 'en-US-Chirp3-HD-Aoede';

// Mapeo de alias de voz de frontend hacia voces femeninas LATAM de Google Chirp 3 HD.
const GOOGLE_VOICE_MAP = {
  nova:    'es-US-Chirp3-HD-Aoede',
  shimmer: 'es-US-Chirp3-HD-Leda',
  alloy:   'es-US-Chirp3-HD-Kore',
  fable:   'es-US-Chirp3-HD-Kore',
  onyx:    'es-US-Chirp3-HD-Aoede',
  echo:    'es-US-Chirp3-HD-Aoede',
};

// Mapeo de alias de voz hacia voces en inglés US de Google Chirp 3 HD.
const GOOGLE_VOICE_MAP_EN = {
  nova:    'en-US-Chirp3-HD-Aoede',
  shimmer: 'en-US-Chirp3-HD-Leda',
  alloy:   'en-US-Chirp3-HD-Kore',
  fable:   'en-US-Chirp3-HD-Kore',
  onyx:    'en-US-Chirp3-HD-Aoede',
  echo:    'en-US-Chirp3-HD-Aoede',
};

let _openaiClient = null;
let _openaiInit = false;

function getOpenAIClient() {
  if (_openaiInit) return _openaiClient;
  _openaiInit = true;
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  try { _openaiClient = new OpenAI({ apiKey: key }); }
  catch (err) { console.error('[interview.tts] openai init:', err.message); }
  return _openaiClient;
}

// Voz por defecto de ELVIA (femenina cálida).
const DEFAULT_VOICE = process.env.INTERVIEW_TTS_VOICE || 'nova';
const ALLOWED_VOICES = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];
const MAX_CHARS = 4000; // tope de seguridad por request

class TtsError extends Error {
  constructor(m, code) {
    super(m);
    this.code = code;
  }
}

function normalizeTtsLocale(locale) {
  const v = String(locale || '').trim().toLowerCase();
  return v === 'en' || v.startsWith('en-') || v.startsWith('en_') ? 'en' : 'es';
}

function resolveGoogleVoice(voiceAlias, locale = 'es') {
  const normLocale = normalizeTtsLocale(locale);
  if (normLocale === 'en') {
    const envEn = (process.env.GOOGLE_TTS_VOICE_EN || '').trim();
    const envGeneric = (process.env.GOOGLE_TTS_VOICE || '').trim();
    const name = envEn || (envGeneric.startsWith('en-') ? envGeneric : '') || GOOGLE_VOICE_MAP_EN[voiceAlias] || GOOGLE_DEFAULT_VOICE_EN;
    const parts = name.split('-');
    const languageCode = parts.length >= 2 ? `${parts[0]}-${parts[1]}` : 'en-US';
    return { name, languageCode };
  }
  const envOverride = (process.env.GOOGLE_TTS_VOICE || '').trim();
  const name = envOverride || GOOGLE_VOICE_MAP[voiceAlias] || GOOGLE_DEFAULT_VOICE;
  const parts = name.split('-');
  const languageCode = parts.length >= 2 ? `${parts[0]}-${parts[1]}` : 'es-US';
  return { name, languageCode };
}

async function synthesizeGoogle(safeText, voiceAlias, apiKey, locale = 'es') {
  const { name, languageCode } = resolveGoogleVoice(voiceAlias, locale);
  const res = await fetch(GOOGLE_TTS_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Goog-Api-Key': apiKey,
    },
    body: JSON.stringify({
      input: { text: safeText },
      voice: { languageCode, name },
      audioConfig: { audioEncoding: 'MP3' },
    }),
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined,
  });

  if (!res.ok) {
    const err = new TtsError(`Google TTS respondió HTTP ${res.status}`, 'GOOGLE_TTS_ERROR');
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  if (!data?.audioContent) {
    throw new TtsError('Google TTS no devolvió audioContent', 'GOOGLE_TTS_EMPTY');
  }
  return Buffer.from(data.audioContent, 'base64');
}

async function synthesizeOpenAI(safeText, safeVoice, client) {
  const response = await client.audio.speech.create({
    model: 'tts-1',
    voice: safeVoice,
    input: safeText,
    response_format: 'mp3',
    speed: 1.0,
  });
  return Buffer.from(await response.arrayBuffer());
}

// Genera audio (mp3) del texto. Devuelve un Buffer.
async function synthesize(text, voice = DEFAULT_VOICE, locale = 'es') {
  const safeText = String(text || '').trim().slice(0, MAX_CHARS);
  if (!safeText) throw new TtsError('Texto vacío', 'EMPTY');
  const safeVoice = ALLOWED_VOICES.includes(voice) ? voice : DEFAULT_VOICE;

  const googleKey = (process.env.GOOGLE_TTS_API_KEY || '').trim();
  const openaiClient = getOpenAIClient();

  if (!googleKey && !openaiClient) {
    throw new TtsError('Servicio de voz no disponible', 'TTS_DISABLED');
  }

  if (googleKey) {
    try {
      const audioBuffer = await synthesizeGoogle(safeText, safeVoice, googleKey, locale);
      try {
        const aiCtx = getAiContext() || {};
        costLedger.recordCost({
          tenant: aiCtx.tenant || null,
          userId: aiCtx.userId || null,
          task: 'interview.tts',
          provider: 'google_tts',
          model: 'chirp-3-hd',
          usage: { characters: safeText.length },
        });
      } catch {
        // Telemetría fire-and-forget: jamás interrumpe la síntesis de audio.
      }
      return audioBuffer;
    } catch (err) {
      if (!openaiClient) throw err;
      console.warn('[interview.tts] Google TTS falló, intentando respaldo OpenAI:', err.status || err.code || err.message);
    }
  }

  const fallbackBuffer = await synthesizeOpenAI(safeText, safeVoice, openaiClient);
  try {
    const aiCtx = getAiContext() || {};
    costLedger.recordCost({
      tenant: aiCtx.tenant || null,
      userId: aiCtx.userId || null,
      task: 'interview.tts',
      provider: 'openai_tts',
      model: 'tts-1',
      usage: { characters: safeText.length },
    });
  } catch {
    // Telemetría fire-and-forget: jamás interrumpe la síntesis de audio.
  }
  return fallbackBuffer;
}

module.exports = {
  synthesize,
  synthesizeSpeech: synthesize,
  resolveGoogleVoice,
  TtsError,
  ALLOWED_VOICES,
  DEFAULT_VOICE,
  GOOGLE_DEFAULT_VOICE,
  GOOGLE_DEFAULT_VOICE_EN,
  GOOGLE_VOICE_MAP,
  GOOGLE_VOICE_MAP_EN,
};
