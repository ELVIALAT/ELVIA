// Provider Google Gemini (tier pago Google Cloud / AI Studio — cero entrenamiento sobre datos).
// Usa fetch nativo de Node 22 sin dependencias externas adicionales.

const name = 'gemini'

function getApiKey() {
  return String(process.env.GEMINI_API_KEY || '').trim()
}

function isReady() {
  return Boolean(getApiKey())
}

async function call({ model = 'gemini-2.5-flash-lite', system, messages = [], maxTokens = 800, temperature }) {
  const apiKey = getApiKey()
  if (!apiKey) throw new Error('[ai:gemini] GEMINI_API_KEY no configurada')

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
  const contents = (messages || []).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '') }],
  }))

  const body = {
    contents,
    generationConfig: {
      maxOutputTokens: Number(maxTokens) || 800,
      ...(temperature != null ? { temperature: Number(temperature) } : {}),
    },
  }
  if (system && String(system).trim()) {
    body.systemInstruction = { parts: [{ text: String(system) }] }
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(body),
  })

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const code = data?.error?.status || res.status
    throw new Error(`[ai:gemini] HTTP ${code}`)
  }

  const parts = data?.candidates?.[0]?.content?.parts || []
  const text = parts.map((p) => p?.text || '').join('')
  const meta = data?.usageMetadata || {}

  return {
    text,
    usage: {
      input_tokens: Number(meta.promptTokenCount || 0),
      output_tokens: Number(meta.candidatesTokenCount || 0),
      cache_read_input_tokens: Number(meta.cachedContentTokenCount || 0),
    },
  }
}

module.exports = { name, call, isReady }
