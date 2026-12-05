import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { api } from '../../services/api'
import { descargarCV, matchCVVacante } from '../../services/cvService'
import Button from './Button'

/**
 * JobActionPanel handles:
 * 1. Compatibility analysis (CV vs Job)
 * 2. In-place tailored CV generation
 * 3. Download links for generated CV
 */
export default function JobActionPanel({
  vacante,
  cvId,
  cvText,
  compatibilidadInicial = null,
  onRefreshUsage,
  onSave,
  onCompatibilidadCalculada,
}) {
  const { t } = useTranslation('jobs')
  const [loadingCompat, setLoadingCompat] = useState(false)
  const [loadingMatch, setLoadingMatch]   = useState(false)
  const [resultadoCompat, setResultadoCompat] = useState(compatibilidadInicial)
  const [resultadoMatch, setResultadoMatch]   = useState(null)
  const [error, setError] = useState('')

  const verificarCompatibilidad = async () => {
    if (!cvText) return setError(t('actionPanel.selectCvFirst'))
    setLoadingCompat(true)
    setError('')
    try {
      const data = await api.post('/api/jobs/compatibility', {
        cvText,
        jobTitle:    vacante.title,
        jobCompany:  vacante.company,
        jobSnippet:  vacante.snippet,
        jobLink:     vacante.link,
        jobLocation: vacante.location,
        jobVia:      vacante.via,
      })
      if (data.error) return setError(data.error)
      setResultadoCompat(data)
      if (onCompatibilidadCalculada) onCompatibilidadCalculada(data.score)
      if (!data.fromCache && onRefreshUsage) onRefreshUsage()
      if (onSave) onSave()
    } catch {
      setError(t('actionPanel.compatError'))
    } finally {
      setLoadingCompat(false)
    }
  }

  const generarCV = async () => {
    if (!cvId) return setError(t('actionPanel.selectCvFromHistory'))
    setLoadingMatch(true)
    setError('')
    try {
      const jobText = `${vacante.title}\n${vacante.company || ''}\n${vacante.location || ''}\n\n${vacante.snippet || ''}`
      const data = await matchCVVacante(cvId, jobText)
      if (data.error) {
        if (data.error === 'LIMIT_REACHED') {
          setError(t('actionPanel.dailyLimitReached'))
        } else {
          setError(data.error)
        }
        return
      }
      setResultadoMatch(data)
      if (onRefreshUsage) onRefreshUsage()
    } catch (err) {
      setError(err.message || t('actionPanel.connectionError'))
    } finally {
      setLoadingMatch(false)
    }
  }

  const colorScore = (score) => {
    if (score >= 80) return { text: 'text-green-600', bg: 'bg-green-50 border-green-200' }
    if (score >= 50) return { text: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' }
    return { text: 'text-red-500', bg: 'bg-red-50 border-red-200' }
  }

  // Si ya tenemos resultado de compatibilidad o estamos cargando
  const tieneAnalisis = resultadoCompat || loadingCompat

  return (
    <div className="mt-4">
      {!tieneAnalisis && (
        <button onClick={verificarCompatibilidad} disabled={loadingCompat}
          className="flex items-center gap-2 text-xs font-medium text-primary hover:underline transition-all">
          {t('actionPanel.checkCompatibility')}
        </button>
      )}

      {loadingCompat && (
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          {t('actionPanel.analyzing')}
        </div>
      )}

      {resultadoCompat && !resultadoMatch && (
        <div className={`rounded-xl border p-4 ${colorScore(resultadoCompat.score).bg}`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">{t('actionPanel.compatibilityLabel')}</span>
              {resultadoCompat.fromCache && (
                <span className="text-[10px] bg-white text-gray-400 px-1.5 py-0.5 rounded-full border font-medium">{t('actionPanel.cachedHistory')}</span>
              )}
            </div>
            <span className={`text-xl font-bold ${colorScore(resultadoCompat.score).text}`}>{resultadoCompat.score}%</span>
          </div>
          
          <ul className="space-y-1.5 mb-4">
            {resultadoCompat.motivos.map((m, i) => (
              <li key={i} className="text-xs text-gray-700 flex gap-2">
                <span className="shrink-0 text-gray-400">•</span>
                <span>{m}</span>
              </li>
            ))}
          </ul>

          <div className="pt-3 border-t border-black/5">
            {resultadoCompat.score >= 75 ? (
              <>
                <Button onClick={generarCV} loading={loadingMatch} variant="primary" className="w-full text-xs py-2">
                  {t('actionPanel.generateTailoredCv')}
                </Button>
                <p className="text-[10px] text-gray-400 text-center mt-2 italic">
                  {t('actionPanel.tailoredCvHint')}
                </p>
              </>
            ) : (
              <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
                <span className="text-red-500 text-base shrink-0">✕</span>
                <div>
                  <p className="text-xs font-bold text-red-800">{t('actionPanel.unavailableTitle')}</p>
                  <p className="text-xs text-red-700 mt-0.5">{t('actionPanel.unavailableBody', { score: resultadoCompat.score })}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {resultadoMatch && (
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
          <div className="flex items-center gap-2 text-blue-800 font-bold text-sm mb-3">
            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {t('actionPanel.successTitle')}
          </div>
          <p className="text-xs text-blue-700 mb-4">
            <Trans i18nKey="jobs:actionPanel.successBody" components={{ strong: <strong /> }} />
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => descargarCV(resultadoMatch.id, 'pdf')} className="flex-1 text-xs">
              {t('actionPanel.downloadPdf')}
            </Button>
            <Button variant="outline" onClick={() => descargarCV(resultadoMatch.id, 'word')} className="flex-1 text-xs">
              {t('actionPanel.downloadWord')}
            </Button>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-red-500 font-medium">{error}</p>}
    </div>
  )
}
