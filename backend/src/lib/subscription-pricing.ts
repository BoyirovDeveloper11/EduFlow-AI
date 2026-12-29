export type SubscriptionPlanKey = 'FREE' | 'HOBBY' | 'STARTER' | 'PROFESSIONAL' | 'BUSINESS';
export type PaidSubscriptionPlanKey = Exclude<SubscriptionPlanKey, 'FREE'>;
export type SubscriptionCycle = 'MONTHLY' | 'YEARLY';

export interface SubscriptionMonthlyQuotas {
  students: number;
  groups: number;
}

export const PAID_SUBSCRIPTION_PLAN_KEYS: PaidSubscriptionPlanKey[] = [
  'HOBBY', 'STARTER', 'PROFESSIONAL', 'BUSINESS',
];

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanKey, {
  name: string;
  monthlyAmount: number;
  features: string[];
  monthlyQuotas: SubscriptionMonthlyQuotas;
}> = {
  FREE: {
    name: 'Free',
    monthlyAmount: 0,
    monthlyQuotas: { students: 0, groups: 0 },
    features: ['Bepul boshlang‘ich foydalanish', 'Asosiy CRM va davomat', 'Kichik jamoa uchun cheklangan resurslar'],
  },
  HOBBY: {
    name: 'Hobby',
    monthlyAmount: 79_200,
    monthlyQuotas: { students: 100, groups: 10 },
    features: ['Kichik o‘quv markazi uchun asosiy CRM', 'Davomat va o‘quvchilar bazasi', 'Asosiy moliyaviy hisob va hisobotlar', '1 filial va 2 xodimgacha'],
  },
  STARTER: {
    name: 'Starter',
    monthlyAmount: 239_200,
    monthlyQuotas: { students: 500, groups: 50 },
    features: ['Hobby imkoniyatlari', 'Kengaytirilgan o‘quvchilar va guruhlar boshqaruvi', 'Davomat, to‘lovlar va xarajatlar', 'Asosiy hisobotlar'],
  },
  PROFESSIONAL: {
    name: 'Professional',
    monthlyAmount: 399_200,
    monthlyQuotas: { students: 2_000, groups: 250 },
    features: ['Starter imkoniyatlari', 'AI Enrollment Agent — Telegram', 'Kengaytirilgan analitika', 'Filiallar va jamoa rollari'],
  },
  BUSINESS: {
    name: 'Business',
    monthlyAmount: 1_192_000,
    monthlyQuotas: { students: 50_000, groups: 10_000 },
    features: ['Professional imkoniyatlari', 'Yirik markazlar va ko‘p filialli tarmoqlar', 'Filiallar bo‘yicha moliyaviy taqqoslash', 'Kengaytirilgan limitlar va AI Agent'],
  },
};

export interface CalculatedSubscriptionPrice {
  plan: PaidSubscriptionPlanKey;
  cycle: SubscriptionCycle;
  regularMonthlyAmount: number;
  regularAmount: number;
  discountPercent: number;
  discountAmount: number;
  payableAmount: number;
  monthlyEquivalent: number;
}

export function calculateSubscriptionPrice(
  plan: PaidSubscriptionPlanKey,
  cycle: SubscriptionCycle,
  hasPreviousSuccessfulMonthlyPurchase: boolean,
): CalculatedSubscriptionPrice {
  const regularMonthlyAmount = SUBSCRIPTION_PLANS[plan].monthlyAmount;
  const regularAmount = cycle === 'YEARLY' ? regularMonthlyAmount * 12 : regularMonthlyAmount;
  const discountPercent = cycle === 'YEARLY' ? 20 : hasPreviousSuccessfulMonthlyPurchase ? 0 : 10;
  const discountAmount = Math.round((regularAmount * discountPercent) / 100);
  const payableAmount = regularAmount - discountAmount;

  return {
    plan,
    cycle,
    regularMonthlyAmount,
    regularAmount,
    discountPercent,
    discountAmount,
    payableAmount,
    monthlyEquivalent: cycle === 'YEARLY' ? payableAmount / 12 : payableAmount,
  };
}

export function formatUZS(amount: number): string {
  return new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 }).format(amount);
}
