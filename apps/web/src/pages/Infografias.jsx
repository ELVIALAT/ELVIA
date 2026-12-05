import { ChartLineUp, Image } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

export default function Infografias() {
  const { t } = useTranslation('modules')
  const rawItems = t('infographics.items', { returnObjects: true })
  const items = Array.isArray(rawItems) ? rawItems : []

  return (
    <div className="min-h-screen bg-surface pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        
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
          {items.map((info) => (
            <div key={info.id} className="group flex flex-col bg-surface-container-lowest border border-outline-variant/30 rounded-3xl overflow-hidden shadow-sm hover:shadow-2xl hover:border-amber-400/40 transition-all duration-300 transform hover:-translate-y-1">
              
              {/* Contenedor Imagen */}
              <div className="aspect-square sm:aspect-[4/3] overflow-hidden relative bg-surface-container">
                {info.img ? (
                  <img 
                    src={info.img} 
                    alt={info.titulo} 
                    className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                    loading="lazy"
                  />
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
          ))}
        </div>
        
      </div>
    </div>
  )
}
