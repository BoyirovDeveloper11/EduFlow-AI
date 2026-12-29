import { getActiveIntlLocale } from '../i18n';
export type BillingCycle = 'monthly' | 'yearly';

export interface PlanPricing {
  regularMonthlyAmount: number;
  cycle: BillingCycle;
  discountPercent: number;
  regularAmount: number;
  discountAmount: number;
  payableAmount: number;
  monthlyEquivalent: number;
}

/**
 * Calculates subscription prices in whole UZS.
 * Monthly discount is eligible only for the first successful monthly purchase.
 * Annual discount applies to every annual purchase/renewal.
 */
export function calculatePlanPricing(
  regularMonthlyAmount: number,
  cycle: BillingCycle,
  isFirstMonthlyPurchase = false,
): PlanPricing {
  if (!Number.isSafeInteger(regularMonthlyAmount) || regularMonthlyAmount <= 0) {
    throw new Error('Tarif narxi musbat butun so‘m bo‘lishi kerak.');
  }

  const regularAmount = cycle === 'yearly' ? regularMonthlyAmount * 12 : regularMonthlyAmount;
  const discountPercent = cycle === 'yearly' ? 20 : isFirstMonthlyPurchase ? 10 : 0;
  const discountAmount = Math.round((regularAmount * discountPercent) / 100);
  const payableAmount = regularAmount - discountAmount;

  return {
    regularMonthlyAmount,
    cycle,
    discountPercent,
    regularAmount,
    discountAmount,
    payableAmount,
    monthlyEquivalent: cycle === 'yearly' ? payableAmount / 12 : payableAmount,
  };
}

export function formatUZS(amount: number): string {
  return new Intl.NumberFormat(getActiveIntlLocale(), { maximumFractionDigits: 0 }).format(amount);
}
