// features/linkedin/helpers.js
// Helpers de LinkedIn® Pro: colores por puntaje y copia al portapapeles.
import toast from 'react-hot-toast'
import i18n from '../../i18n'
import './constants'

// Colores y labels por puntaje
export function colorPuntaje(score, t) {
  const tr = t || ((key) => i18n.t(`linkedin:${key}`))
  if (score >= 80) return { text: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', bar: 'bg-emerald-500', label: tr('scores.excellent'), labelBg: 'bg-emerald-100', labelText: 'text-emerald-700' }
  if (score >= 60) return { text: 'text-blue-600',    bg: 'bg-blue-50',    border: 'border-blue-200',    bar: 'bg-blue-500',    label: tr('scores.good'),      labelBg: 'bg-blue-100',    labelText: 'text-blue-700'    }
  if (score >= 40) return { text: 'text-amber-600',   bg: 'bg-amber-50',   border: 'border-amber-200',   bar: 'bg-amber-500',   label: tr('scores.fair'),      labelBg: 'bg-amber-100',   labelText: 'text-amber-700'   }
  return               { text: 'text-red-600',     bg: 'bg-red-50',     border: 'border-red-200',     bar: 'bg-red-500',     label: tr('scores.urgent'),    labelBg: 'bg-red-100',     labelText: 'text-red-700'     }
}

// Copia al portapapeles + toast (helper compartido por las cards de sección).
export const copiarPortapapeles = async (texto, etiqueta, t) => {
  if (!texto) return
  const tr = t || ((key, opts) => i18n.t(`linkedin:${key}`, opts))
  try {
    await navigator.clipboard.writeText(texto)
    toast.success(tr('copy.success', { label: etiqueta }))
  } catch {
    toast.error(tr('copy.error'))
  }
}
