import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import commonEs from './locales/es/common.json'
import commonEn from './locales/en/common.json'
import authEs from './locales/es/auth.json'
import authEn from './locales/en/auth.json'
import activationEs from './locales/es/activation.json'
import activationEn from './locales/en/activation.json'
import adminEs from './locales/es/admin.json'
import adminEn from './locales/en/admin.json'
import profileEs from './locales/es/profile.json'
import profileEn from './locales/en/profile.json'
import navigationEs from './locales/es/navigation.json'
import navigationEn from './locales/en/navigation.json'
import dashboardEs from './locales/es/dashboard.json'
import dashboardEn from './locales/en/dashboard.json'
import careerEs from './locales/es/career.json'
import careerEn from './locales/en/career.json'
import hrPortalEs from './locales/es/hrPortal.json'
import hrPortalEn from './locales/en/hrPortal.json'
import cvEs from './locales/es/cv.json'
import cvEn from './locales/en/cv.json'
import linkedinEs from './locales/es/linkedin.json'
import linkedinEn from './locales/en/linkedin.json'
import interviewEs from './locales/es/interview.json'
import interviewEn from './locales/en/interview.json'
import jobsEs from './locales/es/jobs.json'
import jobsEn from './locales/en/jobs.json'
import modulesEs from './locales/es/modules.json'
import modulesEn from './locales/en/modules.json'
import salaryGuideEs from './locales/es/salaryGuide.json'
import salaryGuideEn from './locales/en/salaryGuide.json'

export const RESOURCES = {
  es: {
    common: commonEs,
    auth: authEs,
    activation: activationEs,
    admin: adminEs,
    profile: profileEs,
    navigation: navigationEs,
    dashboard: dashboardEs,
    career: careerEs,
    hrPortal: hrPortalEs,
    cv: cvEs,
    linkedin: linkedinEs,
    interview: interviewEs,
    jobs: jobsEs,
    modules: modulesEs,
    salaryGuide: salaryGuideEs,
  },
  en: {
    common: commonEn,
    auth: authEn,
    activation: activationEn,
    admin: adminEn,
    profile: profileEn,
    navigation: navigationEn,
    dashboard: dashboardEn,
    career: careerEn,
    hrPortal: hrPortalEn,
    cv: cvEn,
    linkedin: linkedinEn,
    interview: interviewEn,
    jobs: jobsEn,
    modules: modulesEn,
    salaryGuide: salaryGuideEn,
  },
}

export const NAMESPACES = Object.keys(RESOURCES.es)

if (!i18n.isInitialized) {
  i18n
    .use(initReactI18next)
    .init({
      resources: RESOURCES,
      lng: 'es',
      fallbackLng: 'es',
      supportedLngs: ['es', 'en'],
      defaultNS: 'common',
      ns: NAMESPACES,
      interpolation: {
        escapeValue: false,
      },
      initImmediate: false,
    })
}

export default i18n
