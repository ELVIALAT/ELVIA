// @vitest-environment jsdom
import { describe, test, expect } from 'vitest'
import { render } from '@testing-library/react'
import { ELVIA_ICON_LIST } from './ElviaIcons'

describe('ElviaIcons — Sistema Unificado de Iconografía de Marca', () => {
  test('renderiza los 18 iconos arquitectónicos en grilla 24×24 con acento #00B4B8 y tolerancia de prop weight', () => {
    const entries = Object.entries(ELVIA_ICON_LIST)
    expect(entries).toHaveLength(18)

    for (const [name, Icon] of entries) {
      const { container, unmount } = render(
        <Icon size={22} weight="duotone" className="text-[#0B1F36]" />,
      )
      const svg = container.querySelector('svg')
      expect(svg, name).toBeTruthy()
      expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')
      expect(svg.getAttribute('width')).toBe('22')
      expect(svg.getAttribute('height')).toBe('22')
      expect(svg.getAttribute('data-elvia-icon')).toBeTruthy()
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(svg.getAttribute('weight')).toBeNull()
      expect(svg.innerHTML).toContain('#00B4B8')
      unmount()
    }
  })
})
