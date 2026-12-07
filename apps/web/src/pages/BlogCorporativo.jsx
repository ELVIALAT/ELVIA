// pages/BlogCorporativo.jsx
// Blog Corporativo B2B de ELVIA (/blog y /blog/:slug), enfocado en RR. HH., Dirección y Marca Empleadora
// (separado de la Biblioteca interna de candidatos). Respeta Elms Sans, tonos #0B1F36/#FAF9F6/#007A7D
// y controles mobile-first >=48px.
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle, List, X } from '@phosphor-icons/react'
import { BLOG_ARTICLES, BLOG_CATEGORIES, BLOG_COPY } from '../features/blog/articles'
import { IconCompania } from '../components/icons/ElviaIcons'

function getStoredLang() {
  if (typeof window === 'undefined') return 'es'
  try {
    const saved = window.localStorage?.getItem('elvia_landing_lang')
    if (saved === 'en' || saved === 'es') return saved
  } catch {
    // noop
  }
  return typeof navigator !== 'undefined' && String(navigator.language || '').toLowerCase().startsWith('en')
    ? 'en'
    : 'es'
}

export default function BlogCorporativo() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [lang, setLangState] = useState(getStoredLang)
  const [selectedCategory, setSelectedCategory] = useState('todos')
  const [menuOpen, setMenuOpen] = useState(false)

  const setLang = useCallback((next) => {
    const clean = next === 'en' ? 'en' : 'es'
    setLangState(clean)
    try {
      window.localStorage?.setItem('elvia_landing_lang', clean)
    } catch {
      // noop
    }
  }, [])

  const t = BLOG_COPY[lang] || BLOG_COPY.es
  const categories = BLOG_CATEGORIES[lang] || BLOG_CATEGORIES.es

  const activeArticle = slug ? BLOG_ARTICLES.find((a) => a.slug === slug) : null
  const localizedArticle = activeArticle ? activeArticle[lang] || activeArticle.es : null

  useEffect(() => {
    if (localizedArticle) {
      document.title = `${localizedArticle.title} · ELVIA Blog`
      const metaDesc = document.querySelector('meta[name="description"]')
      if (metaDesc) metaDesc.setAttribute('content', localizedArticle.excerpt)
    } else {
      document.title = t.seoTitle
      const metaDesc = document.querySelector('meta[name="description"]')
      if (metaDesc) metaDesc.setAttribute('content', t.seoDescription)
    }
  }, [localizedArticle, t.seoTitle, t.seoDescription])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const filteredArticles =
    selectedCategory === 'todos'
      ? BLOG_ARTICLES
      : BLOG_ARTICLES.filter((a) => a.categoryId === selectedCategory)

  const relatedArticles = activeArticle
    ? BLOG_ARTICLES.filter((a) => a.slug !== activeArticle.slug)
    : []

  return (
    <div
      data-testid="blog-corporativo-page"
      className="min-h-screen bg-[#FAF9F6] text-[#0B1F36] font-sans antialiased overflow-x-clip flex flex-col"
    >
      {menuOpen && (
        <div
          data-testid="blog-mobile-nav-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-[#0B1F36]/45 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <header className="sticky top-0 z-50 bg-[#0B1F36] border-b border-white/10 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center py-1 shrink-0" aria-label="ELVIA">
            <img
              src="/LOGOS/ELVIA_logo_dark_bg.svg"
              alt="ELVIA"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </Link>

          <nav className="hidden lg:flex items-center gap-2" aria-label="Navegación Blog">
            <Link
              to="/"
              className="min-h-[48px] px-3 inline-flex items-center text-sm font-medium text-white/80 hover:text-white transition-colors"
            >
              {t.backToHome}
            </Link>
            <Link
              to="/propuesta-v2"
              className="min-h-[48px] px-3 inline-flex items-center text-sm font-medium text-white/80 hover:text-white transition-colors"
            >
              {t.backToLanding2}
            </Link>
            <Link
              to="/blog"
              className="min-h-[48px] px-3 inline-flex items-center text-sm font-semibold text-[#5EEAD4] transition-colors"
            >
              Blog
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <div
              className="inline-flex items-center rounded-full p-0.5 bg-white/10 border border-white/15"
              role="group"
              aria-label="Language"
            >
              {['es', 'en'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`min-h-[48px] min-w-[48px] px-3 rounded-full text-xs font-semibold transition-colors ${
                    lang === code ? 'bg-white text-[#0B1F36]' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate('/acceso-empresas')}
              className="hidden md:inline-flex items-center gap-2 min-h-[48px] px-5 rounded-full text-xs font-semibold bg-white text-[#0B1F36] hover:bg-[#F4F8FB] transition-colors whitespace-nowrap"
            >
              <IconCompania size={15} accent="#007A7D" />
              <span>{lang === 'en' ? 'Enterprise Portal' : 'Acceso Empresas'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={lang === 'en' ? 'Menu' : 'Menú'}
              aria-expanded={menuOpen}
              className="lg:hidden inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl text-white hover:bg-white/10 transition-colors"
            >
              {menuOpen ? <X size={22} /> : <List size={22} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#0B1F36] px-4 pt-3 pb-5 space-y-1.5">
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className="flex items-center w-full min-h-[48px] px-3.5 rounded-xl text-sm font-medium text-white hover:bg-white/10"
            >
              {t.backToHome}
            </Link>
            <Link
              to="/propuesta-v2"
              onClick={() => setMenuOpen(false)}
              className="flex items-center w-full min-h-[48px] px-3.5 rounded-xl text-sm font-medium text-white hover:bg-white/10"
            >
              {t.backToLanding2}
            </Link>
            <Link
              to="/blog"
              onClick={() => setMenuOpen(false)}
              className="flex items-center w-full min-h-[48px] px-3.5 rounded-xl text-sm font-semibold text-[#5EEAD4] hover:bg-white/10"
            >
              Blog
            </Link>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false)
                navigate('/acceso-empresas')
              }}
              className="w-full min-h-[48px] px-4 rounded-full text-sm font-semibold bg-white text-[#0B1F36] inline-flex items-center justify-center gap-2 mt-2"
            >
              <IconCompania size={16} accent="#007A7D" />
              <span>{lang === 'en' ? 'Enterprise Portal' : 'Acceso Empresas'}</span>
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {slug && !activeArticle && (
          <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#0B1F36]">{t.notFoundTitle}</h1>
            <p className="text-sm sm:text-base text-[#4A5B6D]">{t.notFoundDesc}</p>
            <button
              type="button"
              onClick={() => navigate('/blog')}
              className="min-h-[48px] px-6 rounded-full bg-[#0B1F36] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <ArrowLeft size={16} />
              <span>{t.backToBlog}</span>
            </button>
          </section>
        )}

        {slug && activeArticle && localizedArticle && (
          <article data-testid="blog-article-detail" className="py-10 sm:py-16">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => navigate('/blog')}
                  className="min-h-[48px] px-4 rounded-full bg-white border border-[#0B1F36]/12 text-xs sm:text-sm font-semibold text-[#0B1F36] hover:border-[#007A7D]/45 transition-colors inline-flex items-center gap-2"
                >
                  <ArrowLeft size={15} />
                  <span>{t.backToBlog}</span>
                </button>

                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#007A7D]">
                  <span>{localizedArticle.categoryLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#64748B]">{activeArticle.publishedLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#64748B]">
                    {`${activeArticle.readMinutes} min`}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-semibold text-[#0B1F36] tracking-[-0.03em] leading-[1.12]">
                  {localizedArticle.title}
                </h1>

                <p className="text-base sm:text-lg text-[#4A5B6D] leading-relaxed">
                  {localizedArticle.excerpt}
                </p>
              </div>

              {/* Puntos clave */}
              <div className="rounded-2xl bg-[#F4F8FB] border border-[#007A7D]/20 p-5 sm:p-6 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#007A7D]">
                  {t.keyTakeawaysTitle}
                </p>
                <ul className="space-y-2.5">
                  {localizedArticle.takeaways.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm font-medium text-[#0B1F36]">
                      <CheckCircle size={16} className="text-[#007A7D] shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Cuerpo */}
              <div className="space-y-6">
                {localizedArticle.sections.map((sec, idx) => (
                  <section key={idx} className="space-y-2.5">
                    <h2 className="text-xl sm:text-2xl font-semibold text-[#0B1F36] tracking-[-0.02em]">
                      {sec.heading}
                    </h2>
                    <p className="text-sm sm:text-base text-[#4A5B6D] leading-relaxed">
                      {sec.body}
                    </p>
                  </section>
                ))}
              </div>

              {/* CTA B2B */}
              <div className="rounded-2xl bg-[#0B1F36] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <h3 className="text-lg font-semibold text-white">{t.ctaBoxTitle}</h3>
                  <p className="text-xs sm:text-sm text-white/80 max-w-[52ch]">{t.ctaBoxDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/#contacto-comercial')}
                  className="min-h-[48px] px-5 rounded-full bg-white text-[#0B1F36] text-xs sm:text-sm font-semibold hover:bg-[#F4F8FB] transition-colors inline-flex items-center justify-center gap-2 shrink-0"
                >
                  <span>{t.ctaBoxButton}</span>
                  <ArrowRight size={15} weight="bold" />
                </button>
              </div>

              {relatedArticles.length > 0 && (
                <div className="pt-6 border-t border-[#0B1F36]/10 space-y-4">
                  <h2 className="text-base font-semibold text-[#0B1F36]">{t.relatedTitle}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {relatedArticles.map((item) => {
                      const loc = item[lang] || item.es
                      return (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => navigate(`/blog/${item.slug}`)}
                          className="min-h-[48px] rounded-2xl bg-white border border-[#0B1F36]/10 p-4 text-left hover:border-[#007A7D]/45 transition-colors space-y-1.5"
                        >
                          <p className="text-xs font-semibold text-[#007A7D]">{loc.categoryLabel}</p>
                          <p className="text-sm font-semibold text-[#0B1F36] leading-snug">{loc.title}</p>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </article>
        )}

        {!slug && (
          <>
            <section className="bg-[#0B1F36] text-white py-12 sm:py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#5EEAD4]">
                  <BookOpen size={16} />
                  <span>{t.eyebrow}</span>
                </div>
                <h1 className="max-w-3xl text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08] text-white">
                  {t.title}
                </h1>
                <p className="max-w-2xl text-sm sm:text-base text-white/80 leading-relaxed">
                  {t.subtitle}
                </p>
              </div>
            </section>

            <section className="py-10 sm:py-14">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                <div
                  role="tablist"
                  aria-label={t.allCategoriesLabel}
                  className="flex flex-wrap items-center gap-2"
                >
                  {categories.map((cat) => {
                    const selected = selectedCategory === cat.id
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`min-h-[48px] px-4 rounded-full text-xs sm:text-sm font-semibold border transition-colors ${
                          selected
                            ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                            : 'bg-white text-[#0B1F36] border-[#0B1F36]/12 hover:border-[#007A7D]/45'
                        }`}
                      >
                        {cat.label}
                      </button>
                    )
                  })}
                </div>

                <div
                  data-testid="blog-articles-grid"
                  className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6"
                >
                  {filteredArticles.map((article) => {
                    const loc = article[lang] || article.es
                    return (
                      <article
                        key={article.slug}
                        className="rounded-2xl bg-white border border-[#0B1F36]/10 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_14px_34px_-26px_rgba(11,31,54,0.12)]"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#007A7D]">
                            <span>{loc.categoryLabel}</span>
                            <span className="text-[#64748B]">{`${article.readMinutes} min`}</span>
                          </div>
                          <h2 className="text-lg font-semibold text-[#0B1F36] leading-snug tracking-[-0.015em]">
                            {loc.title}
                          </h2>
                          <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                            {loc.excerpt}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => navigate(`/blog/${article.slug}`)}
                          className="min-h-[48px] px-4 rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/10 text-xs sm:text-sm font-semibold text-[#0B1F36] hover:border-[#007A7D]/45 transition-colors inline-flex items-center justify-between gap-2"
                        >
                          <span>{t.readMore}</span>
                          <ArrowRight size={15} weight="bold" className="text-[#007A7D]" />
                        </button>
                      </article>
                    )
                  })}
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-[#0B1F36]/[0.08] bg-white py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>© {new Date().getFullYear()} ELVIA · CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES.</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/" className="hover:text-[#0B1F36]">{t.backToHome}</Link>
            <Link to="/propuesta-v2" className="hover:text-[#0B1F36]">{t.backToLanding2}</Link>
            <Link to="/privacidad" className="hover:text-[#0B1F36]">{lang === 'en' ? 'Privacy' : 'Privacidad'}</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
