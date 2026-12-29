import type { AppLocale } from '../i18n';

export type MoneyCurrency = 'UZS' | 'USD' | 'RUB' | string;
const locales: Record<AppLocale, string> = { uz: 'uz-UZ', en: 'en-US', ru: 'ru-RU' };

export function formatMoney(value: number | string | null | undefined, currency: MoneyCurrency = 'UZS', locale?: AppLocale) {
  const amount = Number(value ?? 0);
  const stored = typeof window !== 'undefined' ? window.localStorage.getItem('eduflow-locale') : null;
  const resolvedLocale: AppLocale = locale ?? (stored === 'en' || stored === 'ru' || stored === 'uz' ? stored : 'uz');
  if (!Number.isFinite(amount)) return `0 ${currency}`;
  try {
    return new Intl.NumberFormat(locales[resolvedLocale], { style: 'currency', currency, maximumFractionDigits: currency === 'UZS' ? 0 : 2 }).format(amount);
  } catch {
    return `${amount.toLocaleString(locales[resolvedLocale])} ${currency}`;
  }
}
