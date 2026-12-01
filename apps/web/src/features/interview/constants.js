// features/interview/constants.js
// Constantes y perfiles de entrevistadores del Simulador de Entrevista 2.0.

export const ENTREVISTADORES = [
  {
    value: 'HR',
    label: 'HR / Recursos Humanos',
    desc: 'Cultura, motivación y fit',
    nombre: 'Sofía Morales',
    rolCorto: 'HR Business Partner',
    voice: 'nova',
    avatarId: 'sofia',
    accent: '#0d9488',
  },
  {
    value: 'Hiring Manager',
    label: 'Hiring Manager',
    desc: 'Técnico y casos prácticos',
    nombre: 'Andrés Castellanos',
    rolCorto: 'Hiring Manager',
    voice: 'onyx',
    avatarId: 'andres',
    accent: '#4f46e5',
  },
  {
    value: 'Headhunter',
    label: 'Headhunter',
    desc: 'Logros y propuesta de valor',
    nombre: 'Elena Navarro',
    rolCorto: 'Executive Search Partner',
    voice: 'shimmer',
    avatarId: 'elena',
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
