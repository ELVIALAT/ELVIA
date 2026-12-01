// Política de Privacidad y Tratamiento de Datos — ELVIA® (Bilingüe ES / EN, actualizada a B2B Multi-Tenant)
import { Link } from 'react-router-dom'
import { ArrowLeft, ShieldCheck, GlobeSimple } from '@phosphor-icons/react'
import { useLandingLocale } from '../features/landing/useLandingLocale'

const CONTENT = {
  es: {
    back: 'Volver al inicio',
    badge: 'Privacidad y Datos',
    title: 'Política de Privacidad y Tratamiento de Datos',
    updated: 'Vigente desde: 25/03/2026 · Última actualización: 01/12/2026',
    intro:
      'En ELVIA® ("la Plataforma", "nosotros") nos comprometemos a proteger la confidencialidad y los datos personales de los participantes y organizaciones que utilizan nuestra plataforma B2B multi-tenant de autoconocimiento, outplacement y transición laboral. Esta Política explica qué datos tratamos, con qué finalidad, cómo los protegemos y cómo ejercer tus derechos.',
    sections: [
      {
        num: '1',
        titulo: 'Responsable del tratamiento de datos',
        body: [
          'Empresa: Elvia SA de CV',
          'Domicilio: Chicontepec 57, Ciudad de México, México',
          'Correo de privacidad: privacidad@elvia.lat',
          'Sitio web: www.elvia.lat',
        ],
      },
      {
        num: '2',
        titulo: 'Datos personales que recopilamos',
        table: [
          ['Datos de identidad profesional', 'Nombre, apellidos, correo electrónico, país/ciudad y cargo actual o deseado.'],
          ['Trayectoria y CV', 'Historial laboral, formación académica, competencias, idiomas y documentos de currículum o LinkedIn® que decidas cargar.'],
          ['Autoconocimiento y proyecto laboral', 'Propósito, fortalezas, expectativas salariales, oferta de valor y métricas de avance que registras en tu espacio privado.'],
          ['Actividad y seguridad técnica', 'Registros de autenticación (sesión, MFA), prevención anti-bot y métricas agregadas de uso sin perfiles publicitarios.'],
          ['Facturación corporativa (B2B)', 'Datos fiscales de la empresa o universidad cliente. ELVIA® no almacena datos de tarjetas bancarias.'],
        ],
        note: 'No solicitamos ni recopilamos datos sensibles como origen étnico, afiliación política, creencias religiosas, estado de salud ni datos biométricos.',
      },
      {
        num: '3',
        titulo: 'Finalidad del tratamiento y separación con la empresa cliente',
        bullets: [
          'Brindar las herramientas de autoconocimiento, generador inteligente de CVs, LinkedIn® Pro, simulador de entrevistas, mentoría IA 24/7 y sesiones 1-a-1 con Mentores Expertos.',
          'Gestionar tu cuenta, autenticación segura, doble factor (MFA) y recuperación de contraseña.',
          'Entregar a la empresa o universidad patrocinadora únicamente indicadores agregados y 100% anonimizados de adopción del programa — nunca el contenido de tu CV, entrevistas, chats ni notas privadas.',
          'Enviar comunicaciones transaccionales estrictamente necesarias (invitaciones, alertas de seguridad y recuperación de acceso).',
        ],
      },
      {
        num: '4',
        titulo: 'Base legal del tratamiento',
        bullets: [
          'Ejecución del contrato de licencia corporativa o universitaria y términos de uso aceptados al activar tu cuenta.',
          'Consentimiento expreso e informado al cargar tu CV o activar funciones opcionales como el análisis visual efímero de cámara.',
          'Interés legítimo en garantizar la seguridad, prevención de fraude y disponibilidad de la plataforma.',
          'Cumplimiento de obligaciones legales y regulatorias aplicables en cada país.',
        ],
      },
      {
        num: '5',
        titulo: 'Procesamiento con Inteligencia Artificial y Simulador de Entrevistas',
        callout:
          'ELVIA® implementa arquitectura PII-Lock: toda tarea que involucra tu CV o información personal se enruta exclusivamente hacia infraestructura empresarial de Anthropic Claude bajo acuerdos de confidencialidad.',
        bullets: [
          'Cero entrenamiento con datos privados: tu CV, respuestas de entrevista y conversaciones jamás se utilizan para entrenar modelos públicos de IA.',
          'Sanitización anti-alucinación: filtros estructurales evitan inventar teléfonos, correos o enlaces que no existan en tu CV original.',
          'Simulador de Entrevistas 100% local: las grabaciones de video y audio para autoevaluación permanecen exclusivamente en la memoria de tu navegador y nunca se suben a nuestros servidores.',
          'Coach de entorno en cámara (opcional): si autorizas expresamente evaluar tu fondo o iluminación, se procesa un único fotograma efímero en memoria que nunca se almacena en base de datos ni Storage.',
        ],
      },
      {
        num: '6',
        titulo: 'Subprocesadores y transferencias internacionales',
        bullets: [
          'No vendemos ni alquilamos tus datos personales a terceros.',
          'Operamos con subprocesadores empresariales sujetos a acuerdos de protección de datos (DPA) y cláusulas contractuales estándar: infraestructura en la nube y base de datos aislada (Supabase / Railway / Netlify), seguridad perimetral (Cloudflare), correo transaccional (Resend), IA empresarial (Anthropic Claude) y síntesis de voz (Google Cloud Text-to-Speech).',
          'Solo revelamos información ante requerimiento judicial o administrativo fundado de autoridad competente.',
        ],
      },
      {
        num: '7',
        titulo: 'Conservación y purga automática de datos',
        bullets: [
          'Resultados de CV y documentos generados: purga automática programada a los 180 días.',
          'Reportes del Simulador de Entrevistas: retención temporal de 14 días en Mis Documentos.',
          'Eliminación verificada de cuenta (GDPR / ARCO): borrado inmediato de tu perfil y documentos, conservando únicamente un registro de auditoría irreversible con correo hasheado (SHA-256) sin PII.',
        ],
      },
      {
        num: '8',
        titulo: 'Derechos del titular (ARCO / GDPR / LGPD)',
        grid: [
          ['Acceso', 'Conocer qué datos personales tratamos sobre ti y obtener una copia.'],
          ['Rectificación', 'Corregir datos inexactos o desactualizados en cualquier momento.'],
          ['Cancelación / Supresión', 'Solicitar la eliminación definitiva de tu cuenta y documentos.'],
          ['Oposición y Portabilidad', 'Oponerte a tratamientos específicos o exportar tu información en formato estándar.'],
        ],
        contactBox:
          'Para ejercer tus derechos escribe a privacidad@elvia.lat indicando tu nombre completo, correo registrado y solicitud. Respondemos en un plazo máximo de 15 a 20 días hábiles.',
      },
      {
        num: '9',
        titulo: 'Medidas técnicas y organizativas de seguridad',
        bullets: [
          'Aislamiento estricto multi-tenant mediante PostgreSQL Row Level Security (RLS) por organización.',
          'Autenticación de doble factor (TOTP MFA) obligatoria para portales corporativos de RRHH y administración.',
          'Cifrado en tránsito (TLS/HTTPS con HSTS) y cifrado en reposo.',
          'Cero analítica invasiva: medición web agregada mediante Cloudflare Web Analytics sin cookies ni PII.',
        ],
      },
      {
        num: '10',
        titulo: 'Legislación aplicable y contacto',
        body: [
          'ELVIA® alinea su tratamiento de datos a las principales normativas internacionales y latinoamericanas: LFPDPPP (México), LGPD (Brasil), GDPR (Unión Europea), Ley 1581 (Colombia), Ley 25.326 (Argentina), Ley 19.628 (Chile), Ley 29733 (Perú) y LOPDP (Ecuador).',
          'Contacto oficial de privacidad: privacidad@elvia.lat · Chicontepec 57, Ciudad de México, México.',
        ],
      },
    ],
    footerRights: 'Todos los derechos reservados',
  },
  en: {
    back: 'Back to home',
    badge: 'Privacy & Data Protection',
    title: 'Privacy Policy & Data Processing Notice',
    updated: 'Effective: March 25, 2026 · Last updated: December 1, 2026',
    intro:
      'At ELVIA® ("the Platform", "we"), we are committed to safeguarding the confidentiality and personal data of participants and institutional clients using our multi-tenant B2B self-discovery, outplacement, and career transition platform. This Policy explains what data we process, why we process it, how we protect it, and how to exercise your rights.',
    sections: [
      {
        num: '1',
        titulo: 'Data Controller',
        body: [
          'Entity: Elvia SA de CV',
          'Registered address: Chicontepec 57, Mexico City, Mexico',
          'Privacy contact: privacidad@elvia.lat',
          'Website: www.elvia.lat',
        ],
      },
      {
        num: '2',
        titulo: 'Personal Data We Process',
        table: [
          ['Professional identity', 'Full name, email address, city/country, and current or target role.'],
          ['Career history & CV', 'Work experience, education, skills, languages, and CV or LinkedIn® content you choose to upload.'],
          ['Self-discovery & career plan', 'Purpose, strengths, compensation targets, value proposition, and progress milestones stored in your private workspace.'],
          ['Security & technical telemetry', 'Authentication logs (session, MFA), anti-bot protection, and anonymized platform health metrics without ad tracking.'],
          ['Corporate billing (B2B)', 'Company or university invoicing details. ELVIA® never stores credit or debit card data.'],
        ],
        note: 'We do not request or collect sensitive categories of personal data such as racial origin, political opinions, religious beliefs, medical records, or biometric identifiers.',
      },
      {
        num: '3',
        titulo: 'Purposes of Processing & Separation from Sponsoring Organizations',
        bullets: [
          'Deliver our Strategic Self-Discovery, Smart CV Generator, LinkedIn® Pro, Interview Simulator, 24/7 AI Mentor, and optional 1-on-1 Expert Mentor sessions.',
          'Manage user authentication, Two-Factor Authentication (TOTP MFA), and secure password recovery.',
          'Provide sponsoring enterprises or universities strictly aggregated and 100% anonymized program adoption metrics—never individual CVs, interview recordings, chat transcripts, or private career notes.',
          'Send strictly transactional emails (program invitations, security alerts, and account recovery).',
        ],
      },
      {
        num: '4',
        titulo: 'Legal Basis for Processing',
        bullets: [
          'Performance of the enterprise or university license agreement and platform terms accepted upon account activation.',
          'Explicit, informed consent when uploading CVs or enabling optional features such as ephemeral camera environment coaching.',
          'Legitimate interest in platform security, fraud prevention, and service reliability.',
          'Compliance with applicable national and international data-protection regulations.',
        ],
      },
      {
        num: '5',
        titulo: 'AI Processing & Local Interview Simulator',
        callout:
          'ELVIA® enforces a structural PII-Lock architecture: any task involving CVs or personal information is routed exclusively through enterprise Anthropic Claude endpoints under strict confidentiality agreements.',
        bullets: [
          'Zero AI training on private data: your CV, interview responses, and mentor conversations are never used to train public AI models.',
          'Anti-hallucination safeguards: deterministic filters prevent fabricated phone numbers, emails, or URLs from appearing in generated documents.',
          '100% browser-local Interview Simulator recordings: self-review video and audio clips remain solely in your browser memory and are never uploaded to ELVIA® servers.',
          'Optional camera environment check: only with explicit opt-in, a single compressed frame is evaluated ephemerally in memory and immediately discarded without database or storage persistence.',
        ],
      },
      {
        num: '6',
        titulo: 'Subprocessors & International Transfers',
        bullets: [
          'We never sell, rent, or broker personal data to third parties.',
          'We rely on vetted enterprise subprocessors bound by Data Processing Agreements (DPAs) and Standard Contractual Clauses: isolated cloud/database infrastructure (Supabase, Railway, Netlify), edge security (Cloudflare), transactional email (Resend), enterprise AI (Anthropic Claude), and speech synthesis (Google Cloud Text-to-Speech).',
          'Disclosures occur only when legally mandated by a competent judicial or regulatory authority.',
        ],
      },
      {
        num: '7',
        titulo: 'Data Retention & Automated Purge',
        bullets: [
          'Generated CV results and career documents: automatically purged after 180 days via scheduled database retention jobs.',
          'Interview Simulator reports: 14-day temporary retention in My Documents.',
          'Verified GDPR / ARCO deletion: immediate erasure of user profile and documents, retaining only a PII-free SHA-256 hashed compliance audit record.',
        ],
      },
      {
        num: '8',
        titulo: 'Your Data Subject Rights (GDPR / ARCO / LGPD)',
        grid: [
          ['Access', 'Confirm what personal data we process about you and request a copy.'],
          ['Rectification', 'Update or correct inaccurate or incomplete personal information at any time.'],
          ['Erasure', 'Request permanent deletion of your account and stored documents.'],
          ['Objection & Portability', 'Object to specific processing or receive your data in a structured, portable format.'],
        ],
        contactBox:
          'To exercise your rights, email privacidad@elvia.lat with your full name, registered email, and request details. We respond within 15 to 20 business days.',
      },
      {
        num: '9',
        titulo: 'Technical & Organizational Security Measures',
        bullets: [
          'Strict multi-tenant isolation enforced via PostgreSQL Row Level Security (RLS) per organization.',
          'Two-Factor Authentication (TOTP MFA) enforced for corporate HR and administrative portals.',
          'Encryption in transit (TLS/HTTPS with HSTS) and encryption at rest.',
          'Zero invasive tracking: privacy-first aggregate telemetry via Cloudflare Web Analytics without cookies or PII.',
        ],
      },
      {
        num: '10',
        titulo: 'Applicable Frameworks & Contact',
        body: [
          'ELVIA® aligns its privacy program with GDPR (European Union), LFPDPPP (Mexico), LGPD (Brazil), Law 1581 (Colombia), Law 25.326 (Argentina), Law 19.628 (Chile), Law 29733 (Peru), and LOPDP (Ecuador).',
          'Official privacy contact: privacidad@elvia.lat · Chicontepec 57, Mexico City, Mexico.',
        ],
      },
    ],
    footerRights: 'All rights reserved',
  },
}

