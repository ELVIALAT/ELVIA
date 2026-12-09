// Entrevista — práctica de entrevistas con IA (funcionalidad premium)
// Fase 3: descompuesto en features/interview/. Este orquestador es solo el GATE
// (bloqueo por features + page_view); el estado/efectos/handlers viven en
// useEntrevista() y se proveen por EntrevistaContext dentro de EntrevistaApp.
// El gate corre sus hooks (useAuth/track/page_view) SIEMPRE antes del early-return,
// preservando el comportamiento original (page_view se trackea aunque esté bloqueado;
// los efectos pesados sólo corren cuando EntrevistaApp se monta = desbloqueado).
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useTrackEvent } from '../hooks/useTrackEvent'
import { MicrophoneStage } from '@phosphor-icons/react'
import FeatureLocked from '../components/common/FeatureLocked'
import EntrevistaApp from '../features/interview/EntrevistaApp'

export default function Entrevista() {
  const { t } = useTranslation('interview')
  const { loading: authLoading } = useAuth()
  const { featuresDesbloqueadas } = useProfile()
  const track = useTrackEvent()
  const [allowCompetencyPractice] = useState(() => {
    try {
      const sp = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
      if (sp.get('competency') || sp.get('assessment')) return true
      const raw = sessionStorage.getItem('entrevista_prefill')
      if (!raw) return false
      const parsed = JSON.parse(raw)
      return Boolean(parsed?.competencyId || parsed?.assessmentId)
    } catch {
      return false
    }
  })
  useEffect(() => { track('page_view', 'entrevista') }, [])

  // Bloqueo hasta completar el Gerente de Búsqueda al 100%, salvo práctica focalizada desde Competencias 2.0
  if (authLoading) return null

  if (!featuresDesbloqueadas && !allowCompetencyPractice) {
    return (
      <FeatureLocked
        titulo={t('locked.title')}
        descripcion={t('locked.description')}
        icono={<MicrophoneStage size={40} className="text-on-surface-variant/60" />}
      />
    )
  }

  return <EntrevistaApp />
}
