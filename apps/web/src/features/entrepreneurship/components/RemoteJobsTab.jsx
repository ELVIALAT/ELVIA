import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import {
  GlobeHemisphereWest, MagnifyingGlass, ArrowSquareOut,
  BookmarkSimple, Check, Compass, Translate, ArrowClockwise,
} from '@phosphor-icons/react'

export default function RemoteJobsTab({
  data,
  loading,
  error,
  query,
  setQuery,
  includeB2,
  setIncludeB2,
  langFilter,
  setLangFilter,
  latamOnly,
  setLatamOnly,
  onSearch,
  onSaveToPipeline,
  suggestedRoles = [],
}) {
  const { t } = useTranslation('modules')
  const navigate = useNavigate()
  const [savedIds, setSavedIds] = useState({})
  const [savingId, setSavingId] = useState(null)
  const [saveError, setSaveError] = useState('')

  const handleSave = async (job) => {
    setSavingId(job.id)
    setSaveError('')
    const res = await onSaveToPipeline(job)
    setSavingId(null)
    if (res?.ok) {
      setSavedIds((prev) => ({ ...prev, [job.id]: true }))
    } else {
      setSaveError(res?.error || t('entrepreneurship.remote.saveError'))
    }
  }

  const handleCompareCv = (job) => {
    try {
      sessionStorage.setItem('cv_vs_job_prefill', JSON.stringify({
        titulo: job.title,
        empresa: job.company,
        descripcion: job.snippet || `${job.title} — ${job.company} (${job.location})`,
        url: job.url,
      }))
    } catch {
      // no bloqueante
    }
    navigate('/cv-vs-job')
  }

  const eligible = data?.eligibleLanguages || []
  const b2Languages = data?.b2Languages || []
  const activeCodes = data?.activeLanguageCodes || []
  const jobs = data?.jobs || []
  const assumedSpanish = eligible.length === 1 && eligible[0]?.assumed

  return (
    <div className="space-y-5">
      {/* Cabecera de idiomas y filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <GlobeHemisphereWest size={20} weight="duotone" className="text-teal-600" />
              {t('entrepreneurship.remote.title')}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              <Trans i18nKey="entrepreneurship.remote.subtitle" ns="modules" components={{ b: <strong /> }} />
            </p>
          </div>
        </div>

        {/* Sugerencias rápidas del perfil */}
        {suggestedRoles.length > 0 && (
          <div className="rounded-xl bg-[#F4F8FB] border border-[#DDE7F0] px-4 py-3 space-y-2">
            <p className="text-xs font-bold text-[#0B1F36] flex items-center gap-1.5">
              <Compass size={15} weight="duotone" className="text-[#007A7D]" />
              {t('entrepreneurship.remote.suggestedTitle')}
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedRoles.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => { setQuery(role); onSearch({ q: role }) }}
                  className="min-h-[38px] px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-[#CBD8E4] text-[#0B1F36] hover:border-[#00B4B8] hover:text-[#007A7D] transition-colors cursor-pointer"
                >
                  {role}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Idiomas detectados */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-bold text-slate-500 flex items-center gap-1 mr-1">
            <Translate size={15} /> {t('entrepreneurship.remote.eligibleLanguages')}
          </span>
          <button
            type="button"
            onClick={() => { setLangFilter('all'); onSearch({ lang: 'all' }) }}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
              langFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t('entrepreneurship.remote.allLanguages', { count: activeCodes.length })}
          </button>
          {eligible.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => { setLangFilter(l.code); onSearch({ lang: l.code }) }}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                langFilter === l.code ? 'bg-teal-600 text-white' : 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100'
              }`}
            >
              {l.label} ({l.level})
            </button>
          ))}
          {includeB2 && b2Languages.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => { setLangFilter(l.code); onSearch({ lang: l.code }) }}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                langFilter === l.code ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              {l.label} (B2)
            </button>
          ))}
        </div>

        {assumedSpanish && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            <Trans i18nKey="entrepreneurship.remote.assumedSpanishNotice" ns="modules" components={{ b: <strong /> }} />
          </p>
        )}

        {/* Buscador y toggles */}
        <form
          onSubmit={(e) => { e.preventDefault(); onSearch({}) }}
          className="flex flex-col sm:flex-row gap-3 pt-1"
        >
          <div className="relative flex-1">
            <MagnifyingGlass size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('entrepreneurship.remote.searchPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-primary text-white hover:opacity-95 disabled:opacity-50 shrink-0"
          >
            {loading ? <ArrowClockwise size={16} className="animate-spin" /> : <MagnifyingGlass size={16} weight="bold" />}
            {t('entrepreneurship.remote.searchButton')}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeB2}
              onChange={(e) => {
                const next = e.target.checked
                setIncludeB2(next)
                onSearch({ includeB2: next })
              }}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>
              {t('entrepreneurship.remote.includeB2Prefix')} <strong>{t('entrepreneurship.remote.includeB2Level')}</strong>
              {b2Languages.length > 0 ? ` (${b2Languages.map((l) => l.label).join(', ')})` : ''}
            </span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={latamOnly}
              onChange={(e) => {
                const next = e.target.checked
                setLatamOnly(next)
                onSearch({ latamOnly: next })
              }}
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <span>
              <Trans i18nKey="entrepreneurship.remote.latamOnly" ns="modules" components={{ b: <strong /> }} />
            </span>
          </label>
        </div>

        {(error || saveError) && (
          <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {error || saveError}
          </p>
        )}
      </div>

      {/* Lista de vacantes */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          {t('entrepreneurship.remote.loading')}
        </div>
      ) : jobs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">{t('entrepreneurship.remote.emptyTitle')}</p>
          <p className="text-xs text-slate-500">
            {t('entrepreneurship.remote.emptyBody')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>
              <Trans i18nKey="entrepreneurship.remote.showingCount" ns="modules" values={{ count: jobs.length }} components={{ b: <strong /> }} />
            </span>
            {Array.isArray(data?.sources) && data.sources.length > 0 && (
              <span>{t('entrepreneurship.remote.sources', { sources: data.sources.join(' · ') })}</span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3">
            {jobs.map((job) => (
              <div key={job.id} className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-teal-300 transition-colors shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                    <p className="text-xs font-semibold text-slate-600 mt-0.5">
                      {job.company} · <span className="text-slate-500 font-normal">{job.location}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                      {t(`entrepreneurship.remote.languages.${job.language}`, { defaultValue: job.language })}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {t('entrepreneurship.remote.viaSource', { source: job.source })}
                    </span>
                    {job.salary && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {job.salary}
                      </span>
                    )}
                  </div>
                </div>

                {job.snippet && (
                  <p className="text-xs text-slate-600 mt-2.5 leading-relaxed line-clamp-2">{job.snippet}</p>
                )}

                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                  >
                    {t('entrepreneurship.remote.viewOriginal')} <ArrowSquareOut size={14} weight="bold" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCompareCv(job)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition-colors cursor-pointer"
                  >
                    <Compass size={14} weight="duotone" />
                    {t('entrepreneurship.remote.compareCv')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSave(job)}
                    disabled={savingId === job.id || savedIds[job.id]}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-60"
                  >
                    {savedIds[job.id] ? (
                      <><Check size={14} weight="bold" className="text-emerald-600" /> {t('entrepreneurship.remote.savedPipeline')}</>
                    ) : (
                      <><BookmarkSimple size={14} weight="bold" /> {savingId === job.id ? t('entrepreneurship.remote.savingPipeline') : t('entrepreneurship.remote.savePipeline')}</>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-slate-500 pt-1">
            {t('entrepreneurship.externalDisclaimer')}
          </p>
        </div>
      )}
    </div>
  )
}
