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

export const RESOURCES = {
  es: {
    common: commonEs,
    auth: authEs,
    activation: activationEs,
    admin: adminEs,
    profile: profileEs,
  },
  en: {
    common: commonEn,
    auth: authEn,
    activation: activationEn,
    admin: adminEn,
    profile: profileEn,
  },
}

if (!i18n.isInitialized) {
  i18n
    .use(initReactI18next)
    .init({
      resources: RESOURCES,
      lng: 'es',
      fallbackLng: 'es',
      supportedLngs: ['es', 'en'],
      defaultNS: 'common',
      ns: ['common', 'auth', 'activation', 'admin', 'profile'],
      interpolation: {
        escapeValue: false,
      },
      initImmediate: false,
    })
}

export default i18n
