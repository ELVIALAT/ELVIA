// admin.knowledge — base de conocimiento (RAG) del Bot ELVIA.
//   POST /knowledge/upload → sube PDF/TXT, lo chunkea (~1000 chars) e inserta
//                            en elvia_knowledge (búsqueda de texto, sin embedding).
//                            Permiso: `platform:knowledge_manage` (exclusivo super_admin).
//   GET  /knowledge/logs   → historial de documentos cargados.
//                            Permiso: `platform:knowledge_view`.

const express = require('express')
const multer = require('multer')
const pdfParse = require('pdf-parse')
const auth = require('../../middleware/auth')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { supabaseAdmin } = require('../../lib/supabase')
const { recordAuditEvent } = require('./audit.service')

const router = express.Router()
const upload = multer({ limits: { fileSize: 10 * 1024 * 1024 } }) // 10MB

const isMissingKnowledgeTable = (err) => err?.code === 'PGRST205' || err?.code === '42P01'

router.post(
  '/knowledge/upload',
  auth,
  requireStaffPermission('platform:knowledge_manage'),
  upload.single('file'),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!req.file) {
      return res.status(400).json({ error: 'Debes enviar un archivo (file).' })
    }

    try {
      const file = req.file
      let text = ''

      if (file.mimetype === 'application/pdf') {
        const data = await pdfParse(file.buffer)
        text = data.text
      } else if (file.mimetype === 'text/plain' || file.mimetype === 'text/markdown') {
        text = file.buffer.toString('utf-8')
      } else {
        return res.status(400).json({ error: 'Formato no soportado. Sube PDF o TXT.' })
      }

      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'El archivo está vacío o no se pudo extraer texto.' })
      }

      // Dividir texto en chunks de ~1000 caracteres por párrafo.
      const paragraphs = text.split(/\n\s*\n/)
      const chunks = []
      let currentChunk = ''
      for (const p of paragraphs) {
        if (currentChunk.length + p.length > 1000 && currentChunk.length > 0) {
          chunks.push(currentChunk.trim())
          currentChunk = ''
        }
        currentChunk += p + '\n\n'
      }
      if (currentChunk.trim().length > 0) chunks.push(currentChunk.trim())

      // Insertar chunks de forma masiva.
      const rows = chunks.map((chunk, i) => ({
        content: chunk,
        metadata: { filename: file.originalname, chunk_index: i },
      }))

      const { error: insertError } = await supabaseAdmin.from('elvia_knowledge').insert(rows)

      if (insertError) {
        if (isMissingKnowledgeTable(insertError)) {
          return res.status(503).json({
            error: 'La base de conocimiento IA aún no está inicializada en este entorno.',
          })
        }
        console.error('[KnowledgeUpload] Error al insertar:', insertError.code || 'ERR')
        throw new Error('Error al guardar los fragmentos en la base de datos.')
      }

      const insertCount = chunks.length

      // Registrar en el historial (no crítico si falta la tabla).
      const { error: logErr } = await supabaseAdmin.from('knowledge_logs').insert({
        filename: file.originalname,
        file_size_bytes: file.size,
        total_chunks: insertCount,
      })
      if (logErr && !isMissingKnowledgeTable(logErr)) {
        console.warn('[KnowledgeUpload] Error guardando knowledge_logs:', logErr.code || 'ERR')
      }

      await recordAuditEvent(
        {
          category: 'config',
          action: 'platform.knowledge_uploaded',
          metadata: { filename: file.originalname, chunks: insertCount },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )

      res.json({ ok: true, message: `Documento procesado. ${insertCount} fragmentos agregados a la IA.` })
    } catch (err) {
      console.error('[KnowledgeUpload] ERROR CRÍTICO:', err?.name || 'Error')
      res.status(500).json({ error: 'Error interno procesando el documento.' })
    }
  }
)

router.get('/knowledge/logs', auth, requireStaffPermission('platform:knowledge_view'), async (_req, res) => {
  res.set('Cache-Control', 'no-store')
  try {
    const { data, error } = await supabaseAdmin
      .from('knowledge_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .range(0, 199)

    if (error) {
      if (isMissingKnowledgeTable(error)) {
        console.warn('[Admin] Tabla knowledge_logs no inicializada en este entorno:', error.code)
        return res.json([])
      }
      throw error
    }
    res.json(data || [])
  } catch (err) {
    console.error('[Admin] Error listando logs de conocimiento:', err?.code || err?.name || 'Error')
    res.status(500).json({ error: 'Error al obtener el historial.' })
  }
})

module.exports = router
