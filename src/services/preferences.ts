import { apiRequest } from './api';
import type { AppLocale } from '../i18n';

export type AppCurrency = 'UZS' | 'USD' | 'RUB';
export interface OrganizationPreferences { locale: AppLocale; currency: AppCurrency; }

export async function fetchPreferences() {
  const response = await apiRequest<{ data: OrganizationPreferences }>('/api/preferences');
  return response.data;
}

export async function savePreferences(input: Partial<OrganizationPreferences>) {
  const response = await apiRequest<{ data: OrganizationPreferences }>('/api/preferences', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return response.data;
}

export function getCurrentCurrency(): AppCurrency {
  const value = typeof window !== 'undefined' ? window.localStorage.getItem('eduflow-currency') : null;
  return value === 'USD' || value === 'RUB' || value === 'UZS' ? value : 'UZS';
}
