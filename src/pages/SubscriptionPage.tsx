import { translateStaticText, Tx, getActiveIntlLocale } from '../i18n';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, CalendarClock, CheckCircle2, CircleAlert, CreditCard, Crown, Loader2, RefreshCw, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import {
  cancelSubscriptionOrder,
  completeDemoSubscriptionOrder,
  createSubscriptionOrder,
  fetchSubscriptionOverview,
  type SubscriptionCycle,
  type SubscriptionOrderItem,
  type SubscriptionOverview,
  type SubscriptionPlanKey,
  type SubscriptionPaymentProvider,
} from '../services/subscription';

const money = (amount: number) => `${new Intl.NumberFormat(getActiveIntlLocale(), { maximumFractionDigits: 0 }).format(amount)} so‘m`;
const dateTime = (value: string) => new Intl.DateTimeFormat(getActiveIntlLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

const planAccent: Record<SubscriptionPlanKey, string> = {
  FREE: 'from-emerald-400/10 to-emerald-200/5 border-emerald-200',
  HOBBY: 'from-slate-400/10 to-slate-200/5 border-slate-200',
  STARTER: 'from-slate-500/10 to-slate-300/5 border-slate-200',
  PROFESSIONAL: 'from-violet-500/10 to-indigo-500/5 border-violet-300/70',
  BUSINESS: 'from-amber-500/10 to-orange-500/5 border-amber-300/70',
};

const planLimitRows = [
  { key: 'branches', label: 'Filiallar', unit: 'ta' },
  { key: 'staff', label: 'Xodimlar', unit: 'nafar' },
  { key: 'courses', label: 'Kurslar', unit: 'ta' },
  { key: 'groups', label: 'Guruhlar', unit: 'ta' },
] as const;

const statusLabel: Record<SubscriptionOrderItem['status'], string> = {
  PENDING: 'Kutilmoqda',
  PAID: 'To‘langan',
  FAILED: 'Muvaffaqiyatsiz',
  CANCELLED: 'Bekor qilingan',
  EXPIRED: 'Muddati tugagan',
};

export const SubscriptionPage: React.FC = () => {
  const [overview, setOverview] = useState<SubscriptionOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cycle, setCycle] = useState<SubscriptionCycle>('MONTHLY');
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanKey>('PROFESSIONAL');
  const [selectedProvider, setSelectedProvider] = useState<SubscriptionPaymentProvider>('DEMO');
  const [pendingOrder, setPendingOrder] = useState<SubscriptionOrderItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [clockNow, setClockNow] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setClockNow(Date.now()), 1_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const reload = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const result = await fetchSubscriptionOverview();
      setOverview(result);
      setSelectedProvider((current) => {
        if (current === 'DEMO' && result.providers.demo) return current;
        if (current === 'CLICK' && result.providers.click.enabled) return current;
        if (current === 'PAYME' && result.providers.payme.enabled) return current;
        if (result.providers.click.enabled) return 'CLICK';
        if (result.providers.payme.enabled) return 'PAYME';
        return 'DEMO';
      });
      setPendingOrder((current) => (current ? result.orders.find((order) => order.id === current.id && order.status === 'PENDING') : null) ?? result.orders.find((order) => order.status === 'PENDING') ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Obuna ma’lumotlarini yuklab bo‘lmadi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (!document.hidden) {
        setClockNow(Date.now());
        void reload();
      }
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [reload]);

  useEffect(() => {
    const endsAt = overview?.subscription?.endsAt;
    if (!endsAt) return;
    const delay = Math.max(0, new Date(endsAt).getTime() - Date.now()) + 250;
    const timeoutId = window.setTimeout(() => { void reload(); }, delay);
    return () => window.clearTimeout(timeoutId);
  }, [overview?.subscription?.endsAt, reload]);

  const selectedPricing = useMemo(() => overview?.pricing.find((plan) => plan.key === selectedPlan) ?? null, [overview, selectedPlan]);
  const subscriptionEndsAt = overview?.subscription ? new Date(overview.subscription.endsAt).getTime() : 0;
  const hasActiveSubscription = Boolean(overview?.subscription && (overview.subscription.status === 'ACTIVE' || overview.subscription.status === 'GRACE_PERIOD') && subscriptionEndsAt > clockNow);
  const subscriptionDaysRemaining = overview?.subscription
    ? Math.max(0, Math.ceil((subscriptionEndsAt - clockNow) / 86_400_000))
    : 0;
  const subscriptionExpired = Boolean(overview?.subscription && !hasActiveSubscription);
  const paidOrders = overview?.orders.filter((order) => order.status === 'PAID') ?? [];
  const lastPaidOrder = paidOrders[0] ?? null;
  const paidAmountInHistory = paidOrders.reduce((total, order) => total + order.payableAmount, 0);
  const canPurchase = Boolean(overview && !hasActiveSubscription);
  const remainingMs = hasActiveSubscription ? Math.max(0, subscriptionEndsAt - clockNow) : 0;
  const countdown = {
    days: Math.floor(remainingMs / 86_400_000),
    hours: Math.floor((remainingMs % 86_400_000) / 3_600_000),
    minutes: Math.floor((remainingMs % 3_600_000) / 60_000),
    seconds: Math.floor((remainingMs % 60_000) / 1_000),
  };
  const visibleRegular = selectedPricing ? (cycle === 'YEARLY' ? selectedPricing.yearlyRegularAmount : selectedPricing.monthlyAmount) : 0;
  const visibleDiscountPercent = cycle === 'YEARLY' ? 20 : overview?.discountState.firstMonthlyDiscountUsed ? 0 : 10;
  const visibleDiscount = Math.round(visibleRegular * visibleDiscountPercent / 100);
  const visiblePayable = visibleRegular - visibleDiscount;

  const handleSelectPreviousPlan = () => {
    if (!lastPaidOrder || hasActiveSubscription) return;
    setSelectedPlan(lastPaidOrder.plan);
    setCycle(lastPaidOrder.cycle);
    setNotice('Oldingi muvaffaqiyatli tarif tanlandi. Yangi buyurtma yaratishdan oldin narx va to‘lov usulini tekshiring.');
    document.getElementById('subscription-plan-picker')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCreateOrder = async () => {
    if (!canPurchase) {
      setError('Faol obunangiz muddati tugamaguncha yangi tarif sotib olish mumkin emas.');
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const result = await createSubscriptionOrder(selectedPlan, cycle, selectedProvider);
      setPendingOrder(result.order.status === 'PENDING' ? result.order : null);
      if (selectedProvider !== 'DEMO' && result.order.checkoutUrl) {
        setNotice(result.reused ? 'Avvalgi to‘lov oynasi qayta ochilmoqda.' : 'Buyurtma yaratildi. To‘lov sahifasiga yo‘naltirilmoqda.');
        window.location.assign(result.order.checkoutUrl);
        return;
      }
      setNotice(result.reused ? 'Avval yaratilgan test buyurtmasi qayta ochildi.' : 'Test buyurtmasi yaratildi. Bu haqiqiy pul yechmaydi.');
      await reload();
      setPendingOrder(result.order.status === 'PENDING' ? result.order : null);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Buyurtma yaratilmadi.');
    } finally {
      setBusy(false);
    }
  };

  const selectedProviderEnabled = selectedProvider === 'DEMO'
    ? overview?.providers.demo === true
    : selectedProvider === 'CLICK'
      ? overview?.providers.click.enabled === true
      : overview?.providers.payme.enabled === true;

  const handleContinuePayment = () => {
    if (pendingOrder?.checkoutUrl) window.location.assign(pendingOrder.checkoutUrl);
  };

  const handleCompleteDemo = async () => {
    if (!pendingOrder) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const result = await completeDemoSubscriptionOrder(pendingOrder.id);
      setPendingOrder(null);
      setNotice(result.alreadyPaid ? 'Bu buyurtma avval tasdiqlangan.' : 'Test to‘lov tasdiqlandi. Obuna faollashtirildi.');
      await reload();
    } catch (completeError) {
      setError(completeError instanceof Error ? completeError.message : 'Test to‘lovini tasdiqlab bo‘lmadi.');
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!pendingOrder) return;
    setBusy(true);
    setError(null);
    try {
      await cancelSubscriptionOrder(pendingOrder.id);
      setPendingOrder(null);
      setNotice('Kutilayotgan buyurtma bekor qilindi.');
      await reload();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : 'Buyurtmani bekor qilib bo‘lmadi.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="flex min-h-[360px] items-center justify-center gap-3 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> <Tx text={"Obuna ma’lumotlari yuklanmoqda..."} /></div>;
  }

  if (!overview) {
    return <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">{error || 'Obuna ma’lumotlari topilmadi.'}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-violet-700 dark:text-violet-300"><Crown className="h-4 w-4" /><span className="text-xs font-bold uppercase tracking-[0.14em]"><Tx text={"EduFlow AI Billing"} /></span></div>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950"><Tx text={"Obuna va tariflar"} /></h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500"><Tx text={"Markazingiz uchun tarifni tanlang, to‘lovlar tarixini va obuna muddatini kuzating."} /></p>
        </div>
        <button type="button" onClick={() => void reload(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60">
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> <Tx text={"Yangilash"} /> {' '}</button>
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(error)}</div>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(notice)}</div>}

      <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="overflow-hidden rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-600 via-indigo-700 to-slate-900 p-5 text-white shadow-card sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold"><ShieldCheck className="h-3.5 w-3.5" /> <Tx text={"Joriy obuna"} /></span>
            <Sparkles className="h-5 w-5 text-amber-300" />
          </div>
          {overview.subscription ? (
            <>
              <div className="mt-5 text-3xl font-black">{overview.subscription.planName}</div>
              <div className="mt-1 text-sm text-white/75">{overview.subscription.cycle === 'YEARLY' ? 'Yillik' : 'Oylik'} <Tx text={"tarif ·"} /> {' '}{overview.subscription.status === 'ACTIVE' ? 'Faol' : overview.subscription.status === 'GRACE_PERIOD' ? 'Imtiyozli muddat' : overview.subscription.status === 'EXPIRED' ? 'Muddati tugagan' : 'Bekor qilingan'}</div>
              <div className="mt-6 border-t border-white/15 pt-4">
                <div className="text-[11px] text-white/60"><Tx text={"Amal qilish muddati"} /></div>
                <div className="mt-1 text-sm font-bold">{dateTime(overview.subscription.endsAt)}</div>
                {hasActiveSubscription ? (
                  <>
                    <div className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-white/65"><Tx text={"Obuna tugashiga qolgan vaqt"} /></div>
                    <div className="mt-2 grid grid-cols-4 gap-2" aria-live="off">
                      {[
                        { label: 'Kun', value: countdown.days },
                        { label: 'Soat', value: countdown.hours },
                        { label: 'Daqiqa', value: countdown.minutes },
                        { label: 'Sekund', value: countdown.seconds },
                      ].map((part) => (
                        <div key={part.label} className="rounded-xl border border-white/15 bg-white/10 px-2 py-2.5 text-center">
                          <div className="text-xl font-black tabular-nums sm:text-2xl">{String(part.value).padStart(2, '0')}</div>
                          <div className="mt-0.5 text-[10px] font-medium text-white/65">{part.label}</div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="mt-3 rounded-xl border border-emerald-300/25 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-100"><Tx text={"Obuna muddati tugagan. Yangi tarif sotib olish ochiq."} /></div>
                )}
              </div>
              <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-[11px] text-white/75"><CalendarClock className="h-3.5 w-3.5" /> <Tx text={"Avtomatik yangilash: hozircha o‘chiq"} /></div>
            </>
          ) : (
            <>
              <div className="mt-6 text-2xl font-black"><Tx text={"Hozircha faol obuna yo‘q"} /></div>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75"><Tx text={"Tariflardan birini tanlab, markazingiz uchun obunani faollashtirishingiz mumkin."} /></p>
              <div className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-[11px] text-white/75"><CalendarClock className="h-3.5 w-3.5" /> <Tx text={"Xariddan so‘ng obuna muddati shu yerda ko‘rinadi"} /></div>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
          <h3 className="text-sm font-bold text-slate-900"><Tx text={"Chegirma qoidalari"} /></h3>
          <div className="mt-4 space-y-3">
            <div className="flex gap-3 rounded-xl bg-emerald-50 p-3.5"><div className="rounded-lg bg-emerald-100 p-2 text-emerald-700"><BadgeCheck className="h-4 w-4" /></div><div><div className="text-sm font-bold text-emerald-900"><Tx text={"Birinchi oylik xarid −10%"} /></div><p className="mt-0.5 text-xs leading-relaxed text-emerald-800"><Tx text={"Faqat birinchi muvaffaqiyatli oylik to‘lovga. Keyingi oylik to‘lovlarda chegirma yo‘q."} /></p></div></div>
            <div className="flex gap-3 rounded-xl bg-amber-50 p-3.5"><div className="rounded-lg bg-amber-100 p-2 text-amber-800"><Crown className="h-4 w-4" /></div><div><div className="text-sm font-bold text-amber-900"><Tx text={"Yillik xarid −20%"} /></div><p className="mt-0.5 text-xs leading-relaxed text-amber-800"><Tx text={"Har bir yillik xarid va yangilashda 20% chegirma saqlanadi."} /></p></div></div>
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-slate-400"><Tx text={"Chegirma serverda hisoblanadi. Brauzer narxni o‘zgartira olmaydi."} /></p>
        </div>
      </section>

      {hasActiveSubscription && overview.quota && (
        <section className="rounded-2xl border border-violet-200/70 bg-violet-50/60 p-5 dark:border-violet-900/60 dark:bg-violet-950/20">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-violet-950 dark:text-violet-100"><Tx text={"Oylik yangi resurs kvotalari"} /></h3>
              <p className="mt-1 text-xs leading-relaxed text-violet-800 dark:text-violet-200"><Tx text={"Har bir oylik yubileyda tarif kvotasi qo‘shiladi. Ishlatilmagan kvota keyingi oylarga yig‘iladi; yillik tarifda ham har oy to‘liq oylik kvota beriladi."} /></p>
            </div>
            {overview.quota.nextGrantAt && <div className="rounded-xl border border-violet-200 bg-white/70 px-3 py-2 text-[11px] font-semibold text-violet-900 dark:border-violet-800 dark:bg-slate-900/60 dark:text-violet-100"><Tx text={"Keyingi kvota:"} /> {dateTime(overview.quota.nextGrantAt)}</div>}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-violet-100 bg-white/80 p-3 dark:border-violet-900 dark:bg-slate-900/50">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400"><Tx text={"Yangi o‘quvchilar"} /></div>
              <div className="mt-1 text-xl font-black tabular-nums text-slate-950 dark:text-white">{overview.quota.balance.students.toLocaleString('uz-UZ')} <span className="text-xs font-semibold text-slate-500"><Tx text={"qoldi"} /></span></div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400"><Tx text={"Har oy +"} />{overview.quota.monthlyQuotas.students.toLocaleString('uz-UZ')} <Tx text={"ta · yig‘iladi"} /></div>
            </div>
            <div className="rounded-xl border border-violet-100 bg-white/80 p-3 dark:border-violet-900 dark:bg-slate-900/50">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400"><Tx text={"Yangi guruhlar"} /></div>
              <div className="mt-1 text-xl font-black tabular-nums text-slate-950 dark:text-white">{overview.quota.balance.groups.toLocaleString('uz-UZ')} <span className="text-xs font-semibold text-slate-500"><Tx text={"qoldi"} /></span></div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400"><Tx text={"Har oy +"} />{overview.quota.monthlyQuotas.groups.toLocaleString('uz-UZ')} <Tx text={"ta · yig‘iladi"} /></div>
            </div>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400"><Tx text={"Faol limitlar bir vaqtda foydalanish mumkin bo‘lgan maksimal resurslar sonini bildiradi. Yangi o‘quvchi va guruh kvotalari obuna boshlangan sana-vaqtning har oylik yubileyida beriladi. Ishlatilmagan kvota keyingi oylarga yig‘iladi; yillik obunada ham har oy oylik tarif bilan teng kvota beriladi. Mavjud ma’lumotlar o‘chirilmaydi."} /></p>
        </section>
      )}

      {hasActiveSubscription && overview.subscription && subscriptionDaysRemaining <= 7 && (
        <section role="status" className={`flex items-start gap-3 rounded-2xl border px-4 py-4 ${subscriptionDaysRemaining <= 1 ? 'border-rose-200 bg-rose-50 text-rose-950' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>
          <CircleAlert className={`mt-0.5 h-5 w-5 shrink-0 ${subscriptionDaysRemaining <= 1 ? 'text-rose-700' : 'text-amber-700'}`} />
          <div>
            <h3 className="text-sm font-extrabold">
              <Tx text={subscriptionDaysRemaining <= 1 ? 'Obunangiz 24 soat ichida tugaydi.' : 'Obunangiz 7 kun ichida tugaydi.'} />
            </h3>
            <p className="mt-1 text-xs leading-relaxed">
              <Tx text={"Obuna muddati tugagach, tarif avtomatik Free limitlariga qaytadi. Mavjud ma’lumotlar o‘chirilmaydi. Yangi xarid obuna tugagach ochiladi."} />
            </p>
          </div>
        </section>
      )}

      {subscriptionExpired && (
        <section role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900"><Tx text={"Obuna muddati tugagan."} /></h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600"><Tx text={"Markaz hozir Free limitlari asosida ishlaydi. Mavjud ma’lumotlar saqlanadi. Avvalgi tarifni qayta tanlab, yangi buyurtma yaratishingiz mumkin."} /></p>
            </div>
          </div>
          {lastPaidOrder && (
            <button type="button" onClick={handleSelectPreviousPlan} className="shrink-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100">
              <Tx text={"Oldingi tarifni qayta tanlash"} />
            </button>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900"><Tx text={"Tarif limitlari va foydalanish"} /></h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500"><Tx text={"Faol limitlar bir vaqtda ishlatish mumkin bo‘lgan maksimal resurslar sonini bildiradi. Yangi o‘quvchi va guruh kvotalari har oy obuna boshlangan sana-vaqtga mos ravishda qo‘shiladi. Ishlatilmagan kvota keyingi oylarga yig‘iladi; yillik obunada ham har oy to‘liq oylik kvota beriladi. Mavjud ma’lumotlar o‘chirilmaydi."} /></p>
          </div>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-[10px] font-bold text-violet-700">{{ FREE: 'Free', HOBBY: 'Hobby', STARTER: 'Starter', PROFESSIONAL: 'Professional', BUSINESS: 'Business' }[overview.currentPlan]}</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {([
            { key: 'branches', label: 'Filiallar', unit: 'ta' },
                      { key: 'staff', label: 'Xodimlar', unit: 'nafar' },
            { key: 'courses', label: 'Kurslar', unit: 'ta' },
            { key: 'groups', label: 'Guruhlar', unit: 'ta' },
          ] as const).map((item) => {
            const used = overview.usage[item.key];
            const limit = overview.limits[item.key];
            const percentage = limit === null ? null : Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
            return (
              <div key={item.key} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="text-[11px] font-semibold text-slate-500"><Tx text={item.label} /></div>
                <div className="mt-1 text-lg font-black tabular-nums text-slate-900">{used.toLocaleString('uz-UZ')} <span className="text-xs font-medium text-slate-400">/ {limit === null ? '—' : `${limit.toLocaleString('uz-UZ')} ${item.unit}`}</span></div>
                {percentage !== null ? (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-violet-600" style={{ width: `${percentage}%` }} />
                  </div>
                ) : (
                  <div className="mt-2 text-[10px] font-semibold text-violet-700"><Tx text={"Oylik kvota bilan boshqariladi"} /></div>
                )}
              </div>
            );
          })}
        </div>
        <div className={`mt-3 rounded-xl px-3 py-2 text-xs font-semibold ${overview.limits.aiAgent ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
          <Tx text={overview.limits.aiAgent ? 'AI Agent tarifga kiritilgan' : 'AI Agent uchun Professional yoki Business tarifi kerak'} />
        </div>
      </section>

      {hasActiveSubscription && overview.subscription && (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-amber-950">
          <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <div className="text-sm font-extrabold"><Tx text={"Sizda faol obuna mavjud"} /></div>
            <p className="mt-1 text-xs leading-relaxed text-amber-900">{overview.subscription.planName} <Tx text={"tarifi"} /> {' '}{dateTime(overview.subscription.endsAt)} <Tx text={"gacha amal qiladi. Shu vaqt ichida yangi obuna buyurtmasi va to‘lovi bloklangan. Muddati tugashi bilan yangi tarif sotib olish avtomatik ochiladi."} /></p>
          </div>
        </div>
      )}

      <section id="subscription-plan-picker" className={`scroll-mt-6 space-y-4 ${!canPurchase ? 'opacity-80' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-lg font-extrabold text-slate-900">{canPurchase ? 'Tarifni tanlang' : 'Tariflar — hozircha bloklangan'}</h3><p className="text-xs text-slate-500"><Tx text={"Narxlar UZSda ko‘rsatilgan."} /></p></div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button type="button" disabled={!canPurchase} onClick={() => setCycle('MONTHLY')} className={`rounded-lg px-4 py-2 text-xs font-bold transition ${cycle === 'MONTHLY' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'} disabled:cursor-not-allowed disabled:opacity-50`}><Tx text={"Oylik"} /></button>
            <button type="button" disabled={!canPurchase} onClick={() => setCycle('YEARLY')} className={`rounded-lg px-4 py-2 text-xs font-bold transition ${cycle === 'YEARLY' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'} disabled:cursor-not-allowed disabled:opacity-50`}><Tx text={"Yillik · −20%"} /></button>
          </div>
        </div>

        <div className="rounded-xl border border-violet-100 bg-violet-50/70 px-4 py-3 text-xs leading-relaxed text-violet-950">
          <div className="font-bold"><Tx text={cycle === 'YEARLY' ? 'Yillik tarif limiti' : 'Oylik tarif limiti'} /></div>
          <p className="mt-1"><Tx text={cycle === 'YEARLY' ? 'Yillik xaridda tarifdagi limitlar 12 oy davomida har oy bir xil darajada mavjud bo‘ladi.' : 'Oylik xaridda tarifdagi limitlar 1 oylik obuna muddati davomida amal qiladi.'} /></p>
          <p className="mt-1"><Tx text={"Faol resurs limitlari bir vaqtdagi maksimal sig‘imni bildiradi. Yangi o‘quvchi va guruh kvotalari esa har oy qo‘shiladi; ishlatilmagan qismi yig‘ilib boradi. Yillik obunada ham har oy oylik tarif bilan teng kvota beriladi. Mavjud ma’lumotlar o‘chirilmaydi."} /></p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          {overview.pricing.map((plan) => {
            const chosen = selectedPlan === plan.key;
            const regular = cycle === 'YEARLY' ? plan.yearlyRegularAmount : plan.monthlyAmount;
            const discountPercent = cycle === 'YEARLY' ? 20 : overview.discountState.firstMonthlyDiscountUsed ? 0 : 10;
            const amount = regular - Math.round(regular * discountPercent / 100);
            return (
              <button key={plan.key} type="button" disabled={!canPurchase} onClick={() => setSelectedPlan(plan.key)} className={`relative rounded-2xl border bg-gradient-to-br p-5 text-left shadow-card transition ${canPurchase ? 'hover:-translate-y-0.5' : 'cursor-not-allowed opacity-65'} ${planAccent[plan.key]} ${chosen ? 'ring-2 ring-violet-500 ring-offset-2' : ''}`}>
                {plan.key === 'PROFESSIONAL' && <span className="absolute right-4 top-4 rounded-full bg-violet-600 px-2.5 py-1 text-[10px] font-bold text-white"><Tx text={"Tavsiya etiladi"} /></span>}
                <div className="text-sm font-extrabold text-slate-900">{plan.name}</div>
                <div className="mt-4 flex items-end gap-2"><span className="text-2xl font-black tracking-tight text-slate-950">{money(amount)}</span><span className="pb-1 text-[11px] text-slate-500">{cycle === 'MONTHLY' ? '/ oy' : '/ yil jami'}</span></div>
                {discountPercent > 0 ? <div className="mt-1 text-xs font-semibold text-emerald-700">{discountPercent}<Tx text={"% chegirma ·"} /> {' '}<span className="line-through text-slate-400">{money(regular)}</span></div> : <div className="mt-1 text-xs text-slate-500"><Tx text={"Oddiy narx"} /></div>}
                {cycle === 'YEARLY' && <div className="mt-1 text-[11px] text-slate-500"><Tx text={"Oyiga ekvivalenti:"} /> {' '}{money(Math.round(amount / 12))}</div>}
                <div className="mt-5 space-y-2 border-t border-slate-200/70 pt-4">{plan.features.map((feature) => <div key={feature} className="flex items-start gap-2 text-xs text-slate-600"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600" /><Tx text={feature} /></div>)}</div>
                <div className="mt-4 rounded-xl border border-slate-200/80 bg-white/75 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2"><span className="text-[11px] font-extrabold text-slate-800"><Tx text={"Tarif limitlari"} /></span><span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400"><Tx text={"Har oy amal qiladi"} /></span></div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                    {planLimitRows.map((item) => <div key={item.key} className="flex min-w-0 items-center justify-between gap-2 text-[10px]"><span className="truncate text-slate-500"><Tx text={item.label} /></span><strong className="shrink-0 font-extrabold tabular-nums text-slate-800">{plan.limits[item.key].toLocaleString('uz-UZ')} {item.unit}</strong></div>)}
                  </div>
                  <p className="mt-2 border-t border-slate-100 pt-2 text-[9px] leading-relaxed text-slate-400"><Tx text={"Bir vaqtda faol bo‘lishi mumkin bo‘lgan maksimal miqdor."} /> <Tx text={"Free rejada 50 ta o‘quvchi faol sig‘imi bor; pullik tariflarda o‘quvchilar uchun alohida faol son limiti yo‘q, yangi o‘quvchilar oylik kvotadan foydalanadi. Xodimlar limitiga markaz egasi kirmaydi."} /></p>
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-violet-50/80 p-2.5 text-[10px] dark:bg-violet-950/30">
                    <div><span className="block text-slate-500">Yangi o‘quvchi / oy</span><strong className="font-extrabold text-violet-800 dark:text-violet-200">{plan.monthlyQuotas.students.toLocaleString('uz-UZ')} ta</strong></div>
                    <div><span className="block text-slate-500">Yangi guruh / oy</span><strong className="font-extrabold text-violet-800 dark:text-violet-200">{plan.monthlyQuotas.groups.toLocaleString('uz-UZ')} ta</strong></div>
                    <p className="col-span-2 text-[9px] leading-relaxed text-slate-500">Ishlatilmagan kvota keyingi oylarga yig‘iladi. Yillik obunada ham har oy shu miqdor qo‘shiladi.</p>
                  </div>
                </div>
                <div className={`mt-4 rounded-xl px-3 py-2 text-center text-xs font-bold ${chosen ? 'bg-violet-600 text-white' : 'bg-white/80 text-slate-700'}`}>{chosen ? 'Tanlangan tarif' : 'Tarifni tanlash'}</div>
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_0.82fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <h4 className="text-sm font-bold text-slate-900"><Tx text={"Xarid hisob-kitobi"} /></h4>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3 text-slate-500"><span>{selectedPricing?.name} <Tx text={"·"} /> {' '}{cycle === 'YEARLY' ? '12 oy' : '1 oy'}</span><span className="font-semibold text-slate-800">{money(visibleRegular)}</span></div>
              <div className="flex justify-between gap-3 text-slate-500"><span><Tx text={"Chegirma ("} />{visibleDiscountPercent}<Tx text={"%)"} /></span><span className="font-semibold text-emerald-700"><Tx text={"−"} />{money(visibleDiscount)}</span></div>
              <div className="mt-3 flex justify-between gap-3 border-t border-slate-100 pt-3"><span className="font-bold text-slate-900"><Tx text={"To‘lanadi"} /></span><span className="text-xl font-black text-slate-950">{money(visiblePayable)}</span></div>
            </div>
            <button type="button" onClick={() => void handleCreateOrder()} disabled={busy || !selectedProviderEnabled || Boolean(pendingOrder) || !canPurchase} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
              {!canPurchase ? 'Faol obuna muddati tugashini kuting' : pendingOrder ? 'Avval kutilayotgan buyurtmani yakunlang' : selectedProvider === 'DEMO' ? 'Test buyurtmasini yaratish' : `${selectedProvider} orqali to‘lash`}
            </button>
            {!canPurchase && overview.subscription && <p className="mt-2 text-[11px] leading-relaxed text-amber-700"><Tx text={"Yangi xarid"} /> {' '}{dateTime(overview.subscription.endsAt)} <Tx text={"dan keyin ochiladi."} /></p>}
            {!selectedProviderEnabled && <p className="mt-2 text-[11px] text-amber-700">Tanlangan to‘lov usuli hali serverda sozlanmagan.</p>}
            {selectedProvider === 'DEMO' && overview.providers.demo && <p className="mt-2 text-[11px] leading-relaxed text-slate-400"><Tx text={"Hozirgi tugma faqat lokal ishlab chiqish/test muhiti uchun. U haqiqiy karta yoki bankdan pul yechmaydi."} /></p>}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <h4 className="text-sm font-bold text-slate-900"><Tx text={"To‘lov usullari"} /></h4>
            <div className="mt-4 space-y-3">
              {overview.providers.demo && (
                <button type="button" aria-pressed={selectedProvider === 'DEMO'} onClick={() => setSelectedProvider('DEMO')} className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left ${selectedProvider === 'DEMO' ? 'border-violet-400 bg-violet-50 ring-1 ring-violet-300' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-violet-50 text-violet-700 text-xs font-black">T</div><div><div className="text-sm font-bold text-slate-900">Test (demo)</div><div className="text-[11px] text-slate-500">Faqat development muhiti uchun</div></div></div>
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">Mavjud</span>
                </button>
              )}
              <button type="button" disabled={!overview.providers.click.enabled} aria-pressed={selectedProvider === 'CLICK'} onClick={() => setSelectedProvider('CLICK')} className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left disabled:cursor-not-allowed disabled:opacity-60 ${selectedProvider === 'CLICK' ? 'border-violet-400 bg-violet-50 ring-1 ring-violet-300' : 'border-slate-200 hover:bg-slate-50'}`}>
                <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-blue-700 text-xs font-black">C</div><div><div className="text-sm font-bold text-slate-900">Click</div><div className="text-[11px] text-slate-500">{overview.providers.click.message}</div></div></div>
                <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${overview.providers.click.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{overview.providers.click.enabled ? 'Tayyor' : 'Sozlanmagan'}</span>
              </button>
              <button type="button" disabled={!overview.providers.payme.enabled} aria-pressed={selectedProvider === 'PAYME'} onClick={() => setSelectedProvider('PAYME')} className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left disabled:cursor-not-allowed disabled:opacity-60 ${selectedProvider === 'PAYME' ? 'border-violet-400 bg-violet-50 ring-1 ring-violet-300' : 'border-slate-200 hover:bg-slate-50'}`}>
                <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-50 text-emerald-700 text-xs font-black">P</div><div><div className="text-sm font-bold text-slate-900">Payme</div><div className="text-[11px] text-slate-500">{overview.providers.payme.message}</div></div></div>
                <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${overview.providers.payme.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{overview.providers.payme.enabled ? 'Tayyor' : 'Sozlanmagan'}</span>
              </button>
            </div>
            <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-slate-400"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <Tx text={"Maxfiy merchant kalitlari faqat backend muhit o‘zgaruvchilarida saqlanadi. Ularni brauzerga joylashtirmang."} /></p>
          </div>
        </div>
      </section>

      {pendingOrder && (
        <section className="rounded-2xl border border-violet-200 bg-violet-50/70 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-sm font-extrabold text-violet-950">{pendingOrder.provider === 'DEMO' ? 'Test buyurtmasi yaratildi' : `${pendingOrder.provider} to‘lovi kutilmoqda`}</div>
              <div className="mt-1 text-xs text-violet-800"><Tx text={"Buyurtma:"} /> {' '}{pendingOrder.orderNumber} <Tx text={"· Muddati:"} /> {' '}{dateTime(pendingOrder.expiresAt)}</div>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-900">{pendingOrder.provider === 'DEMO' ? 'Haqiqiy to‘lov emas' : 'To‘lov provayderida kutilmoqda'}</span>
          </div>
          <div className="mt-4 grid gap-2 text-xs text-violet-900 sm:grid-cols-4">
            <div><Tx text={"Tarif:"} /> {' '}<b>{pendingOrder.planName}</b></div>
            <div><Tx text={"Chegirma:"} /> {' '}<b>{pendingOrder.discountPercent}<Tx text={"%"} /></b></div>
            <div><Tx text={pendingOrder.provider === 'DEMO' ? 'Test summasi:' : 'To‘lov summasi:'} /> {' '}<b>{money(pendingOrder.payableAmount)}</b></div>
            <div><Tx text={"Usul:"} /> {' '}<b>{pendingOrder.provider}</b></div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {pendingOrder.provider === 'DEMO' ? (
              <button type="button" disabled={busy || hasActiveSubscription} onClick={() => void handleCompleteDemo()} className="rounded-xl bg-violet-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">{hasActiveSubscription ? 'Faol obuna sababli to‘lov bloklangan' : 'Test to‘lovni tasdiqlash'}</button>
            ) : (
              <button type="button" disabled={busy || !pendingOrder.checkoutUrl} onClick={handleContinuePayment} className="rounded-xl bg-violet-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">To‘lovni davom ettirish</button>
            )}
            {pendingOrder.provider === 'DEMO' && <button type="button" disabled={busy} onClick={() => void handleCancel()} className="rounded-xl border border-violet-200 bg-white px-4 py-2.5 text-xs font-bold text-violet-800 hover:bg-violet-100 disabled:opacity-50"><Tx text={"Buyurtmani bekor qilish"} /></button>}
            <button type="button" disabled={busy} onClick={() => void reload(true)} className="rounded-xl border border-violet-200 bg-white px-4 py-2.5 text-xs font-bold text-violet-800 hover:bg-violet-100 disabled:opacity-50">Holatni tekshirish</button>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-extrabold text-slate-900"><Tx text={"Obuna va to‘lovlar tarixi"} /></h3><p className="mt-0.5 text-[11px] text-slate-500"><Tx text={"Oxirgi 50 ta buyurtma"} /></p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">{overview.orders.length} <Tx text={"ta"} /></span></div>
        {paidOrders.length > 0 && (
          <div className="grid gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-semibold text-slate-500"><Tx text={"Oxirgi 50 buyurtmadagi muvaffaqiyatli to‘lovlar"} /></div>
              <div className="mt-1 text-xl font-black tabular-nums text-slate-900">{paidOrders.length}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-semibold text-slate-500"><Tx text={"Oxirgi 50 buyurtmada jami to‘langan"} /></div>
              <div className="mt-1 text-xl font-black tabular-nums text-slate-900">{money(paidAmountInHistory)}</div>
            </div>
          </div>
        )}
        {overview.orders.length === 0 ? <div className="p-8 text-center"><CreditCard className="mx-auto h-7 w-7 text-slate-300" /><div className="mt-2 text-sm font-semibold text-slate-700"><Tx text={"Hozircha buyurtmalar yo‘q"} /></div><p className="mt-1 text-xs text-slate-400"><Tx text={"Tarif tanlab buyurtma yaratganingizdan keyin tarix shu yerda chiqadi."} /></p></div> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3"><Tx text={"Buyurtma"} /></th><th className="px-5 py-3"><Tx text={"Tarif"} /></th><th className="px-5 py-3"><Tx text={"Summa"} /></th><th className="px-5 py-3"><Tx text={"To‘lov usuli"} /></th><th className="px-5 py-3"><Tx text={"To‘lov / buyurtma sanasi"} /></th><th className="px-5 py-3"><Tx text={"Holat"} /></th></tr></thead><tbody className="divide-y divide-slate-100">{overview.orders.map((order) => <tr key={order.id}><td className="px-5 py-3.5 font-semibold text-slate-800">{order.orderNumber}</td><td className="px-5 py-3.5 text-slate-600">{order.planName} <Tx text={"·"} /> {' '}{order.cycle === 'YEARLY' ? 'Yillik' : 'Oylik'}</td><td className="px-5 py-3.5 font-bold text-slate-900">{money(order.payableAmount)}{order.discountPercent > 0 && <span className="ml-1 text-[10px] font-semibold text-emerald-700"><Tx text={"−"} />{order.discountPercent}<Tx text={"%"} /></span>}</td><td className="px-5 py-3.5 text-slate-600">{order.provider === 'DEMO' ? 'Test' : order.provider}</td><td className="px-5 py-3.5 text-slate-500">{dateTime(order.paidAt ?? order.createdAt)}</td><td className="px-5 py-3.5"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${order.status === 'PAID' ? 'bg-emerald-50 text-emerald-700' : order.status === 'PENDING' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{order.status === 'PAID' ? <CheckCircle2 className="h-3 w-3" /> : order.status === 'PENDING' ? <CalendarClock className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}{statusLabel[order.status]}</span></td></tr>)}</tbody></table></div>
        )}
      </section>

      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[11px] leading-relaxed text-slate-500">Click va Payme faqat merchant rekvizitlari serverda sozlanib, provayder hisoblari tasdiqlangandan keyin yoqiladi. Obuna provayderning server callbacki tasdiqlaganidan keyingina faollashadi. Avtomatik kartadan yechish va obunani avtomatik yangilash hozircha o‘chiq.</div>
    </div>
  );
};
