// features/linkedin/constants.js
// Constantes (datos puros) de LinkedIn® Pro y registro del namespace i18n.
import '../../i18n'

export const API = import.meta.env.VITE_API_URL || 'http://localhost:3001'

// Secciones del perfil a analizar (textos resueltos vía i18n namespace 'linkedin')
export const SECCIONES = [
  { id: 'titular',     maxLength: 220,  rows: 2  },
  { id: 'extracto',    maxLength: 2600, rows: 5  },
  { id: 'experiencia', maxLength: 5000, rows: 10 },
  { id: 'habilidades', maxLength: 1000, rows: 3  },
  { id: 'idiomas',     maxLength: 300,  rows: 2  },
  { id: 'educacion',   maxLength: 1000, rows: 3  },
]
