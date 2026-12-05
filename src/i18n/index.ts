// i18next con es-CO por defecto. Los textos de UI viven en los JSON, nunca sueltos en componentes.
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import app from './es-CO/app.json'
import exp from './es-CO/export.json'

void i18n.use(initReactI18next).init({
  lng: 'es-CO',
  fallbackLng: 'es-CO',
  resources: { 'es-CO': { app, export: exp } },
  defaultNS: 'app',
  interpolation: { escapeValue: false },
})

export default i18n
