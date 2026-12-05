import { useEffect, useState } from 'react'
import { ChartLineUp, Image, X } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import InfographicCardView from '../components/marketing/InfographicCardView'
import { fetchPublishedMarketingContent } from '../features/marketing/publicContentApi'

export default function Infografias() {
  const { t, i18n } = useTranslation('modules')
  const [liveItems, setLiveItems] = useState([])
  const [selectedInfo, setSelectedInfo] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchPublishedMarketingContent('infographic').then((items) => {
      if (!cancelled && Array.isArray(items)) setLiveItems(items)
    })
    return () => { cancelled = true }
  }, [])

  const isEn = i18n?.language?.startsWith('en')
  const rawItems = t('infographics.items', { returnObjects: true })
  const staticItems = Array.isArray(rawItems) ? rawItems : []

  const liveMapped = liveItems.map((item) => ({
    id: item.id || item.slug,
    titulo: (isEn ? (item.title_en || item.title_es) : item.title_es) || '',
    summary: (isEn ? (item.summary_en || item.summary_es) : item.summary_es) || '',
    tag: item.category || 'ELVIA',
    img: item.cover_image_url || '',
    infographic_spec: item.infographic_spec || null,
    citations: Array.isArray(item.citations) ? item.citations : [],
  }))

  const items = [...liveMapped, ...staticItems]

  return (
    <div className="min-h-screen bg-surface pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

        {/* Modal Infografía interactiva */}
        {selectedInfo && (
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setSelectedInfo(null)}
          >
            <div className="relative max-w-3xl w-full my-8" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setSelectedInfo(null)}
                aria-label={t('library.close', { defaultValue: 'Cerrar' })}
                className="absolute -top-10 right-0 text-white/80 hover:text-white transition-colors flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
              >
                <X size={18} /> {t('library.close', { defaultValue: 'Cerrar' })}
              </button>
              <InfographicCardView
                spec={selectedInfo.infographic_spec}
                title={selectedInfo.titulo}
                summary={selectedInfo.summary}
                citations={selectedInfo.citations}
                showPdfDownload
              />
            </div>
          </div>
        )}

        {/* Header */}
        <div className="mb-14 text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-teal-400/10 text-teal-500 mb-5 border border-teal-400/20 shadow-sm">
            <ChartLineUp size={36} weight="duotone" />
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-on-surface mb-4 tracking-tight">
            {t('infographics.titlePrefix')}{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-500">{t('infographics.titleHighlight')}</span>
          </h1>
          <p className="text-on-surface-variant text-base md:text-lg">{t('infographics.subtitle')}</p>
        </div>

        {/* Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-8">
          {items.map((info) => {
            const hasSpec = Boolean(info.infographic_spec)
            return (
              <div
                key={info.id}
                onClick={hasSpec ? () => setSelectedInfo(info) : undefined}
                role={hasSpec ? 'button' : undefined}
                tabIndex={hasSpec ? 0 : undefined}
                onKeyDown={hasSpec ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelectedInfo(info)
                  }
                } : undefined}
                className={`group flex flex-col bg-surface-container-lowest border border-outline-variant/30 rounded-3xl overflow-hidden shadow-sm hover:shadow-2xl hover:border-amber-400/40 transition-all duration-300 transform hover:-translate-y-1 ${hasSpec ? 'cursor-pointer' : ''}`}
              >

                {/* Contenedor Imagen / Spec preview */}
                <div className="aspect-square sm:aspect-[4/3] overflow-hidden relative bg-surface-container">
                  {info.img ? (
                    <img
                      src={info.img}
                      alt={info.titulo}
                      className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                      loading="lazy"
                    />
                  ) : hasSpec ? (
                    <div className="w-full h-full bg-[#0B1F36] text-white p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-teal-300 truncate">
                          {info.infographic_spec.eyebrow || 'ELVIA'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 text-[9px] font-black uppercase">
                          ELVIA
                        </span>
                      </div>
                      <p className="text-xs font-black leading-snug line-clamp-3">
                        {info.infographic_spec.headline || info.titulo}
                      </p>
                      {Array.isArray(info.infographic_spec.stats) && info.infographic_spec.stats[0] && (
                        <div className="bg-[#102A47] border border-teal-400/20 rounded-lg px-2.5 py-1.5">
                          <span className="text-sm font-black text-cyan-300">{info.infographic_spec.stats[0].value}</span>
                          <span className="block text-[10px] text-slate-300 truncate">{info.infographic_spec.stats[0].label}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-outline-variant">
                      <Image size={48} weight="thin" />
                    </div>
                  )}
                  {/* Gradiente Overlay inferior */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                </div>

                {/* Contenido inferior */}
                <div className="p-5 flex-1 flex flex-col justify-center">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-teal-600 mb-1.5 block">{info.tag}</span>
                  <h3 className="text-base font-bold text-on-surface line-clamp-2 leading-snug">{info.titulo}</h3>
                </div>

              </div>
            )
          })}
        </div>

      </div>
    </div>
  )
}
