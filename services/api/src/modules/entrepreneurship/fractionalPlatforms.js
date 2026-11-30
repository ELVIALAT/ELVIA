// Directorio curado y legal de plataformas Fractional (sin scraping contra ToS).
// Genera enlaces profundos https:// pre-construidos según el rol objetivo del candidato.

const FRACTIONAL_PLATFORMS = [
  {
    id: 'fractional-jobs',
    name: 'FractionalJobs.io',
    url: 'https://www.fractionaljobs.io/',
    searchTemplate: 'https://www.fractionaljobs.io/?q={role}',
    region: 'Global / USA Remoto',
    languages: ['en'],
    specialties: ['Finanzas', 'Operaciones', 'Tecnología', 'Marketing', 'Comercial', 'RRHH', 'General'],
    description: 'Marketplace líder enfocado exclusivamente en roles Fractional C-Level, VP y Dirección.',
    tip: 'Incluye tus horas disponibles por semana y 3 logros cuantificados de transformación.',
  },
  {
    id: 'gofractional',
    name: 'GoFractional',
    url: 'https://www.gofractional.com/',
    searchTemplate: 'https://www.gofractional.com/',
    region: 'Global / USA Remoto',
    languages: ['en'],
    specialties: ['Tecnología', 'Operaciones', 'Producto', 'Marketing', 'Finanzas'],
    description: 'Red curada de líderes ejecutivos fractional para startups y empresas en crecimiento.',
    tip: 'Postula con un caso concreto de cómo escalaste un área en 6-12 meses.',
  },
  {
    id: 'catalant',
    name: 'Catalant',
    url: 'https://gocatalant.com/',
    searchTemplate: 'https://gocatalant.com/',
    region: 'Global / Corporativo',
    languages: ['en', 'es'],
    specialties: ['Estrategia', 'Finanzas', 'Operaciones', 'RRHH', 'Comercial', 'General'],
    description: 'Plataforma enterprise para consultores independientes y proyectos ejecutivos en Fortune 500.',
    tip: 'Resalta experiencia corporativa previa, transformación organizacional y gobierno de proyectos.',
  },
  {
    id: 'bolster',
    name: 'Bolster',
    url: 'https://bolster.com/',
    searchTemplate: 'https://bolster.com/',
    region: 'USA / Remoto Global',
    languages: ['en'],
    specialties: ['Finanzas', 'Operaciones', 'RRHH', 'Tecnología', 'Comercial', 'General'],
    description: 'Marketplace especializado en ejecutivos on-demand, asesores y miembros de consejo directivo.',
    tip: 'Ideal para perfiles con trayectoria en dirección general, CFO, CHRO, COO o CTO.',
  },
  {
    id: 'toptal',
    name: 'Toptal',
    url: 'https://www.toptal.com/',
    searchTemplate: 'https://www.toptal.com/',
    region: 'Global Remoto (LATAM friendly)',
    languages: ['en', 'es'],
    specialties: ['Finanzas', 'Tecnología', 'Producto', 'Operaciones', 'Marketing'],
    description: 'Red global selectiva para expertos en finanzas corporativas, producto, ingeniería y management.',
    tip: 'Prepara tu portafolio de proyectos y un caso técnico/financiero en inglés fluido.',
  },
  {
    id: 'torre',
    name: 'Torre.ai',
    url: 'https://torre.ai/',
    searchTemplate: 'https://torre.ai/search/jobs?q={role}',
    region: 'LATAM + USA Hispano',
    languages: ['es', 'en', 'pt'],
    specialties: ['Tecnología', 'Marketing', 'Comercial', 'Operaciones', 'Finanzas', 'RRHH', 'General'],
    description: 'Red profesional muy activa en talento remoto bilingüe de Latinoamérica y USA Hispano.',
    tip: 'Activa disponibilidad freelance/fractional y completa tu perfil bilingüe.',
  },
  {
    id: 'malt',
    name: 'Malt',
    url: 'https://www.malt.es/',
    searchTemplate: 'https://www.malt.es/',
    region: 'España / Europa + Remoto',
    languages: ['es', 'en', 'fr'],
    specialties: ['Tecnología', 'Marketing', 'Estrategia', 'Operaciones', 'Finanzas', 'RRHH'],
    description: 'Principal marketplace europeo de consultores y directivos freelance/fractional en español e inglés.',
    tip: 'Define tu tarifa diaria orientativa y 3 paquetes claros de intervención.',
  },
  {
    id: 'linkedin-fractional',
    name: 'LinkedIn® Jobs (Búsqueda Fractional)',
    url: 'https://www.linkedin.com/jobs/',
    searchTemplate: 'https://www.linkedin.com/jobs/search/?keywords=%22Fractional%22%20{role}&f_WT=2',
    region: 'LATAM / Global Remoto',
    languages: ['es', 'en', 'pt'],
    specialties: ['Finanzas', 'Operaciones', 'Tecnología', 'Marketing', 'Comercial', 'RRHH', 'Estrategia', 'General'],
    description: 'Búsqueda booleana pre-construida en LinkedIn® para oportunidades Fractional y remotas.',
    tip: 'Combina la búsqueda con tu titular Fractional optimizado en LinkedIn® Pro.',
  },
];

function getCuratedFractionalPlatforms({ specialty = '', region = '', role = '' } = {}) {
  const cleanRole = encodeURIComponent(String(role || 'Executive').trim().slice(0, 80));
  const specLower = String(specialty || '').trim().toLowerCase();
  const regLower = String(region || '').trim().toLowerCase();

  return FRACTIONAL_PLATFORMS
    .filter((p) => {
      if (specLower && specLower !== 'todas') {
        const matchSpec = p.specialties.some((s) => s.toLowerCase().includes(specLower));
        if (!matchSpec) return false;
      }
      if (regLower && regLower !== 'todas') {
        if (!p.region.toLowerCase().includes(regLower)) return false;
      }
      return true;
    })
    .map((p) => ({
      id: p.id,
      name: p.name,
      url: p.url,
      searchUrl: p.searchTemplate.replace('{role}', cleanRole),
      region: p.region,
      languages: p.languages,
      specialties: p.specialties,
      description: p.description,
      tip: p.tip,
    }));
}

module.exports = { FRACTIONAL_PLATFORMS, getCuratedFractionalPlatforms };
