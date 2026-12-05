import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import am from './am';
import en from './en';
import om from './om';
import ti from './ti';

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'am', label: 'አማርኛ' },
  { code: 'om', label: 'Afaan Oromoo' },
  { code: 'ti', label: 'ትግርኛ' },
] as const;

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, am: { translation: am }, om: { translation: om }, ti: { translation: ti } },
  lng: 'en',
  fallbackLng: 'en',
  returnObjects: true,
  interpolation: { escapeValue: false },
});

export default i18n;
