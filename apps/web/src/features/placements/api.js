import { programRequest } from '../contracts/programApi'

export const placementsApi = {
  getMyPlacement(token) {
    return programRequest(token, 'participant/placement')
  },
  saveMyPlacement(token, payload) {
    return programRequest(token, 'participant/placement', payload, 'POST')
  },
  savePlacementFeedback(token, payload) {
    return programRequest(token, 'participant/placement/feedback', payload, 'POST')
  },
  request90DaysBenefit(token) {
    return programRequest(token, 'participant/placement/90days-interest', {}, 'POST')
  },
}
