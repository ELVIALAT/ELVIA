// Tarifas de modelos para ESTIMAR costo en el dashboard. USD por 1.000.000 de unidades (tokens o caracteres TTS).
//
// El ledger guarda UNIDADES CRUDAS (tokens LLM o caracteres TTS en input_tokens); el costo se computa al leer,
// así que actualizar estas tarifas NO requiere migrar datos.
//
// Claude (verificado 2026-06-30): cacheRead ≈ 0.1× input, cacheWrite ≈ 1.25× input.
// DeepSeek: deepseek-chat (V3.2) quedó deprecado el 2026-07-24 → se usa deepseek-v4-flash.
// Voz TTS: Google Cloud Chirp 3 HD ($30 / 1M chars) y OpenAI TTS ($15 / 1M chars).
// NOTA: Si actualizas estas tarifas, revisa también el peso de ordenamiento en
// `public.ai_usage_top_users` (`supabase/migrations/20261205060000_harden_phase3_finops_unique_and_top_users.sql`).
const RATES = {
  'claude-sonnet-4-6':         { input: 3.00,  output: 15.00, cacheRead: 0.30,   cacheWrite: 3.75 },
  'claude-haiku-4-5-20251001': { input: 1.00,  output: 5.00,  cacheRead: 0.10,   cacheWrite: 1.25 },
  'gemini-2.5-flash-lite':     { input: 0.10,  output: 0.40,  cacheRead: 0.01,   cacheWrite: 0 },
  'gemini-2.5-flash':          { input: 0.30,  output: 2.50,  cacheRead: 0.03,   cacheWrite: 0 },
  'deepseek-v4-flash':         { input: 0.14,  output: 0.28,  cacheRead: 0.0028, cacheWrite: 0 },
  'chirp-3-hd':                { input: 30.00, output: 0,     cacheRead: 0,      cacheWrite: 0, unit: 'chars' },
  'tts-1':                     { input: 15.00, output: 0,     cacheRead: 0,      cacheWrite: 0, unit: 'chars' },
};

const _ZERO = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

// Costo estimado en USD de una llamada, a partir de sus tokens normalizados.
function estimateCost({ model, inputTokens = 0, outputTokens = 0, cacheReadTokens = 0, cacheWriteTokens = 0 }) {
  const r = RATES[model] || _ZERO;
  return (
    inputTokens * r.input +
    outputTokens * r.output +
    cacheReadTokens * r.cacheRead +
    cacheWriteTokens * r.cacheWrite
  ) / 1e6;
}

module.exports = { RATES, estimateCost };
