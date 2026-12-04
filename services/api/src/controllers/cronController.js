// Cron diario — disparo de emails de engagement por tenant
// Ruta: POST /api/admin/cron/email-triggers
// Protegido por CRON_SECRET en header Authorization: Bearer <secret>

const { supabaseAdmin } = require('../lib/supabase')
const {
  sendOnboarding1Email,
  sendOnboarding3Email,
  sendRecap7Email,
} = require('../services/resendService')

// Calcula días desde una fecha ISO
const daysSince = (isoDate) => {
  const diff = Date.now() - new Date(isoDate).getTime()
  return Math.floor(diff / (1000 * 60 * 60 * 24))
}

// Inserta en email_log para dedup — retorna false si ya existe (ya fue enviado)
const markSent = async (userId, emailType) => {
  const { error } = await supabaseAdmin
    .from('email_log')
    .insert({ user_id: userId, email_type: emailType })
  // unique constraint violation (code 23505) = ya enviado
  if (error) {
    if (error.code === '23505') return false
    console.error(`[Cron] email_log insert error (${emailType}):`, error.message)
    return false
  }
  return true
}

// Extrae progreso del Gerente desde job_search_profile
const getProgreso = (jobSearchProfile) => {
  if (!jobSearchProfile) return 0
  return Number(jobSearchProfile.progreso_global || jobSearchProfile.progreso || 0)
}

// Cuenta cv_results de un usuario por subtipo
const contarResultados = async (userId, subtipo) => {
  const { data, error } = await supabaseAdmin
    .from('cv_results')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .contains('metadata', { subtipo })
  if (error) return 0
  return data ?? 0
}

/**
 * Procesa un candidato individual y dispara el email correspondiente si aplica.
 * Retorna el tipo de email enviado o null.
 */
