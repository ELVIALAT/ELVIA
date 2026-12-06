// Sistema de Iconografía Unificada de Marca — ELVIA
// Trazos arquitectónicos en grilla 24×24 con peso uniforme (1.6px), tono duotone sutil (0.14)
// y el arco puente oficial (#00B4B8) como firma gráfica transversal en Landing y Plataforma.

function ElviaSvg({
  size = 20,
  className = '',
  iconName,
  weight: _weight,
  accent = '#00B4B8',
  children,
  ...rest
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      data-elvia-icon={iconName}
      className={className}
      {...rest}
    >
      {typeof children === 'function' ? children(accent) : children}
    </svg>
  )
}

export function IconAutoconocimiento(props) {
  return (
    <ElviaSvg iconName="autoconocimiento" {...props}>
      {(accent) => (
        <>
          <circle cx="12" cy="12" r="9" fill={accent} fillOpacity="0.14" stroke="currentColor" strokeWidth="1.6" />
          <path d="M5.5 14.5C8.5 10.2 15.5 10.2 18.5 14.5" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="9" r="1.75" fill={accent} />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconDashboard(props) {
  return (
    <ElviaSvg iconName="dashboard" {...props}>
      {(accent) => (
        <>
          <rect x="3.5" y="3.5" width="7.5" height="9" rx="2" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="1.6" />
          <rect x="13" y="3.5" width="7.5" height="5.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <rect x="13" y="11" width="7.5" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <rect x="3.5" y="14.5" width="7.5" height="6" rx="2" stroke="currentColor" strokeWidth="1.6" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconCvHarvard(props) {
  return (
    <ElviaSvg iconName="cv-harvard" {...props}>
      {(accent) => (
        <>
          <path
            d="M6 3.5h8.5L18.5 7.5V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5Z"
            fill={accent}
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M14 3.5V8h4.5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8 9.5h4.5M8 13h7.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M8 17c2.4-1.6 5.1-1.6 7.5 0" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconLinkedinPro(props) {
  return (
    <ElviaSvg iconName="linkedin-pro" {...props}>
      {(accent) => (
        <>
          <rect x="3.5" y="4.5" width="17" height="15" rx="3" fill={accent} fillOpacity="0.12" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="9.2" cy="10.2" r="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M6.2 15.8a3.2 3.2 0 0 1 6 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M13.5 13.5c1.5-2.5 3.6-3.7 5-3.9" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="17.8" cy="8.7" r="1.1" fill={accent} />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconEntrevista(props) {
  return (
    <ElviaSvg iconName="entrevista" {...props}>
      {(accent) => (
        <>
          <rect x="9" y="3.5" width="6" height="10" rx="3" fill={accent} fillOpacity="0.16" stroke="currentColor" strokeWidth="1.6" />
          <path d="M6.5 11.5a5.5 5.5 0 0 0 11 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M12 17v3.5M9 20.5h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M4.2 8.5c-.9 1.9-.9 4.1 0 6M19.8 8.5c.9 1.9.9 4.1 0 6" stroke={accent} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconVacantes(props) {
  return (
    <ElviaSvg iconName="vacantes" {...props}>
      {(accent) => (
        <>
          <circle cx="11" cy="11" r="7" fill={accent} fillOpacity="0.12" stroke="currentColor" strokeWidth="1.6" />
          <path d="M7.5 12c1.8-2.2 5.2-2.2 7 0" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="11" cy="9.4" r="1.2" fill={accent} />
          <path d="m16.2 16.2 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconPipeline(props) {
  return (
    <ElviaSvg iconName="pipeline" {...props}>
      {(accent) => (
        <>
          <rect x="3.5" y="4.5" width="4.5" height="13" rx="1.4" stroke="currentColor" strokeWidth="1.6" />
          <rect x="9.75" y="4.5" width="4.5" height="10" rx="1.4" stroke="currentColor" strokeWidth="1.6" />
          <rect x="16" y="4.5" width="4.5" height="15" rx="1.4" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="1.6" />
          <path d="M5.5 19.5c3.5-2.1 9.5-2.1 13 0" stroke={accent} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconBienestar(props) {
  return (
    <ElviaSvg iconName="bienestar" {...props}>
      {(accent) => (
        <>
          <path
            d="M12 19.5s-6.8-4.2-8.2-8.2A4.5 4.5 0 0 1 12 7.1a4.5 4.5 0 0 1 8.2 4.2C18.8 15.3 12 19.5 12 19.5Z"
            fill={accent}
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M7 12.2c2.8-2.1 7.2-2.1 10 0" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconFinanzas(props) {
  return (
    <ElviaSvg iconName="finanzas" {...props}>
      {(accent) => (
        <>
          <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" fill={accent} fillOpacity="0.12" stroke="currentColor" strokeWidth="1.6" />
          <path d="M6.5 15c2.2-3.4 6.2-4.8 11-4.8" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="17.5" cy="10.2" r="1.2" fill={accent} />
          <path d="M6.5 9.5h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconEmprendimiento(props) {
  return (
    <ElviaSvg iconName="emprendimiento" {...props}>
      {(accent) => (
        <>
          <path
            d="M4.5 18.5h15"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M6.5 15.5V11l5.5-5 5.5 5v4.5"
            fill={accent}
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M8.2 14.5c2.3-2 5.3-2 7.6 0" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="9.5" r="1.15" fill={accent} />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconMentores(props) {
  return (
    <ElviaSvg iconName="mentores" {...props}>
      {(accent) => (
        <>
          <path
            d="M4.5 6.5A2.5 2.5 0 0 1 7 4h8a2.5 2.5 0 0 1 2.5 2.5v4.5A2.5 2.5 0 0 1 15 13.5H9.5L6 16.5v-3H7A2.5 2.5 0 0 1 4.5 11V6.5Z"
            fill={accent}
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M17.5 9.5H18a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-.5v2.5l-2.8-2.5H12a2 2 0 0 1-1.9-1.4"
            stroke={accent}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M8 8.2h6M8 10.7h3.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconBiblioteca(props) {
  return (
    <ElviaSvg iconName="biblioteca" {...props}>
      {(accent) => (
        <>
          <path
            d="M12 6.5c-2.2-1.4-5.2-1.6-8-.8v12c2.8-.8 5.8-.6 8 .8 2.2-1.4 5.2-1.6 8-.8v-12c-2.8-.8-5.8-.6-8 .8Z"
            fill={accent}
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M12 6.5v12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M6.8 10.2c3-1.4 7.4-1.4 10.4 0" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconCompania(props) {
  return (
    <ElviaSvg iconName="compania" {...props}>
      {(accent) => (
        <>
          <path
            d="M4.5 20V5.5A1.5 1.5 0 0 1 6 4h7.5A1.5 1.5 0 0 1 15 5.5V20"
            fill={accent}
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M15 10h3a1.5 1.5 0 0 1 1.5 1.5V20" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M8 8.5h3.5M8 12h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M3 20h18" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconUniversidad(props) {
  return (
    <ElviaSvg iconName="universidad" {...props}>
      {(accent) => (
        <>
          <path
            d="M12 4.5 3.5 8.5 12 12.5l8.5-4L12 4.5Z"
            fill={accent}
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M6.5 11.2v4.5c0 1.6 2.5 2.8 5.5 2.8s5.5-1.2 5.5-2.8v-4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M20.5 8.5v6" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconComunidad(props) {
  return (
    <ElviaSvg iconName="comunidad" {...props}>
      {(accent) => (
        <>
          <circle cx="12" cy="6.2" r="2.2" fill={accent} fillOpacity="0.16" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="6.2" cy="15.8" r="2.2" fill={accent} fillOpacity="0.16" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="17.8" cy="15.8" r="2.2" fill={accent} fillOpacity="0.16" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8.8 14.5c1.9-1.5 4.5-1.5 6.4 0M8.2 12.2c.5-2 1.8-3.4 3.8-4M15.8 12.2c-.5-2-1.8-3.4-3.8-4" stroke={accent} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconPrivacidad(props) {
  return (
    <ElviaSvg iconName="privacidad" {...props}>
      {(accent) => (
        <>
          <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" fill={accent} fillOpacity="0.14" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M8.5 15.8c2.1-1.7 4.9-1.7 7 0" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="13.5" r="1" fill="currentColor" />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconSeguridadIA(props) {
  return (
    <ElviaSvg iconName="seguridad-ia" {...props}>
      {(accent) => (
        <>
          <path
            d="M12 3.5 5 6.3v5.4c0 4.5 3 8.1 7 9.3 4-1.2 7-4.8 7-9.3V6.3L12 3.5Z"
            fill={accent}
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M8.3 13.5c2.2-2.2 5.2-2.2 7.4 0" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="9.6" r="1.2" fill={accent} />
        </>
      )}
    </ElviaSvg>
  )
}

export function IconMetricas(props) {
  return (
    <ElviaSvg iconName="metricas" {...props}>
      {(accent) => (
        <>
          <path d="M4.5 19.5h15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="5.5" y="13" width="3" height="6.5" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10.5" y="9.5" width="3" height="10" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="15.5" y="6.5" width="3" height="13" rx="1" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="1.6" />
          <path d="M5.5 9.2c3-2.5 7.5-3.9 12.2-4.2" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </ElviaSvg>
  )
}

export const ELVIA_ICON_LIST = {
  IconAutoconocimiento,
  IconDashboard,
  IconCvHarvard,
  IconLinkedinPro,
  IconEntrevista,
  IconVacantes,
  IconPipeline,
  IconBienestar,
  IconFinanzas,
  IconEmprendimiento,
  IconMentores,
  IconBiblioteca,
  IconCompania,
  IconUniversidad,
  IconComunidad,
  IconPrivacidad,
  IconSeguridadIA,
  IconMetricas,
}
