import { programRequest } from '../contracts/programApi'

export const exitPulseApi = {
  getStatus(token) {
    return programRequest(token, 'participant/exit-pulse/status')
  },
  submitPulse(token, payload) {
    return programRequest(token, 'participant/exit-pulse', payload, 'POST')
  },
  getHrIndicador(token) {
    return programRequest(token, 'hr/indicador-elvia')
  },
  analyzeHrIndicador(token, locale) {
    return programRequest(token, 'hr/indicador-elvia/analyze', { locale }, 'POST')
  },
}