const procesarCandidato = async (candidato, company) => {
  const {
    id: userId,
    email_principal: email,
    nombre1: nombre,
    apellido1: apellido,
    job_search_profile: jp,
    activated_at: activatedAt,
    license_expires_at: licenseExpiresAt,
  } = candidato

  if (!email || !activatedAt) return null

  const dias = daysSince(activatedAt)
  const progreso = getProgreso(jp)
  const loginUrl = `${process.env.FRONTEND_URL || 'https://elvia.lat'}/empresas/${company.slug}/login`
  const diasRestantes = licenseExpiresAt
    ? Math.max(0, Math.ceil((new Date(licenseExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 10

  const ctx = {
    nombre,
    companyName: company.name,
    primaryColor: company.primary_color,
    loginUrl,
    diasRestantes,
    progreso,
  }

  // --- Day+1: si >= 1 día y Gerente < 30% ---
  if (dias >= 1 && dias < 3 && progreso < 30) {
    const ok = await markSent(userId, 'onboarding_day1')
    if (ok) {
      await sendOnboarding1Email(email, ctx)
      return 'onboarding_day1'
    }
    return null
  }

  // --- Day+3: si >= 3 días y Gerente < 60% ---
  if (dias >= 3 && dias < 7 && progreso < 60) {
    const ok = await markSent(userId, 'onboarding_day3')
    if (ok) {
      await sendOnboarding3Email(email, { ...ctx })
      return 'onboarding_day3'
    }
    return null
  }

  // --- Day+7: recap siempre (independiente de progreso) ---
  if (dias >= 7 && dias < 9) {
    const ok = await markSent(userId, 'recap_day7')
    if (ok) {
      // Enriquecer con stats reales
      const cvGenerado = jp?.cv_confirmado || false
      const vacantesAnalizadas = await contarCvResults(userId, 'compatibility')
      const entrevistasSimuladas = await contarCvResults(userId, 'entrevista_simulada')
      await sendRecap7Email(email, {
        ...ctx,
        cvGenerado,
        vacantesAnalizadas,
        entrevistasSimuladas,
      })
      return 'recap_day7'
    }
    return null
  }

  return null
}

// Cuenta cv_results filtrando por subtipo en metadata
const contarCvResults = async (userId, subtipo) => {
  const { data, error } = await supabaseAdmin
    .from('cv_results')
    .select('id')
    .eq('user_id', userId)
  if (error || !data) return 0
  return data.filter(r => {
    try {
      const m = typeof r.metadata === 'string' ? JSON.parse(r.metadata) : (r.metadata || {})
      return m.subtipo === subtipo
    } catch { return false }
  }).length
}

/**
 * Handler principal del cron.
 * Itera todos los candidatos activos de todos los tenants y dispara emails según reglas.
 */
const runEmailTriggers = async (req, res) => {
  const results = { processed: 0, sent: [], skipped: 0, errors: [] }

  try {
    // Traer todas las empresas activas con datos de branding
    const { data: companies, error: compErr } = await supabaseAdmin
      .from('companies')
      .select('id, name, slug, primary_color, plan')
      .eq('is_active', true)

    if (compErr) throw new Error('Error leyendo companies: ' + compErr.message)

    for (const company of (companies || [])) {
      // Traer candidatos activos de esta empresa (no admins)
      const { data: candidatos, error: candErr } = await supabaseAdmin
        .from('profiles')
        .select('id, email_principal, nombre1, apellido1, job_search_profile, activated_at, license_expires_at')
        .eq('company_id', company.id)
        .neq('role', 'company_admin')
        .not('activated_at', 'is', null)

      if (candErr) {
        results.errors.push(`company ${company.id}: ${candErr.message}`)
        continue
      }

      for (const candidato of (candidatos || [])) {
        results.processed++
        try {
          const tipo = await procesarCandidato(candidato, company)
          if (tipo) {
            results.sent.push({ userId: candidato.id, tipo, company: company.slug })
          } else {
            results.skipped++
          }
        } catch (err) {
          console.error(`[Cron] Error procesando candidato ${candidato.id}:`, err.message)
          results.errors.push(`user ${candidato.id}: ${err.message}`)
        }
      }
    }

    results.activationReminders = await require('../modules/tenancy/managedLicenses.service').remind(supabaseAdmin)
    console.log('[Cron] email-triggers completado:', results)
    res.json({ ok: true, ...results })
  } catch (err) {
    console.error('[Cron] Error fatal:', err.message)
    res.status(500).json({ ok: false, error: 'Error ejecutando cron de emails' })
  }
}

const CV_STORAGE_BUCKET = 'cvs'
const CV_RETENTION_DAYS = 180
const STORAGE_LIST_LIMIT = 100
const STORAGE_REMOVE_BATCH = 100
const STORAGE_MAX_DEPTH = 3
const STORAGE_MAX_PAGES_PER_PREFIX = 500
const STORAGE_MAX_PREFIXES_PER_RUN = 500
const STORAGE_MAX_EXPIRED_PER_RUN = 5000
const PROFILES_PAGE_SIZE = 1000
const PROFILES_MAX_PAGES = 500

const normalizeStoragePath = (p) => String(p || '').replace(/^\/+/, '').trim()

/**
 * Parsea `dryRun` de forma fail-closed: solo acepta booleano estricto o strings
 * exactos `'true'` / `'false'` (o ausente → `false`). Cualquier otro valor
 * (ej. `?dryRun=1`, `?dryRun=TRUE`, `{ dryRun: 'yes' }`) devuelve `{ valid: false }`
 * para evitar disparos destructivos accidentales.
 */
const parseDryRun = (req) => {
  const hasQuery = req.query && Object.prototype.hasOwnProperty.call(req.query, 'dryRun') && req.query.dryRun !== undefined
  const hasBody = req.body && Object.prototype.hasOwnProperty.call(req.body, 'dryRun') && req.body.dryRun !== undefined
  if (!hasQuery && !hasBody) return { valid: true, value: false }

  const raw = hasQuery ? req.query.dryRun : req.body.dryRun
  if (raw === true || raw === 'true') return { valid: true, value: true }
  if (raw === false || raw === 'false') return { valid: true, value: false }
  return { valid: false, value: false }
}

/**
 * Carga paginadamente con `.range()` todas las rutas activas referenciadas en
 * `profiles.cv_path` para jamás eliminar el CV maestro de un usuario activo.
 */
const loadActiveCvPaths = async (adminClient) => {
  const paths = new Set()
  if (!adminClient || typeof adminClient.from !== 'function') {
    return { paths, error: null }
  }

  for (let page = 0; page < PROFILES_MAX_PAGES; page++) {
    const from = page * PROFILES_PAGE_SIZE
    const to = from + PROFILES_PAGE_SIZE - 1
    const { data, error } = await adminClient
      .from('profiles')
      .select('cv_path')
      .not('cv_path', 'is', null)
      .range(from, to)

    if (error) {
      return { paths, error }
    }
    if (!Array.isArray(data) || data.length === 0) break

    for (const row of data) {
      const normalized = normalizeStoragePath(row?.cv_path)
      if (normalized) paths.add(normalized)
    }

    if (data.length < PROFILES_PAGE_SIZE) break
  }

  return { paths, error: null }
}

/**
 * Recorre el bucket `cvs` en Supabase Storage de forma acotada y purga (o contabiliza
 * en dryRun) los archivos huérfanos/no referenciados en `profiles.cv_path` cuya fecha
 * de actualización (`updated_at || created_at`) supera `retentionDays` días (180 por defecto).
 *
 * Cero PII en logs ni en el objeto de retorno (solo contadores agregados).
 */
const purgeExpiredStorageCVs = async (
  adminClient,
  {
    dryRun = false,
    retentionDays = CV_RETENTION_DAYS,
    now = Date.now(),
    maxPrefixes = STORAGE_MAX_PREFIXES_PER_RUN,
    maxExpired = STORAGE_MAX_EXPIRED_PER_RUN,
    maxDepth = STORAGE_MAX_DEPTH,
  } = {}
) => {
  if (!adminClient?.storage || typeof adminClient.storage.from !== 'function') {
    return {
      bucket: CV_STORAGE_BUCKET,
      retention_days: retentionDays,
      scanned: 0,
      expired: 0,
      deleted: 0,
      protected_active_refs: 0,
      skipped_prefixes: 0,
      truncated: false,
      errors: 0,
      skipped: true,
    }
  }

  // Fail-closed: si falla la lectura de profiles.cv_path, abortar sin borrar archivos.
  const { paths: activeCvPaths, error: refsErr } = await loadActiveCvPaths(adminClient)
  if (refsErr) {
    console.error('[Cron] Error leyendo profiles.cv_path (abortando purga storage):', refsErr.message || 'unknown_error')
    return {
      bucket: CV_STORAGE_BUCKET,
      retention_days: retentionDays,
      scanned: 0,
      expired: 0,
      deleted: 0,
      protected_active_refs: 0,
      skipped_prefixes: 0,
      truncated: true,
      errors: 1,
    }
  }

  const bucket = adminClient.storage.from(CV_STORAGE_BUCKET)
  const cutoffMs = now - retentionDays * 24 * 60 * 60 * 1000
  const queue = [{ prefix: '', depth: 0 }]
  let queueIdx = 0
  let prefixesProcessed = 0
  const expiredPaths = []
  let scanned = 0
  let protectedActiveRefs = 0
  let skippedPrefixes = 0
  let truncated = false
  let deleted = 0
  let errors = 0

  while (queueIdx < queue.length) {
    if (prefixesProcessed >= maxPrefixes || expiredPaths.length >= maxExpired) {
      skippedPrefixes += queue.length - queueIdx
      truncated = true
      break
    }

    const { prefix, depth } = queue[queueIdx++]
    prefixesProcessed++
    let offset = 0

    for (let page = 0; page < STORAGE_MAX_PAGES_PER_PREFIX; page++) {
      const { data: items, error: listErr } = await bucket.list(prefix, {
        limit: STORAGE_LIST_LIMIT,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      })

      if (listErr) {
        errors++
        console.error('[Cron] Error listando bucket cvs:', listErr.message || 'unknown_error')
        break
      }

      if (!Array.isArray(items) || items.length === 0) break

      for (const item of items) {
        if (!item?.name || item.name === '.emptyFolderPlaceholder') continue
        const fullPath = normalizeStoragePath(prefix ? `${prefix}/${item.name}` : item.name)
        const isFolder = item.id === null || item.id === undefined

        if (isFolder) {
          if (depth < maxDepth) {
            queue.push({ prefix: fullPath, depth: depth + 1 })
          } else {
            skippedPrefixes++
            truncated = true
          }
          continue
        }

        scanned++
        const rawTs = item.updated_at || item.created_at
        const tsMs = rawTs ? Date.parse(rawTs) : NaN
        if (Number.isFinite(tsMs) && tsMs < cutoffMs) {
          if (activeCvPaths.has(fullPath)) {
            protectedActiveRefs++
            continue
          }
          if (expiredPaths.length >= maxExpired) {
            truncated = true
            break
          }
          expiredPaths.push(fullPath)
        }
      }

      if (expiredPaths.length >= maxExpired) break
      if (items.length < STORAGE_LIST_LIMIT) break
      if (page === STORAGE_MAX_PAGES_PER_PREFIX - 1) {
        truncated = true
        break
      }
      offset += STORAGE_LIST_LIMIT
    }
  }

  if (!dryRun && expiredPaths.length > 0) {
    for (let i = 0; i < expiredPaths.length; i += STORAGE_REMOVE_BATCH) {
      const chunk = expiredPaths.slice(i, i + STORAGE_REMOVE_BATCH)
      const { data: removed, error: removeErr } = await bucket.remove(chunk)
      if (removeErr) {
        errors++
        console.error('[Cron] Error eliminando lote del bucket cvs:', removeErr.message || 'unknown_error')
      } else {
        deleted += Array.isArray(removed) ? removed.length : chunk.length
      }
    }
  }

  return {
    bucket: CV_STORAGE_BUCKET,
    retention_days: retentionDays,
    scanned,
    expired: expiredPaths.length,
    deleted,
    protected_active_refs: protectedActiveRefs,
    skipped_prefixes: skippedPrefixes,
    truncated,
    errors,
  }
}

/**
 * Ejecuta la purga de CVs expirados (>180 días) en BD (`cv_results`) y en
 * Supabase Storage (bucket `cvs`, protegiendo rutas referenciadas en `profiles.cv_path`).
 * Soporta modo `dryRun` estricto (`?dryRun=true` o `{ dryRun: true }`) sin efectuar
 * borrados destructivos. Es idempotente: si ocurre un error parcial en Storage tras la
 * purga de BD, responde HTTP 500 con `partial: true` para alertar a monitoreo.
 * Ruta: POST /api/admin/cron/purge-expired-cvs (respaldo de Railway Cron para pg_cron).
 */
const runPurgeExpiredCVs = async (req, res) => {
  if (!supabaseAdmin) {
    return res.status(503).json({ ok: false, error: 'Supabase admin no configurado' })
  }

  const parsedDryRun = parseDryRun(req)
  if (!parsedDryRun.valid) {
    return res.status(400).json({ ok: false, error: 'Parámetro dryRun inválido (usa true o false)' })
  }
  const dryRun = parsedDryRun.value

  try {
    let purged = 0
    if (dryRun) {
      if (typeof supabaseAdmin.from === 'function') {
        const { count, error } = await supabaseAdmin
          .from('cv_results')
          .select('id', { count: 'exact', head: true })
          .not('expires_at', 'is', null)
          .lt('expires_at', new Date().toISOString())
        if (error) throw error
        purged = Number(count ?? 0)
      }
    } else {
      const { data, error } = await supabaseAdmin.rpc('purge_expired_cv_results')
      if (error) throw error
      purged = Number(data?.[0]?.purged_count ?? data ?? 0)
    }

    const storage = await purgeExpiredStorageCVs(supabaseAdmin, { dryRun })
    const ok = storage.errors === 0
    const partial = !ok && (purged > 0 || storage.deleted > 0)

    console.log(
      `[Cron] purge-expired-cvs completado (dryRun=${dryRun}): db=${purged}, storage_scanned=${storage.scanned}, storage_expired=${storage.expired}, storage_deleted=${storage.deleted}, protected=${storage.protected_active_refs}, truncated=${storage.truncated}, storage_errors=${storage.errors}`
    )

    return res.status(ok ? 200 : 500).json({
      ok,
      partial,
      dry_run: dryRun,
      purged_count: purged,
      storage,
      executed_at: new Date().toISOString(),
    })
  } catch (err) {
    console.error('[Cron] Error en purge-expired-cvs:', err.message)
    return res.status(500).json({ ok: false, error: 'Error ejecutando purga de CVs' })
  }
}

module.exports = { runEmailTriggers, runPurgeExpiredCVs, purgeExpiredStorageCVs, parseDryRun }
