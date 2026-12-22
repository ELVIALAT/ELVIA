// Biblioteca — centro de conocimiento con artículos y búsqueda
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BookOpen, MagnifyingGlass, Clock, Tag, X, ArrowRight, Lightbulb, Star, Images, ArrowSquareOut, LinkSimple } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import FeatureLocked from '../components/common/FeatureLocked'
import HelpBadge from '../components/common/HelpBadge'
import InfographicCardView from '../components/marketing/InfographicCardView'
import { fetchPublishedMarketingContent } from '../features/marketing/publicContentApi'
import { getCompetencyGuides } from '../features/competencies/competencyGuides'

// ── Colores por categoría ──────────────────────────────────────────────────────
const CATEGORIA_COLORS = {
  Competencias:  'bg-[#EBF8F8] text-[#007A7D] border-[#00B4B8]/30',
  Entrevistas:   'bg-blue-50 text-blue-600 border-blue-100',
  LinkedIn:      'bg-teal-50 text-teal-600 border-teal-100',
  CV:            'bg-purple-50 text-purple-600 border-purple-100',
  Networking:    'bg-amber-50 text-amber-600 border-amber-100',
  Empleabilidad: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  Bienestar:     'bg-rose-50 text-rose-600 border-rose-100',
}
const DEFAULT_CAT_COLOR = 'bg-slate-50 text-slate-600 border-slate-200'

function getSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  try {
    const parsed = new URL(rawUrl.trim())
    return parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

// ── Renderizador de contenido de artículo ─────────────────────────────────────
function RenderContenido({ secciones }) {
  const safeSecciones = Array.isArray(secciones) ? secciones : []
  return (
    <div className="prose prose-sm max-w-none space-y-4">
      {safeSecciones.map((s, i) => {
        if (s.t === 'intro') return (
          <p key={i} className="text-base text-gray-600 leading-relaxed border-l-4 border-primary/30 pl-4 italic">{s.v}</p>
        )
        if (s.t === 'h2') return (
          <h2 key={i} className="text-base font-bold text-gray-900 mt-6 mb-2">{s.v}</h2>
        )
        if (s.t === 'p') return (
          <p key={i} className="text-sm text-gray-600 leading-relaxed">{s.v}</p>
        )
        if (s.t === 'ul') return (
          <ul key={i} className="space-y-1.5 ml-1">
            {(Array.isArray(s.v) ? s.v : []).map((item, j) => (
              <li key={j} className="flex gap-2 text-sm text-gray-600">
                <span className="text-primary shrink-0 mt-0.5">•</span>{item}
              </li>
            ))}
          </ul>
        )
        if (s.t === 'ol') return (
          <ol key={i} className="space-y-2 ml-1">
            {(Array.isArray(s.v) ? s.v : []).map((item, j) => (
              <li key={j} className="flex gap-2.5 text-sm text-gray-600">
                <span className="font-bold text-primary shrink-0 w-4">{j + 1}.</span>{item}
              </li>
            ))}
          </ol>
        )
        if (s.t === 'tip') return (
          <div key={i} className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex gap-3">
            <Lightbulb size={16} weight="fill" className="text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600 mb-1">{s.title}</p>
              <p className="text-sm text-amber-800 leading-relaxed">{s.v}</p>
            </div>
          </div>
        )
        return null
      })}
    </div>
  )
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function Biblioteca() {
  const { t, i18n } = useTranslation('modules')
  const [searchParams, setSearchParams] = useSearchParams()
  const { loading } = useAuth()
  const { featuresDesbloqueadas } = useProfile()
  const [busqueda, setBusqueda] = useState('')
  const [categoriaActiva, setCategoriaActiva] = useState('Todos')
  const [articuloAbierto, setArticuloAbierto] = useState(null)
  const [infografiaAbierta, setInfografiaAbierta] = useState(null)
  const [liveItems, setLiveItems] = useState([])
  const [allowCompetencyGuides, setAllowCompetencyGuides] = useState(() =>
    String(searchParams.get('guide') || '').startsWith('guide-')
  )

  useEffect(() => {
    const guideId = searchParams.get('guide')
    if (!guideId) return
    if (guideId.startsWith('guide-')) setAllowCompetencyGuides(true)
    const guides = getCompetencyGuides(i18n?.language)
    const found = guides.find((g) => g.id === guideId)
    if (found) {
      setCategoriaActiva('Competencias')
      setArticuloAbierto(found)
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams, i18n?.language])

  useEffect(() => {
    if (!articuloAbierto && !infografiaAbierta) return undefined
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setArticuloAbierto(null)
        setInfografiaAbierta(null)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [articuloAbierto, infografiaAbierta])

  useEffect(() => {
    if (!featuresDesbloqueadas) return
    let cancelled = false
    fetchPublishedMarketingContent().then((items) => {
      if (!cancelled && Array.isArray(items)) setLiveItems(items)
    })
    return () => { cancelled = true }
  }, [featuresDesbloqueadas])

  if (loading) return null

  const isEn = i18n?.language?.startsWith('en')

  const rawArticles = t('library.articles', { returnObjects: true })
  const staticArticulos = Array.isArray(rawArticles) ? rawArticles : []
  const rawInfografias = t('library.infographics', { returnObjects: true })
  const staticInfografias = Array.isArray(rawInfografias) ? rawInfografias : []

  const liveArticulos = liveItems
    .filter((item) => item?.kind === 'article')
    .map((item) => ({
      id: item.id || item.slug,
      titulo: (isEn ? (item.title_en || item.title_es) : item.title_es) || '',
      descripcion: (isEn ? (item.summary_en || item.summary_es) : item.summary_es) || '',
      categoria: item.category || 'Empleabilidad',
      secciones: (isEn && Array.isArray(item.sections_en) && item.sections_en.length)
        ? item.sections_en
        : (Array.isArray(item.sections_es) ? item.sections_es : []),
      tiempo_lectura: item.read_minutes || 5,
      fecha: item.published_at ? item.published_at.slice(0, 10) : '',
      tags: Array.isArray(item.tags) ? item.tags : [],
      citations: Array.isArray(item.citations) ? item.citations : [],
    }))

  const liveInfografias = liveItems
    .filter((item) => item?.kind === 'infographic')
    .map((item) => ({
      id: item.id || item.slug,
      titulo: (isEn ? (item.title_en || item.title_es) : item.title_es) || '',
      descripcion: (isEn ? (item.summary_en || item.summary_es) : item.summary_es) || '',
      categoria: item.category || 'Empleabilidad',
      tags: Array.isArray(item.tags) ? item.tags : [],
      src: item.cover_image_url || '',
      infographic_spec: item.infographic_spec || null,
      citations: Array.isArray(item.citations) ? item.citations : [],
    }))

  const competencyGuides = getCompetencyGuides(i18n?.language)
  const articulos = featuresDesbloqueadas
    ? [...competencyGuides, ...liveArticulos, ...staticArticulos]
    : competencyGuides
  const infografias = featuresDesbloqueadas ? [...liveInfografias, ...staticInfografias] : []

  if (!featuresDesbloqueadas && !allowCompetencyGuides) {
    return (
      <FeatureLocked
        titulo={t('library.locked.title')}
        descripcion={t('library.locked.description')}
        icono={<BookOpen size={44} weight="light" />}
      />
    )
  }

  const categorias = ['Todos', ...new Set(articulos.map(a => a.categoria))]

  const filtrados = articulos.filter(a => {
    const q = busqueda.toLowerCase()
    const matchBusqueda = !busqueda
      || (a.titulo || '').toLowerCase().includes(q)
      || (Array.isArray(a.tags) && a.tags.some(tg => String(tg).toLowerCase().includes(q)))
      || (a.descripcion || '').toLowerCase().includes(q)
    const matchCategoria = categoriaActiva === 'Todos' || a.categoria === categoriaActiva
    return matchBusqueda && matchCategoria
  })

  const getCatLabel = (cat) => t(`library.categories.${cat}`, { defaultValue: cat })

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">

      {/* Modal Infografía */}
      {infografiaAbierta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={infografiaAbierta.titulo}
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setInfografiaAbierta(null)}
        >
          <div className="relative max-w-3xl w-full max-h-[92vh] flex flex-col items-center" onClick={e => e.stopPropagation()}>
            <div className="w-full flex items-center justify-between gap-3 mb-2.5 px-1">
              <p className="text-white text-sm font-semibold truncate">{infografiaAbierta.titulo}</p>
              <button
                type="button"
                onClick={() => setInfografiaAbierta(null)}
                className="min-h-[40px] px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer"
              >
                <X size={16} /> {t('library.close')}
              </button>
            </div>
            {infografiaAbierta.infographic_spec && !infografiaAbierta.src ? (
              <div className="w-full overflow-y-auto rounded-2xl">
                <InfographicCardView
                  spec={infografiaAbierta.infographic_spec}
                  title={infografiaAbierta.titulo}
                  summary={infografiaAbierta.descripcion}
                  citations={infografiaAbierta.citations}
                  showPdfDownload
                />
              </div>
            ) : (
              <img
                src={infografiaAbierta.src}
                alt={infografiaAbierta.titulo}
                className="max-h-[82vh] w-auto max-w-full object-contain rounded-2xl shadow-2xl bg-white"
              />
            )}
          </div>
        </div>
      )}

      {/* Modal artículo */}
      {articuloAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setArticuloAbierto(null)}
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-8" onClick={e => e.stopPropagation()}>
            {/* Header modal */}
            <div className="flex items-start justify-between p-6 border-b border-gray-100">
              <div className="flex-1 pr-4">
                <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border ${CATEGORIA_COLORS[articuloAbierto.categoria] || DEFAULT_CAT_COLOR}`}>
                  {getCatLabel(articuloAbierto.categoria)}
                </span>
                <h2 className="text-xl font-bold text-gray-900 mt-2 leading-snug">{articuloAbierto.titulo}</h2>
                <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                  <span className="flex items-center gap-1"><Clock size={12} />{t('library.readTimeModal', { minutes: articuloAbierto.tiempo_lectura })}</span>
                  <span>{articuloAbierto.fecha}</span>
                </div>
              </div>
              <button type="button" onClick={() => setArticuloAbierto(null)}
                aria-label={t('library.close')}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors shrink-0 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            {/* Contenido */}
            <div className="p-6">
              <RenderContenido secciones={articuloAbierto.secciones} />
            </div>
            {/* Fuentes verificadas */}
            {Array.isArray(articuloAbierto.citations) && articuloAbierto.citations.length > 0 && (
              <div className="px-6 pb-4 pt-3 border-t border-gray-100">
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2 flex items-center gap-1">
                  <LinkSimple size={12} /> Fuentes verificadas
                </p>
                <ul className="space-y-1 text-xs text-gray-600">
                  {articuloAbierto.citations.map((cit, idx) => {
                    const safeUrl = getSafeHttpsUrl(cit?.url)
                    const label = cit?.title || cit?.publisher || safeUrl || 'Fuente'
                    const suffix = cit?.publisher && cit?.title ? ` — ${cit.publisher}` : ''
                    return (
                      <li key={`${label}-${idx}`}>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                          >
                            {label}
                            {suffix}
                          </a>
                        ) : (
                          <span>
                            {label}
                            {suffix}
                          </span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            {/* Tags */}
            <div className="px-6 pb-6 flex flex-wrap gap-1.5">
              {(Array.isArray(articuloAbierto.tags) ? articuloAbierto.tags : []).map(tg => (
                <span key={tg} className="text-[10px] text-gray-400 bg-gray-100 rounded-full px-2 py-0.5">#{tg}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-1">
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            {t('library.header.title')}
            <HelpBadge id="biblioteca.main" />
          </h1>
          <span className="text-xs font-semibold bg-primary/10 text-primary rounded-full px-2.5 py-0.5">
            {t('library.header.count', { count: articulos.length })}
          </span>
        </div>
        <p className="text-sm text-gray-500">{t('library.header.subtitle')}</p>
      </div>

      {/* Buscador */}
      <div className="relative mb-5">
        <MagnifyingGlass size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          placeholder={t('library.searchPlaceholder')}
          className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
        />
        {busqueda && (
          <button onClick={() => setBusqueda('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={14} />
          </button>
        )}
      </div>

      {/* Filtros de categoría */}
      <div className="flex gap-2 flex-wrap mb-6">
        {categorias.map(cat => (
          <button key={cat} onClick={() => setCategoriaActiva(cat)}
            className={`text-xs font-semibold px-3.5 py-1.5 rounded-full border transition-colors
              ${categoriaActiva === cat
                ? 'bg-primary text-white border-primary'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>
            {getCatLabel(cat)}
          </button>
        ))}
      </div>

      {/* Grid de artículos */}
      {filtrados.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <BookOpen size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">{t('library.emptyTitle', { query: busqueda })}</p>
          <p className="text-sm mt-1">{t('library.emptySubtitle')}</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-5">
          {filtrados.map(articulo => (
            <button key={articulo.id} onClick={() => setArticuloAbierto(articulo)}
              className="group text-left bg-white border border-gray-200 rounded-2xl p-6 hover:border-primary/40 hover:shadow-md transition-all duration-200">

              {/* Categoría */}
              <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border ${CATEGORIA_COLORS[articulo.categoria] || DEFAULT_CAT_COLOR}`}>
                {getCatLabel(articulo.categoria)}
              </span>

              {/* Título */}
              <h3 className="text-base font-bold text-gray-900 mt-3 mb-2 leading-snug group-hover:text-primary transition-colors">
                {articulo.titulo}
              </h3>

              {/* Descripción */}
              <p className="text-sm text-gray-500 leading-relaxed line-clamp-2">{articulo.descripcion}</p>

              {/* Meta */}
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100">
                <div className="flex items-center gap-3 text-xs text-gray-400">
                  <span className="flex items-center gap-1"><Clock size={12} />{t('library.readTimeCard', { minutes: articulo.tiempo_lectura })}</span>
                  <span>{articulo.fecha}</span>
                </div>
                <span className="text-xs font-semibold text-primary flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  {t('library.readCta')} <ArrowRight size={12} weight="bold" />
                </span>
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-1 mt-3">
                {(Array.isArray(articulo.tags) ? articulo.tags : []).slice(0, 3).map(tg => (
                  <span key={tg} className="text-[10px] text-gray-400 bg-gray-50 rounded-full px-2 py-0.5 flex items-center gap-0.5">
                    <Tag size={9} />{tg}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* ── Sección Infografías ── */}
      {infografias.length > 0 && (
      <div className="mt-12">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
            <Images size={16} weight="duotone" className="text-purple-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">{t('library.infographicsTitle')}</h2>
            <p className="text-xs text-gray-400">{t('library.infographicsSubtitle')}</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-5">
          {infografias.map(inf => {
            const hasLiveSpec = Boolean(inf.infographic_spec && !inf.src)
            return (
              <div key={inf.id} className="group bg-white border border-gray-200 rounded-2xl overflow-hidden hover:border-purple-200 hover:shadow-md transition-all duration-200">
                {/* Preview */}
                <div className="relative overflow-hidden bg-gray-50 cursor-pointer" onClick={() => setInfografiaAbierta(inf)}>
                  {hasLiveSpec ? (
                    <div className="h-48 bg-[#0B1F36] text-white p-5 flex flex-col justify-between group-hover:scale-[1.01] transition-transform duration-300">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal-300 truncate">
                          {inf.infographic_spec.eyebrow || 'ELVIA · Inteligencia de Carrera'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 text-[9px] font-black uppercase tracking-widest">
                          ELVIA
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-black leading-snug line-clamp-2">
                          {inf.infographic_spec.headline || inf.titulo}
                        </p>
                        {Array.isArray(inf.infographic_spec.stats) && inf.infographic_spec.stats.length > 0 && (
                          <div className="flex gap-3 mt-3">
                            {inf.infographic_spec.stats.slice(0, 2).map((st, idx) => (
                              <div key={idx} className="bg-[#102A47] border border-teal-400/20 rounded-lg px-2.5 py-1.5 min-w-0">
                                <p className="text-xs font-black text-cyan-300 truncate">{st?.value}</p>
                                <p className="text-[10px] text-slate-300 truncate">{st?.label}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <img src={inf.src} alt={inf.titulo} className="w-full object-cover h-48 object-top group-hover:scale-[1.02] transition-transform duration-300" />
                  )}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <div className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity bg-white/90 rounded-xl px-4 py-2 flex items-center gap-2 text-sm font-semibold text-gray-800">
                      <ArrowSquareOut size={15} /> {t('library.viewFull')}
                    </div>
                  </div>
                </div>
                {/* Info */}
                <div className="p-5">
                  <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border ${CATEGORIA_COLORS[inf.categoria] || 'bg-purple-50 text-purple-600 border-purple-100'}`}>
                    {getCatLabel(inf.categoria)}
                  </span>
                  <h3 className="text-base font-bold text-gray-900 mt-2 mb-1">{inf.titulo}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{inf.descripcion}</p>
                  <div className="flex flex-wrap gap-1 mt-3">
                    {(Array.isArray(inf.tags) ? inf.tags : []).map(tg => (
                      <span key={tg} className="text-[10px] text-gray-400 bg-gray-50 rounded-full px-2 py-0.5 flex items-center gap-0.5">
                        <Tag size={9} />{tg}
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button onClick={() => setInfografiaAbierta(inf)}
                      className="flex-1 text-xs font-semibold border border-gray-200 hover:border-purple-300 hover:text-purple-600 text-gray-600 rounded-xl py-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer">
                      <ArrowSquareOut size={13} /> {t('library.viewFull')}
                    </button>
                    {hasLiveSpec ? (
                      <button onClick={() => setInfografiaAbierta(inf)}
                        className="flex-1 text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer">
                        {t('library.download')}
                      </button>
                    ) : (
                      <a href={inf.src} download
                        className="flex-1 text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer">
                        {t('library.download')}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      )}

      {/* CTA próximos artículos */}
      <div className="mt-10 bg-gradient-to-r from-primary/5 to-secondary/5 border border-primary/10 rounded-2xl p-6 text-center">
        <Star size={20} weight="duotone" className="text-primary mx-auto mb-2" />
        <p className="text-sm font-semibold text-gray-800 mb-1">{t('library.comingSoonTitle')}</p>
        <p className="text-xs text-gray-500">{t('library.comingSoonBody')}</p>
      </div>
    </div>
  )
}