export default function Privacidad() {
  const { lang, setLang } = useLandingLocale()
  const c = CONTENT[lang] || CONTENT.es

  return (
    <div className="min-h-screen bg-[#F5F8FC]">
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#0B1F36] transition-colors">
            <ArrowLeft size={16} weight="bold" />
            {c.back}
          </Link>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 p-0.5" role="group" aria-label="Language">
              <GlobeSimple size={13} className="text-[#0891B2] ml-2 mr-1 hidden sm:inline" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLang('es')}
                aria-pressed={lang === 'es'}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                  lang === 'es' ? 'bg-[#0B1F36] text-white' : 'text-slate-600 hover:text-[#0B1F36]'
                }`}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                  lang === 'en' ? 'bg-[#0B1F36] text-white' : 'text-slate-600 hover:text-[#0B1F36]'
                }`}
              >
                EN
              </button>
            </div>
            <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA®" className="h-8 w-auto object-contain" />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-teal-50 border border-teal-200 px-4 py-1.5 rounded-full mb-4">
            <ShieldCheck size={17} weight="duotone" className="text-[#0891B2]" />
            <span className="text-xs font-bold uppercase tracking-widest text-[#0891B2]">{c.badge}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0B1F36] mb-2">{c.title}</h1>
          <p className="text-xs sm:text-sm text-slate-500">{c.updated}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 mb-6 shadow-xs">
          <p className="text-sm text-slate-600 leading-relaxed">{c.intro}</p>
        </div>

        <div className="space-y-4">
          {c.sections.map((sec) => (
            <div key={sec.num} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100 bg-slate-50/70">
                <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[#0B1F36] text-[#14B8C4] text-xs font-bold shrink-0">
                  {sec.num}
                </span>
                <h2 className="font-bold text-[#0B1F36]">{sec.titulo}</h2>
              </div>

              <div className="px-6 py-5 space-y-3 text-sm text-slate-600 leading-relaxed">
                {sec.callout && (
                  <div className="bg-sky-50 border-l-4 border-[#14B8C4] px-4 py-3 rounded-r-xl text-xs sm:text-sm text-[#0B1F36] font-medium">
                    {sec.callout}
                  </div>
                )}

                {sec.body && (
                  <div className="space-y-1.5">
                    {sec.body.map((p, i) => <p key={i}>{p}</p>)}
                  </div>
                )}

                {sec.table && (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs sm:text-sm">
                      <tbody>
                        {sec.table.map(([tipo, desc]) => (
                          <tr key={tipo} className="even:bg-slate-50/70">
                            <td className="border border-slate-200 px-3 py-2.5 font-semibold text-[#0B1F36] w-1/3 align-top">{tipo}</td>
                            <td className="border border-slate-200 px-3 py-2.5 text-slate-600">{desc}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {sec.bullets && (
                  <ul className="list-disc pl-5 space-y-1.5">
                    {sec.bullets.map((b, i) => <li key={i}>{b}</li>)}
                  </ul>
                )}

                {sec.grid && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {sec.grid.map(([k, v]) => (
                      <div key={k} className="bg-[#F5F8FC] border border-slate-200 rounded-xl p-3.5">
                        <p className="font-bold text-[#0891B2] text-xs mb-1">{k}</p>
                        <p className="text-xs text-slate-600">{v}</p>
                      </div>
                    ))}
                  </div>
                )}

                {sec.contactBox && (
                  <div className="bg-teal-50/80 border border-teal-200 rounded-xl px-4 py-3 text-xs text-[#0B1F36]">
                    {sec.contactBox}
                  </div>
                )}

                {sec.note && <p className="italic text-xs text-slate-500">{sec.note}</p>}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 text-center text-xs text-slate-400 border-t border-slate-200 pt-6">
          <p>© {new Date().getFullYear()} ELVIA® · {c.footerRights} · privacidad@elvia.lat</p>
        </div>
      </div>
    </div>
  )
}
