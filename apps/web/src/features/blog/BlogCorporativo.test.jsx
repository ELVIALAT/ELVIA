// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import BlogCorporativo from '../../pages/BlogCorporativo'
import { BLOG_ARTICLES, BLOG_CATEGORIES, BLOG_COPY } from './articles'
import { shouldShowCandidateChat } from '../../routes/decisions'

function collectKeyShape(obj, prefix = '') {
  if (Array.isArray(obj)) {
    return [`${prefix}:array(${obj.length})`, ...obj.flatMap((item, i) => collectKeyShape(item, `${prefix}[${i}]`))]
  }
  if (obj && typeof obj === 'object') {
    return Object.keys(obj)
      .sort()
      .flatMap((k) => collectKeyShape(obj[k], prefix ? `${prefix}.${k}` : k))
  }
  return [`${prefix}:${typeof obj}`]
}

describe('BlogCorporativo (/blog y /blog/:slug)', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  test('diccionario y artículos mantienen paridad ES/EN sin em-dashes, ELVIA®, Optima ni tenant', () => {
    expect(collectKeyShape(BLOG_COPY.es)).toEqual(collectKeyShape(BLOG_COPY.en))
    expect(collectKeyShape(BLOG_CATEGORIES.es)).toEqual(collectKeyShape(BLOG_CATEGORIES.en))
    for (const art of BLOG_ARTICLES) {
      expect(collectKeyShape(art.es)).toEqual(collectKeyShape(art.en))
    }

    const raw = JSON.stringify({ BLOG_COPY, BLOG_CATEGORIES, BLOG_ARTICLES })
    expect(raw).not.toContain('—')
    expect(raw).not.toContain('ELVIA®')
    expect(raw).not.toMatch(/\bOptima\b/i)
    expect(raw).not.toMatch(/tenant/i)
  })

  test('renderiza portada /blog, filtra categorías, abre artículo individual, cambia a EN y oculta chatbot de candidato', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    expect(shouldShowCandidateChat('/blog')).toBe(false)
    expect(shouldShowCandidateChat('/blog/reestructura-laboral-y-marca-empleadora')).toBe(false)

    const { container } = render(
      <MemoryRouter initialEntries={['/blog']}>
        <Routes>
          <Route path="/blog" element={<BlogCorporativo />} />
          <Route path="/blog/:slug" element={<BlogCorporativo />} />
        </Routes>
      </MemoryRouter>
    )

    const grid = screen.getByTestId('blog-articles-grid')
    expect(within(grid).getAllByRole('article')).toHaveLength(BLOG_ARTICLES.length)

    // Filtrar categoría "Clima de salida y ESG"
    fireEvent.click(screen.getByRole('tab', { name: /Clima de salida y ESG/i }))
    expect(within(screen.getByTestId('blog-articles-grid')).getAllByRole('article')).toHaveLength(1)
    expect(screen.getByText(/clima de salida anónimo protege al equipo/i)).toBeTruthy()

    // Abrir detalle del artículo
    fireEvent.click(screen.getByRole('button', { name: /Leer artículo/i }))
    const detail = screen.getByTestId('blog-article-detail')
    expect(within(detail).getByText(/Tres puntos clave/i)).toBeTruthy()
    expect(within(detail).getByText(/Indicador ELVIA/i)).toBeTruthy()

    // Cambiar a EN
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(within(screen.getByTestId('blog-article-detail')).getByText(/Three key takeaways/i)).toBeTruthy()

    // Volver al índice /blog en inglés
    fireEvent.click(screen.getByRole('button', { name: /Back to blog/i }))
    expect(screen.getByText(/Practical perspectives to protect people/i)).toBeTruthy()

    // Invariantes Mobile-First y Craft Editorial
    expect(container.innerHTML).not.toContain('transition-all')
    expect(container.innerHTML).not.toMatch(/Sparkle/i)
    for (const ctrl of Array.from(container.querySelectorAll('button, [role="tab"]'))) {
      expect(ctrl.className).toContain('min-h-[48px]')
    }
  })
})
