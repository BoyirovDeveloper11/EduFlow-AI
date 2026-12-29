import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Building2, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight,
  Clock3, LoaderCircle, RefreshCw, Search, ShieldCheck,
} from 'lucide-react';
import { useLocale } from '../i18n';
import { AppSelect } from '../components/AppSelect';
import {
  fetchPlatformAdminOverview, fetchPlatformOrders, fetchPlatformOrganizations,
  type PlatformAdminOverview, type PlatformAdminPeriod, type PlatformOrderItem,
  type PlatformOrganizationItem, type PlatformOrderStatus, type PlatformPlan, type PlatformProvider,
  type PaginatedResult,
} from '../services/platform-admin';

const money = (amount: number, currency = 'UZS') => new Intl.NumberFormat('uz-UZ', {
  style: 'currency', currency, maximumFractionDigits: 0,
}).format(amount);

const dateTime = (value: string | null | undefined) => value
  ? new Intl.DateTimeFormat('uz-UZ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  : '—';

const monthLabel = (value: string) => {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('uz-UZ', { month: 'short' }).format(new Date(Date.UTC(year, month - 1, 1)));
};

const planLabel = (plan: PlatformPlan) => ({ FREE: 'Free', HOBBY: 'Hobby', STARTER: 'Starter', PROFESSIONAL: 'Professional', BUSINESS: 'Business' })[plan];
const statusLabel = (status: PlatformOrganizationItem['effectiveStatus'], t: (value: string) => string) => t(({
  ACTIVE: 'Faol', GRACE_PERIOD: 'Imtiyozli muddat', EXPIRED: 'Muddati tugagan', CANCELLED: 'Bekor qilingan', FREE: 'Free / obunasiz', DEMO: 'Demo (test)',
})[status]);
const orderStatusLabel = (status: PlatformOrderStatus, t: (value: string) => string) => t(({
  PENDING: 'Kutilmoqda', PAID: 'To‘langan', FAILED: 'Muvaffaqiyatsiz', CANCELLED: 'Bekor qilingan', EXPIRED: 'Muddati tugagan',
})[status]);
const providerLabel = (provider: PlatformProvider) => ({ DEMO: 'Test (demo)', CLICK: 'Click', PAYME: 'Payme' })[provider];

function StatusPill({ status, translate }: { status: PlatformOrderStatus | PlatformOrganizationItem['effectiveStatus']; translate: (value: string) => string }) {
  const isPaidOrActive = status === 'PAID' || status === 'ACTIVE';
  const isPending = status === 'PENDING' || status === 'GRACE_PERIOD';
  const label = status === 'PAID' || status === 'PENDING' || status === 'FAILED' || status === 'CANCELLED' || status === 'EXPIRED'
    ? orderStatusLabel(status as PlatformOrderStatus, translate)
    : statusLabel(status as PlatformOrganizationItem['effectiveStatus'], translate);
  return <span className={`inline-flex whitespace-nowrap items-center rounded-full px-2.5 py-1 text-[10px] font-bold ${isPaidOrActive ? 'bg-emerald-50 text-emerald-700' : status === 'DEMO' ? 'bg-violet-50 text-violet-700' : isPending ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{label}</span>;
}

function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
      <span className="text-xs font-semibold text-slate-500">{page} / {pages}</span>
      <button type="button" disabled={page >= pages} onClick={() => onChange(page + 1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
    </div>
  );
}

function CurrencyTotals({ values }: { values: Array<{ currency: string; amount: number; count: number }> }) {
  if (!values.length) return <span>{money(0)}</span>;
  return <div className="space-y-0.5">{values.map((item) => <div key={item.currency}>{money(item.amount, item.currency)}</div>)}</div>;
}

export const PlatformAdminPage: React.FC = () => {
  const { t } = useLocale();
  const [period, setPeriod] = useState<PlatformAdminPeriod>('30d');
  const [overview, setOverview] = useState<PlatformAdminOverview | null>(null);
  const [organizations, setOrganizations] = useState<PaginatedResult<PlatformOrganizationItem> | null>(null);
  const [orders, setOrders] = useState<PaginatedResult<PlatformOrderItem> | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingOrganizations, setLoadingOrganizations] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [error, setError] = useState('');
  const [orgSearch, setOrgSearch] = useState('');
  const [orgPlan, setOrgPlan] = useState<PlatformPlan | ''>('');
  const [orgStatus, setOrgStatus] = useState<'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'FREE' | ''>('');
  const [orgPage, setOrgPage] = useState(1);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState<PlatformOrderStatus | ''>('');
  const [orderProvider, setOrderProvider] = useState<PlatformProvider | ''>('');
  const [orderPage, setOrderPage] = useState(1);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const result = await fetchPlatformAdminOverview(period);
      setOverview(result);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'SaaS statistikani yuklab bo‘lmadi.');
    } finally {
      setLoadingOverview(false);
    }
  }, [period]);

  const loadOrganizations = useCallback(async () => {
    setLoadingOrganizations(true);
    try {
      const result = await fetchPlatformOrganizations({ page: orgPage, search: orgSearch, plan: orgPlan, status: orgStatus });
      setOrganizations(result);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Tashkilotlarni yuklab bo‘lmadi.');
    } finally {
      setLoadingOrganizations(false);
    }
  }, [orgPage, orgSearch, orgPlan, orgStatus]);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const result = await fetchPlatformOrders({ page: orderPage, period, search: orderSearch, status: orderStatus, provider: orderProvider });
      setOrders(result);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Buyurtmalarni yuklab bo‘lmadi.');
    } finally {
      setLoadingOrders(false);
    }
  }, [orderPage, period, orderSearch, orderStatus, orderProvider]);

  useEffect(() => { void loadOverview(); }, [loadOverview]);
  useEffect(() => { void loadOrganizations(); }, [loadOrganizations]);
  useEffect(() => { void loadOrders(); }, [loadOrders]);

  const refreshAll = () => {
    setError('');
    void Promise.all([loadOverview(), loadOrganizations(), loadOrders()]);
  };

  const maxMonthlyRevenue = useMemo(() => Math.max(1, ...((overview?.monthlyRevenue ?? []).map((item) => item.totals.find((total) => total.currency === 'UZS')?.amount ?? 0))), [overview]);
  const periodRevenue = overview?.summary.paidPeriodTotals ?? [];
  const allTimeRevenue = overview?.summary.paidAllTimeTotals ?? [];

  const statCards = [
    { title: t('Jami tashkilotlar'), value: overview?.summary.organizationsTotal ?? 0, sub: t('Ro‘yxatdan o‘tgan markazlar'), icon: Building2, tone: 'blue' },
    { title: t('Faol pullik obunalar'), value: overview?.summary.activePaidSubscriptions ?? 0, sub: t('Hozir amal qilayotgan tariflar'), icon: CheckCircle2, tone: 'emerald' },
    { title: t('7 kunda tugaydi'), value: overview?.summary.expiringWithin7Days ?? 0, sub: t('E’tibor talab qiladigan obunalar'), icon: CalendarClock, tone: 'amber' },
    { title: t('Muddati tugagan obunalar'), value: overview?.summary.expiredSubscriptions ?? 0, sub: t('Tugagan yoki bekor qilingan'), icon: AlertTriangle, tone: 'amber' },
    { title: t('Free limitidagi markazlar'), value: overview?.summary.organizationsWithoutPaidSubscription ?? 0, sub: t('Faol pullik obunasi yo‘q'), icon: Building2, tone: 'blue' },
    { title: t('Kutilayotgan to‘lovlar'), value: overview?.summary.pendingOrders ?? 0, sub: t('Hali yakunlanmagan buyurtmalar'), icon: Clock3, tone: 'violet' },
  ];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-violet-700"><ShieldCheck className="h-3.5 w-3.5" /> {t('Platforma administratori')}</div>
          <p className="mt-2 max-w-3xl text-sm text-slate-500">{t('EduFlow AI SaaS tashkilotlari, obunalar va tushumlarini umumiy boshqarish. Ko‘rsatkichlar obuna buyurtmalari asosidagi yalpi tushumni bildiradi.')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AppSelect aria-label={t('Hisobot davri')} value={period} onChange={(event) => { setPeriod(event.target.value as PlatformAdminPeriod); setOrderPage(1); }} className="h-10 min-w-[164px] rounded-xl border px-3.5 text-xs font-semibold shadow-sm">
            <option value="30d">Oxirgi 30 kun</option>
            <option value="90d">Oxirgi 90 kun</option>
            <option value="12m">Oxirgi 12 oy</option>
          </AppSelect>
          <button type="button" onClick={refreshAll} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-3.5 w-3.5 ${(loadingOverview || loadingOrganizations || loadingOrders) ? 'animate-spin' : ''}`} /> {t('Yangilash')}</button>
        </div>
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</div>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          const color = card.tone === 'emerald' ? 'text-emerald-600 bg-emerald-50' : card.tone === 'amber' ? 'text-amber-600 bg-amber-50' : card.tone === 'violet' ? 'text-violet-600 bg-violet-50' : 'text-blue-600 bg-blue-50';
          return <section key={card.title} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3"><div className="text-xs font-semibold text-slate-500">{card.title}</div><span className={`rounded-xl p-2 ${color}`}><Icon className="h-4 w-4" /></span></div>
            <div className="mt-3 flex items-end gap-2"><strong className="text-3xl font-black tracking-tight text-slate-900">{loadingOverview ? '—' : card.value.toLocaleString('uz-UZ')}</strong>{loadingOverview && <LoaderCircle className="mb-1 h-4 w-4 animate-spin text-slate-400" />}</div>
            <p className="mt-1 text-[11px] text-slate-400">{card.sub}</p>
          </section>;
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-sm font-extrabold text-slate-900">{t('Obuna tushumlari')}</h2><p className="mt-1 text-[11px] text-slate-500">{t('Oxirgi 12 oy · to‘langan buyurtmalar bo‘yicha yalpi summa')}</p></div>
            <div className="text-right"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{t('Tanlangan davr')}</div><div className="mt-1 text-lg font-black text-slate-900"><CurrencyTotals values={periodRevenue} /></div></div>
          </div>
          <div className="mt-5 flex h-44 items-end gap-2 border-b border-slate-100 pb-1">
            {(overview?.monthlyRevenue ?? []).map((item) => {
              const uzs = item.totals.find((total) => total.currency === 'UZS')?.amount ?? 0;
              const height = Math.max(3, (uzs / maxMonthlyRevenue) * 100);
              return <div key={item.month} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                <div className="relative flex w-full flex-1 items-end justify-center">
                  <div title={`${item.month}: ${money(uzs)}`} className="w-full max-w-10 rounded-t-lg bg-gradient-to-t from-violet-700 to-violet-400 transition-all group-hover:from-blue-700 group-hover:to-blue-400" style={{ height: `${height}%` }} />
                </div>
                <span className="text-[9px] font-semibold text-slate-400">{monthLabel(item.month)}</span>
              </div>;
            })}
            {!overview?.monthlyRevenue.length && !loadingOverview && <div className="flex w-full items-center justify-center text-xs text-slate-400">{t('Hozircha tushum ma’lumoti yo‘q.')}</div>}
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-400">{t('Diagramma faqat Click va Payme orqali to‘langan UZS buyurtmalarini ko‘rsatadi. Demo testlar real tushumga qo‘shilmaydi.')}</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-extrabold text-slate-900">{t('Tariflar taqsimoti')}</h2>
          <p className="mt-1 text-[11px] text-slate-500">{t('Hozir faol pullik obunalar')}</p>
          <div className="mt-5 space-y-4">
            {(['BUSINESS', 'PROFESSIONAL', 'STARTER', 'HOBBY'] as PlatformPlan[]).map((plan) => {
              const count = overview?.planDistribution.find((item) => item.plan === plan)?.count ?? 0;
              const total = Math.max(1, overview?.summary.activePaidSubscriptions ?? 0);
              const width = Math.round((count / total) * 100);
              const color = plan === 'BUSINESS' ? 'bg-amber-400' : plan === 'PROFESSIONAL' ? 'bg-violet-500' : plan === 'STARTER' ? 'bg-blue-500' : 'bg-slate-400';
              return <div key={plan}>
                <div className="mb-1.5 flex items-center justify-between text-xs"><span className="font-bold text-slate-700">{planLabel(plan)}</span><span className="font-extrabold tabular-nums text-slate-900">{loadingOverview ? '—' : count}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} /></div>
              </div>;
            })}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
            <div><div className="text-[10px] text-slate-400">{t('Haqiqiy provayder tushumi')}</div><div className="mt-1 text-sm font-black text-slate-900"><CurrencyTotals values={allTimeRevenue} /></div></div>
            <div><div className="text-[10px] text-slate-400">{t('Bekor / xato to‘lovlar')}</div><div className="mt-1 text-sm font-black text-slate-900">{overview?.summary.failedOrCancelledOrders ?? '—'}</div></div>
            <div><div className="text-[10px] text-slate-400">{t('Demo testlar (tanlangan davr)')}</div><div className="mt-1 text-sm font-black text-slate-900"><CurrencyTotals values={overview?.summary.demoPeriodTotals ?? []} /></div></div>
            <div><div className="text-[10px] text-slate-400">{t('Muddati tugagan kutilayotgan buyurtmalar')}</div><div className="mt-1 text-sm font-black text-slate-900">{overview?.summary.expiredPendingOrders ?? '—'}</div></div>
          </div>
          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">{t('Provayderlar bo‘yicha (tanlangan davr)')}</div>
            <div className="space-y-2">
              {(overview?.providerDistribution ?? []).map((provider) => <div key={`${provider.provider}-${provider.currency}`} className="flex items-center justify-between gap-3 text-xs"><span className="text-slate-600">{providerLabel(provider.provider)} · {provider.count} {t('ta to‘lov')}</span><strong className="text-slate-800">{money(provider.amount, provider.currency)}</strong></div>)}
              {!overview?.providerDistribution.length && <div className="text-xs text-slate-400">{t('Tanlangan davrda to‘lov yo‘q.')}</div>}
            </div>
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div><h2 className="text-sm font-extrabold text-slate-900">{t('Mijoz tashkilotlar')}</h2><p className="mt-1 text-[11px] text-slate-500">{t('Markazlarning tariflari, obuna holati va oxirgi to‘lovi')}</p></div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-44 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input value={orgSearch} onChange={(event) => { setOrgSearch(event.target.value); setOrgPage(1); }} placeholder={t("Markaz nomi yoki slug...")} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-violet-400" /></div>
            <AppSelect aria-label={t('Tarif bo‘yicha filter')} value={orgPlan} onChange={(event) => { setOrgPlan(event.target.value as PlatformPlan | ''); setOrgPage(1); }} className="h-10 min-w-[150px] rounded-xl border px-3.5 text-xs font-semibold shadow-sm">
              <option value="">Barcha tariflar</option><option value="FREE">Free / obunasiz</option><option value="HOBBY">Hobby</option><option value="STARTER">Starter</option><option value="PROFESSIONAL">Professional</option><option value="BUSINESS">Business</option>
            </AppSelect>
            <AppSelect aria-label={t('Obuna holati bo‘yicha filter')} value={orgStatus} onChange={(event) => { setOrgStatus(event.target.value as typeof orgStatus); setOrgPage(1); }} className="h-10 min-w-[164px] rounded-xl border px-3.5 text-xs font-semibold shadow-sm">
              <option value="">Barcha holatlar</option><option value="ACTIVE">Faol</option><option value="EXPIRING">7 kunda tugaydi</option><option value="EXPIRED">Tugagan / bekor</option><option value="FREE">Free / obunasiz</option>
            </AppSelect>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[900px] w-full text-left">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">{t('Tashkilot')}</th><th className="px-4 py-3">{t('Xodim / filial')}</th><th className="px-4 py-3">{t('Tarif')}</th><th className="px-4 py-3">{t('Holat')}</th><th className="px-4 py-3">{t('Tugash sanasi')}</th><th className="px-4 py-3">{t('Oxirgi to‘lov')}</th></tr></thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {organizations?.items.map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3"><div className="font-bold text-slate-800">{item.name}</div><div className="mt-0.5 text-[10px] text-slate-400">{item.slug}</div></td>
                <td className="px-4 py-3 text-slate-600">{item.activeMemberships} {t('xodim')} · {item.activeBranches} {t('filial')}</td>
                <td className="px-4 py-3"><div className="font-bold text-slate-800">{planLabel(item.effectivePlan)}</div><div className="mt-0.5 text-[10px] text-slate-400">{item.subscription?.billingCycle === 'YEARLY' ? t('Yillik') : item.subscription ? t('Oylik') : t('Faol obuna yo‘q')}</div></td>
                <td className="px-4 py-3"><StatusPill status={item.effectiveStatus} translate={t} /></td>
                <td className="px-4 py-3 text-slate-600">{item.subscription ? dateTime(item.subscription.endsAt) : '—'}</td>
                <td className="px-4 py-3"><div className="font-bold text-slate-800">{item.lastPaidOrder ? money(item.lastPaidOrder.amount, item.lastPaidOrder.currency) : '—'}</div><div className="mt-0.5 text-[10px] text-slate-400">{item.lastPaidOrder ? `${providerLabel(item.lastPaidOrder.provider)} · ${dateTime(item.lastPaidOrder.paidAt)}` : t('To‘lov yo‘q')}</div></td>
              </tr>)}
              {loadingOrganizations && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400"><LoaderCircle className="mr-2 inline h-4 w-4 animate-spin" />{t('Yuklanmoqda...')}</td></tr>}
              {!loadingOrganizations && !organizations?.items.length && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">{t('Tashkilot topilmadi.')}</td></tr>}
            </tbody>
          </table>
        </div>
        {organizations && <Pagination page={organizations.page} pages={organizations.pages} onChange={setOrgPage} />}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div><h2 className="text-sm font-extrabold text-slate-900">{t('Obuna buyurtmalari va to‘lovlar')}</h2><p className="mt-1 text-[11px] text-slate-500">{t('Tanlangan davrdagi to‘langan, kutilayotgan va bekor qilingan buyurtmalar')}</p></div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-40 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input value={orderSearch} onChange={(event) => { setOrderSearch(event.target.value); setOrderPage(1); }} placeholder={t("Buyurtma yoki markaz...")} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-violet-400" /></div>
            <AppSelect aria-label={t('Buyurtma holati bo‘yicha filter')} value={orderStatus} onChange={(event) => { setOrderStatus(event.target.value as PlatformOrderStatus | ''); setOrderPage(1); }} className="h-10 min-w-[164px] rounded-xl border px-3.5 text-xs font-semibold shadow-sm">
              <option value="">Barcha holatlar</option><option value="PAID">To‘langan</option><option value="PENDING">Kutilmoqda</option><option value="FAILED">Muvaffaqiyatsiz</option><option value="CANCELLED">Bekor qilingan</option><option value="EXPIRED">Muddati tugagan</option>
            </AppSelect>
            <AppSelect aria-label={t('To‘lov usuli bo‘yicha filter')} value={orderProvider} onChange={(event) => { setOrderProvider(event.target.value as PlatformProvider | ''); setOrderPage(1); }} className="h-10 min-w-[145px] rounded-xl border px-3.5 text-xs font-semibold shadow-sm">
              <option value="">Barcha usullar</option><option value="DEMO">Demo</option><option value="CLICK">Click</option><option value="PAYME">Payme</option>
            </AppSelect>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[930px] w-full text-left">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">{t('Buyurtma')}</th><th className="px-4 py-3">{t('Tashkilot')}</th><th className="px-4 py-3">{t('Tarif')}</th><th className="px-4 py-3">{t('Usul')}</th><th className="px-4 py-3">{t('Summa')}</th><th className="px-4 py-3">{t('Sana')}</th><th className="px-4 py-3">{t('Holat')}</th></tr></thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {orders?.items.map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3"><div className="font-bold text-slate-800">{item.orderNumber}</div><div className="mt-0.5 text-[10px] text-slate-400">{item.billingCycle === 'YEARLY' ? 'Yillik' : 'Oylik'}</div></td>
                <td className="px-4 py-3"><div className="font-semibold text-slate-700">{item.organization.name}</div><div className="mt-0.5 text-[10px] text-slate-400">{item.organization.slug}</div></td>
                <td className="px-4 py-3 font-semibold text-slate-700">{planLabel(item.plan)}</td>
                <td className="px-4 py-3 text-slate-600">{providerLabel(item.provider)}</td>
                <td className="px-4 py-3"><div className="font-bold text-slate-800">{money(item.payableAmount, item.currency)}</div>{item.discountPercent > 0 && <div className="mt-0.5 text-[10px] text-emerald-600">-{item.discountPercent}% chegirma</div>}</td>
                <td className="px-4 py-3 text-slate-600">{dateTime(item.paidAt ?? item.createdAt)}</td>
                <td className="px-4 py-3"><StatusPill status={item.status} translate={t} /></td>
              </tr>)}
              {loadingOrders && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400"><LoaderCircle className="mr-2 inline h-4 w-4 animate-spin" />{t('Yuklanmoqda...')}</td></tr>}
              {!loadingOrders && !orders?.items.length && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">{t('Buyurtmalar topilmadi.')}</td></tr>}
            </tbody>
          </table>
        </div>
        {orders && <Pagination page={orders.page} pages={orders.pages} onChange={setOrderPage} />}
      </section>

      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><p>{t('Bu panel faqat serverda ruxsat berilgan SaaS administratorlariga ko‘rinadi. Haqiqiy yalpi tushum faqat Click va Payme to‘langan buyurtmalaridan hisoblanadi. Demo testlar alohida ko‘rsatiladi. Provayder komissiyasi, bank hisob-kitobi yoki refund ma’lumotlari mavjud emas.')}</p></div>
    </div>
  );
};
