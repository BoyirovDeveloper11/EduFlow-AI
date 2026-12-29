export function isPlatformAdminUserId(userId: string | null | undefined, allowlist: readonly string[]): boolean {
  const normalizedUserId = userId?.trim();
  if (!normalizedUserId) return false;
  return allowlist.some((allowedUserId) => allowedUserId.trim() === normalizedUserId);
}

export type PlatformAdminPeriod = '30d' | '90d' | '12m';

export function getPlatformAdminPeriodStart(period: PlatformAdminPeriod, now = new Date()): Date {
  const start = new Date(now);
  if (period === '30d') start.setUTCDate(start.getUTCDate() - 30);
  else if (period === '90d') start.setUTCDate(start.getUTCDate() - 90);
  else {
    start.setUTCDate(1);
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCMonth(start.getUTCMonth() - 11);
  }
  return start;
}

export function isRealSubscriptionPaymentProvider(provider: string | null | undefined): boolean {
  return provider === 'CLICK' || provider === 'PAYME';
}
