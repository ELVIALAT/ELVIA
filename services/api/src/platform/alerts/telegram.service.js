// Servicio de alertas operativas hacia Telegram Bot API ($0).
// Reglas de privacidad y antispam:
// - Cero PII saliente (redacta emails, JWTs y secuencias largas de dígitos/teléfonos).
// - Cooldown en memoria de 15 min por dedupKey (omitido cuando force=true).
// - Timeout estricto de 5s para jamás bloquear el flujo del usuario.

const DEFAULT_COOLDOWN_MS = 15 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 5000;

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const JWT_RE = /\b(eyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,})\b/g;
const LONG_DIGITS_RE = /\b(?:\+?\d[\d\s().-]{7,}\d)\b/g;

const cooldownMap = new Map();

function isTelegramConfigured() {
  return Boolean(
    String(process.env.TELEGRAM_BOT_TOKEN || '').trim() &&
    String(process.env.TELEGRAM_CHAT_ID || '').trim()
  );
}

function scrubPii(raw) {
  return String(raw || '')
    .replace(JWT_RE, '[REDACTED_TOKEN]')
    .replace(EMAIL_RE, '[REDACTED_EMAIL]')
    .replace(LONG_DIGITS_RE, '[REDACTED_NUMBER]');
}

function escapeHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resetTelegramCooldowns() {
  cooldownMap.clear();
}

async function sendTelegramAlert({
  title,
  lines = [],
  severity = 'info',
  dedupKey = null,
  cooldownMs = DEFAULT_COOLDOWN_MS,
  force = false,
  fetchImpl = global.fetch,
} = {}) {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) {
    return { ok: false, skipped: true, reason: 'not_configured' };
  }

  const now = Date.now();
  if (!force && dedupKey) {
    const lastSent = cooldownMap.get(dedupKey);
    if (lastSent && now - lastSent < cooldownMs) {
      return { ok: false, skipped: true, reason: 'cooldown' };
    }
    cooldownMap.set(dedupKey, now);
    if (cooldownMap.size > 200) {
      const oldest = cooldownMap.keys().next().value;
      if (oldest) cooldownMap.delete(oldest);
    }
  }

  const iconMap = {
    critical: '🚨',
    error: '⚠️',
    warn: '🟡',
    mitigated: '🛡️',
    success: '✅',
    info: 'ℹ️',
  };
  const icon = iconMap[severity] || 'ℹ️';
  const safeTitle = escapeHtml(scrubPii(title || 'Alerta ELVIA')).slice(0, 140);
  const safeLines = (Array.isArray(lines) ? lines : [])
    .filter(Boolean)
    .slice(0, 8)
    .map((line) => escapeHtml(scrubPii(line)).slice(0, 240));

  const text = [`<b>${icon} ${safeTitle}</b>`, ...safeLines].join('\n').slice(0, 3500);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      if (dedupKey) cooldownMap.delete(dedupKey);
      return { ok: false, skipped: false, status: res.status, reason: 'telegram_http_error' };
    }
    return { ok: true, skipped: false };
  } catch (err) {
    if (dedupKey) cooldownMap.delete(dedupKey);
    return { ok: false, skipped: false, reason: err?.name || 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  isTelegramConfigured,
  scrubPii,
  escapeHtml,
  sendTelegramAlert,
  resetTelegramCooldowns,
};
