import { getLocales } from 'expo-localization';
import { createInstance, type i18n as I18nInstance } from 'i18next';
import ICU from 'i18next-icu';
import { initReactI18next } from 'react-i18next';

import adminEn from './messages/en/admin.json';
import authEn from './messages/en/auth.json';
import budgetEn from './messages/en/budget.json';
import commonEn from './messages/en/common.json';
import contractsEn from './messages/en/contracts.json';
import dashboardEn from './messages/en/dashboard.json';
import declarationsEn from './messages/en/declarations.json';
import employeesEn from './messages/en/employees.json';
import errorsEn from './messages/en/errors.json';
import expensesEn from './messages/en/expenses.json';
import kpiEn from './messages/en/kpi.json';
import leavesEn from './messages/en/leaves.json';
import loansEn from './messages/en/loans.json';
import managerEn from './messages/en/manager.json';
import medicalEn from './messages/en/medical.json';
import missionsEn from './messages/en/missions.json';
import mobileEn from './messages/en/mobile.json';
import payrollEn from './messages/en/payroll.json';
import payslipsEn from './messages/en/payslips.json';
import profileEn from './messages/en/profile.json';
import recruitmentEn from './messages/en/recruitment.json';
import reviewsEn from './messages/en/reviews.json';
import shellEn from './messages/en/shell.json';
import skillsEn from './messages/en/skills.json';
import timesheetsEn from './messages/en/timesheets.json';
import trainingsEn from './messages/en/trainings.json';
import validationEn from './messages/en/validation.json';

import adminFr from './messages/fr/admin.json';
import authFr from './messages/fr/auth.json';
import budgetFr from './messages/fr/budget.json';
import commonFr from './messages/fr/common.json';
import contractsFr from './messages/fr/contracts.json';
import dashboardFr from './messages/fr/dashboard.json';
import declarationsFr from './messages/fr/declarations.json';
import employeesFr from './messages/fr/employees.json';
import errorsFr from './messages/fr/errors.json';
import expensesFr from './messages/fr/expenses.json';
import kpiFr from './messages/fr/kpi.json';
import leavesFr from './messages/fr/leaves.json';
import loansFr from './messages/fr/loans.json';
import managerFr from './messages/fr/manager.json';
import medicalFr from './messages/fr/medical.json';
import missionsFr from './messages/fr/missions.json';
import mobileFr from './messages/fr/mobile.json';
import payrollFr from './messages/fr/payroll.json';
import payslipsFr from './messages/fr/payslips.json';
import profileFr from './messages/fr/profile.json';
import recruitmentFr from './messages/fr/recruitment.json';
import reviewsFr from './messages/fr/reviews.json';
import shellFr from './messages/fr/shell.json';
import skillsFr from './messages/fr/skills.json';
import timesheetsFr from './messages/fr/timesheets.json';
import trainingsFr from './messages/fr/trainings.json';
import validationFr from './messages/fr/validation.json';

export const SUPPORTED_LANGUAGES = ['fr', 'en'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: SupportedLanguage = 'fr';

export const i18nResources = {
  fr: {
    admin: adminFr,
    auth: authFr,
    budget: budgetFr,
    common: commonFr,
    contracts: contractsFr,
    dashboard: dashboardFr,
    declarations: declarationsFr,
    employees: employeesFr,
    errors: errorsFr,
    expenses: expensesFr,
    kpi: kpiFr,
    leaves: leavesFr,
    loans: loansFr,
    manager: managerFr,
    medical: medicalFr,
    missions: missionsFr,
    mobile: mobileFr,
    payroll: payrollFr,
    payslips: payslipsFr,
    profile: profileFr,
    recruitment: recruitmentFr,
    reviews: reviewsFr,
    shell: shellFr,
    skills: skillsFr,
    timesheets: timesheetsFr,
    trainings: trainingsFr,
    validation: validationFr,
  },
  en: {
    admin: adminEn,
    auth: authEn,
    budget: budgetEn,
    common: commonEn,
    contracts: contractsEn,
    dashboard: dashboardEn,
    declarations: declarationsEn,
    employees: employeesEn,
    errors: errorsEn,
    expenses: expensesEn,
    kpi: kpiEn,
    leaves: leavesEn,
    loans: loansEn,
    manager: managerEn,
    medical: medicalEn,
    missions: missionsEn,
    mobile: mobileEn,
    payroll: payrollEn,
    payslips: payslipsEn,
    profile: profileEn,
    recruitment: recruitmentEn,
    reviews: reviewsEn,
    shell: shellEn,
    skills: skillsEn,
    timesheets: timesheetsEn,
    trainings: trainingsEn,
    validation: validationEn,
  },
} as const;

/**
 * Resolve preferred app language from device settings (`expo-localization`),
 * falling back to `fr` whenever the device language is unsupported or unavailable.
 */
export function detectDeviceLanguage(): SupportedLanguage {
  try {
    const locales = getLocales();
    const first = locales[0]?.languageCode?.toLowerCase();
    if (first === 'en') return 'en';
    if (first === 'fr') return 'fr';
  } catch {
    return DEFAULT_LANGUAGE;
  }
  return DEFAULT_LANGUAGE;
}

export function createI18nInstance(initialLanguage = detectDeviceLanguage()): I18nInstance {
  const instance = createInstance();
  void instance
    .use(ICU)
    .use(initReactI18next)
    .init({
      resources: i18nResources,
      lng: initialLanguage,
      fallbackLng: DEFAULT_LANGUAGE,
      defaultNS: 'common',
      ns: Object.keys(i18nResources.fr),
      interpolation: {
        escapeValue: false,
      },
      initAsync: false,
    });
  return instance;
}

export const i18n = createI18nInstance();

export function initI18n(language?: SupportedLanguage): I18nInstance {
  if (language && i18n.language !== language) {
    void i18n.changeLanguage(language);
  }
  return i18n;
}
