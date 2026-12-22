import { useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import {
  Briefcase, DownloadSimple, ArrowClockwise,
  ArrowSquareOut, Copy, Check, ShieldCheck,
} from '@phosphor-icons/react'
import { generarPdf } from '../../../utils/pdf'

const SPECIALTY_KEYS = ['all', 'Finanzas', 'Operaciones', 'Tecnología', 'Marketing', 'Comercial', 'RRHH', 'Estrategia']

export default function FractionalTab({
  offer,
  platforms,
  defaultRole,
  onGenerate,
  generating,
  error,
}) {
  const { t } = useTranslation('modules')
  const [rolObjetivo, setRolObjetivo] = useState(defaultRole || '')
  const [specialty, setSpecialty] = useState('all')
  const [copiedKey, setCopiedKey] = useState(null)
  const [downloading, setDownloading] = useState(false)
  const pdfRef = useRef(null)

  const copyText = (key, txt) => {
    navigator.clipboard?.writeText(txt || '')
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const handleDownloadPdf = async () => {
    if (!pdfRef.current) return
    setDownloading(true)
    try {
      await generarPdf(pdfRef.current, {
        filename: t('entrepreneurship.fractional.filename'),
        margin: 10,
        format: 'a4',
      })
    } finally {
      setDownloading(false)
    }
  }

  const filteredPlatforms = (platforms || []).filter((p) => {
    if (specialty === 'all') return true
    return (p.specialties || []).some((s) => s.toLowerCase().includes(specialty.toLowerCase()))
  })

  return (
    <div className="space-y-6">
      {/* Generador IA Fractional */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Briefcase size={20} weight="duotone" className="text-indigo-600" />
              {t('entrepreneurship.fractional.title')}
            </h2>
            <p className="text-sm text-slate-600">
              <Trans i18nKey="entrepreneurship.fractional.subtitle" ns="modules" components={{ b: <strong /> }} />
            </p>
          </div>
          {offer && (
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors shrink-0 disabled:opacity-50"
            >
              <DownloadSimple size={16} weight="bold" />
              {downloading ? t('entrepreneurship.fractional.generatingPdf') : t('entrepreneurship.fractional.downloadPdf')}
            </button>
          )}
        </div>

        {!offer ? (
          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={rolObjetivo}
              onChange={(e) => setRolObjetivo(e.target.value)}
              maxLength={200}
              placeholder={t('entrepreneurship.fractional.rolePlaceholder')}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={() => onGenerate(rolObjetivo)}
              disabled={generating}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
            >
              {generating ? (
                <>
                  <ArrowClockwise size={16} className="animate-spin" />
                  {t('entrepreneurship.fractional.generating')}
                </>
              ) : (
                <>
                  <Briefcase size={16} weight="bold" />
                  {t('entrepreneurship.fractional.generate')}
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/10 px-4 py-3 text-xs text-[#4A5B6D] leading-relaxed">
            {t('entrepreneurship.fractional.oneTimeNote')}
          </div>
        )}

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {error}
          </p>
        )}
      </div>

      {/* Resultado Fractional */}
      {offer && (
        <div ref={pdfRef} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="border-b border-slate-100 pb-4">
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full">
              {t('entrepreneurship.fractional.badge')}
            </span>
            <h3 className="text-xl font-extrabold text-slate-900 mt-2">{offer.titular_fractional}</h3>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">{offer.propuesta_valor}</p>
          </div>

          {/* 3 Paquetes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4" style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
            {(offer.paquetes || []).map((pkg, idx) => (
              <div key={idx} style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                    {pkg.dedicacion}
                  </span>
                  <h4 className="text-sm font-extrabold text-slate-900 mt-0.5">{pkg.nombre}</h4>
                  <p className="text-xs text-slate-600 mt-1">{pkg.ideal_para}</p>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                    {(pkg.alcance || []).map((a, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-indigo-500 font-bold">•</span>
                        <span>{a}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {Array.isArray(pkg.kpis_esperados) && pkg.kpis_esperados.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-200/70">
                    <p className="text-[10px] font-bold uppercase text-slate-500 mb-1">{t('entrepreneurship.fractional.expectedKpis')}</p>
                    <p className="text-xs text-slate-700">{pkg.kpis_esperados.join(' · ')}</p>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Pitch + LinkedIn */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
            <div className="rounded-xl border border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-700">{t('entrepreneurship.fractional.pitchTitle')}</p>
                <button
                  type="button"
                  data-html2canvas-ignore="true"
                  onClick={() => copyText('pitch', offer.pitch_60s)}
                  className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
                >
                  {copiedKey === 'pitch' ? <><Check size={13} /> {t('entrepreneurship.fractional.copied')}</> : <><Copy size={13} /> {t('entrepreneurship.fractional.copy')}</>}
                </button>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">{offer.pitch_60s}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-700">{t('entrepreneurship.fractional.linkedinTitle')}</p>
                <button
                  type="button"
                  data-html2canvas-ignore="true"
                  onClick={() => copyText('linkedin', offer.mensaje_linkedin)}
                  className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
                >
                  {copiedKey === 'linkedin' ? <><Check size={13} /> {t('entrepreneurship.fractional.copied')}</> : <><Copy size={13} /> {t('entrepreneurship.fractional.copy')}</>}
                </button>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">{offer.mensaje_linkedin}</p>
            </div>
          </div>

          {/* Checklist */}
          {Array.isArray(offer.checklist_legal_fiscal) && offer.checklist_legal_fiscal.length > 0 && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                <ShieldCheck size={15} className="text-teal-600" />
                {t('entrepreneurship.fractional.legalTitle')}
              </p>
              <ul className="space-y-1 text-xs text-slate-600">
                {offer.checklist_legal_fiscal.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Directorio Curado de Plataformas Fractional */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">{t('entrepreneurship.fractional.directoryTitle')}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('entrepreneurship.fractional.directorySubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SPECIALTY_KEYS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpecialty(sp)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                  specialty === sp
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t(`entrepreneurship.fractional.specialties.${sp}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPlatforms.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 p-4 hover:border-indigo-300 transition-colors flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-bold text-sm text-slate-900">{p.name}</h4>
                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full shrink-0">
                    {p.region}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{p.description}</p>
                <p className="text-[11px] text-indigo-700 bg-indigo-50/70 rounded-lg px-2.5 py-1.5 mt-2.5">
                  <strong>{t('entrepreneurship.fractional.tipPrefix')}</strong> {p.tip}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {t('entrepreneurship.fractional.languagesLabel')} {(p.languages || []).join(' · ').toUpperCase()}
                </span>
                <a
                  href={p.searchUrl || p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                >
                  {t('entrepreneurship.fractional.exploreCta')} <ArrowSquareOut size={14} weight="bold" />
                </a>
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
          {t('entrepreneurship.externalDisclaimer')}
        </p>
      </div>
    </div>
  )
}
