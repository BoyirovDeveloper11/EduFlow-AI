/** API namespaces available to a Billing Manager membership. */
const BILLING_MANAGER_ALLOWED_BASE_URLS = new Set(['/api/auth', '/api/subscription', '/api/audit-logs']);

export function isBillingManagerAllowedBaseUrl(baseUrl: string): boolean {
  return BILLING_MANAGER_ALLOWED_BASE_URLS.has(baseUrl);
}

export function isBillingManagerApiAccessAllowed(role: string, baseUrl: string): boolean {
  return role !== 'BILLING_MANAGER' || isBillingManagerAllowedBaseUrl(baseUrl);
}

export function canAssignBillingManager(actorRole: string): boolean {
  return actorRole === 'OWNER';
}
