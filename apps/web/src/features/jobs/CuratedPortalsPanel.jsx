// features/jobs/CuratedPortalsPanel.jsx
// Panel colapsable de portales especializados curados (DESIGN.md: Calma Ejecutiva).
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowSquareOut, CaretDown, Compass, Lightbulb } from '@phosphor-icons/react'
import { PORTAL_CATEGORIES, buildPortalSearchUrl } from './remotePortals'

export default function CuratedPortalsPanel({ keywords = '', remoteOnly = false }) {
  const { t } = useTranslation('jobs')
  const [open, setOpen] = useState(Boolean(remoteOnly))
  const [activeCat, setActiveCat] = useState('remote_global')

  useEffect(() => {
    if (remoteOnly) setOpen(true)
  }, [remoteOnly])

  const category = PORTAL_CATEGORIES.find((c) => c.id === activeCat) || PORTAL_CATEGORIES[0]

  return (
    <section
      aria-label={t('jobMatches.portals.title', 'Directorio curado de portales remotos y especializados')}
      className="mt-6 bg-white rounded-2xl border border-[#0B1F36]/10 overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full min-h-[56px] px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#EBF8F8] text-[#007A7D] flex items-center justify-center shrink-0">
            <Compass size={18} weight="duotone" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#0B1F36]">
              {t('jobMatches.portals.title', 'Portales recomendados para ampliar tu búsqueda')}
            </h2>
            <p className="text-xs text-[#64748B] truncate">
              {t('jobMatches.portals.subtitle', 'Accesos directos pre-llenados según tu cargo objetivo (Remoto, Tech LATAM y Freelance)')}
            </p>
          </div>
        </div>

        <CaretDown
          size={18}
          weight="bold"
          className={`text-[#4A5B6D] shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="px-5 pb-5 pt-2 border-t border-[#0B1F36]/10 space-y-4">
          {/* Tabs por categoría */}
          <div className="flex flex-wrap gap-2">
            {PORTAL_CATEGORIES.map((cat) => {
              const active = cat.id === activeCat
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCat(cat.id)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                    active
                      ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                      : 'bg-[#FAF9F6] text-[#4A5B6D] border-[#0B1F36]/10 hover:text-[#0B1F36] hover:border-[#0B1F36]/25'
                  }`}
                >
                  {t(cat.labelKey, cat.defaultLabel)}
                </button>
              )
            })}
          </div>

          {/* Consejo práctico de enfoque */}
          <div className="flex items-start gap-2.5 rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/10 px-4 py-3 text-xs text-[#4A5B6D]">
            <Lightbulb size={16} weight="duotone" className="text-[#007A7D] shrink-0 mt-0.5" />
            <p>
              {t(
                'jobMatches.portals.tip',
                'No te registres en los 30: elige 5 a 6 portales afines a tu perfil, completa tu perfil al 100% y activa alertas semanales.'
              )}
            </p>
          </div>

          {/* Tarjetas de portales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {category.portals.map((portal) => {
              const href = buildPortalSearchUrl(portal, keywords)
              return (
                <a
                  key={portal.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group rounded-xl border border-[#0B1F36]/10 bg-white hover:border-[#00B4B8] p-4 flex flex-col justify-between gap-2.5 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0B1F36] group-hover:text-[#007A7D] transition-colors">
                        {portal.name}
                      </span>
                      {portal.integratedInElvia && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EBF8F8] text-[#007A7D] shrink-0">
                          {t('jobMatches.portals.liveInElvia', 'En vivo en ELVIA')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] leading-relaxed">
                      {t(portal.focusKey, portal.defaultFocus)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#0B1F36]/5 text-xs">
                    <span className="text-[#64748B] truncate">{portal.domain}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0B1F36] group-hover:text-[#007A7D] shrink-0">
                      <span>{t('jobMatches.portals.openCta', 'Abrir búsqueda')}</span>
                      <ArrowSquareOut size={13} weight="bold" />
                    </span>
                  </div>
                </a>
              )
            })}
          </div>
          <p className="text-[11px] text-[#64748B] pt-1">
            {t('jobMatches.externalDisclaimer')}
          </p>
        </div>
      )}
    </section>
  )
}
