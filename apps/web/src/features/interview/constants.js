// features/interview/constants.js
// Constantes y perfiles de entrevistadora oficial ELVIA® del Simulador de Entrevista 2.1.

export const ELVIA_AVATAR_URL = '/AVATARS/elvia-entrevistadora.jpg'

export const SIMULACION_DISCLAIMER =
  'Esta es una simulación asistida por IA con fines de práctica y preparación. En una entrevista real el estilo, los criterios y el resultado pueden variar según el entrevistador y la empresa; toma estas observaciones como sugerencias orientativas.'

export const ENTREVISTADORES = [
  {
    value: 'HR',
    label: 'HR / Recursos Humanos',
    desc: 'Cultura, motivación y fit',
    nombre: 'ELVIA®',
    rolCorto: 'HR Business Partner',
    voice: 'nova',
    avatarId: 'elvia-hr',
    avatarUrl: ELVIA_AVATAR_URL,
    accent: '#0d9488',
  },
  {
    value: 'Hiring Manager',
    label: 'Hiring Manager',
    desc: 'Técnico y casos prácticos',
    nombre: 'ELVIA®',
    rolCorto: 'Hiring Manager',
    voice: 'nova',
    avatarId: 'elvia-hm',
    avatarUrl: ELVIA_AVATAR_URL,
    accent: '#019DF4',
  },
  {
    value: 'Headhunter',
    label: 'Headhunter',
    desc: 'Logros y propuesta de valor',
    nombre: 'ELVIA®',
    rolCorto: 'Executive Search Partner',
    voice: 'shimmer',
    avatarId: 'elvia-hh',
    avatarUrl: ELVIA_AVATAR_URL,
    accent: '#7c3aed',
  },
]

export const getEntrevistadorMeta = (value) =>
  ENTREVISTADORES.find((e) => e.value === value) || ENTREVISTADORES[0]

export const NUM_PREGUNTAS = [5, 7, 10]

export const TIPO_FEEDBACK = [
  { value: 'final',    label: 'Al final',          desc: 'Recibe todo el feedback al terminar' },
  { value: 'pregunta', label: 'Por pregunta',       desc: 'Feedback inmediato tras cada respuesta' },
]
