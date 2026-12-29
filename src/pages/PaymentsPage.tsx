import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { formatMoney } from '../services/money';
import {
  AlertCircle,
  AlertTriangle,
  Filter,
  ArrowDownLeft,
  Banknote,
  CalendarDays,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import {
  createPayment,
  fetchPaymentDebts,
  fetchPaymentGroups,
  fetchPaymentOptions,
  fetchPayments,
  fetchPaymentSummary,
  type PaymentDebtItem,
  type PaymentGroupOption,
  type PaymentItem,
  type PaymentMethod,
  type PaymentStudentOption,
  type PaymentSummary,
} from '../services/payments';
import { StyledSelect } from '../components/StyledSelect';
import { AppSelect } from '../components/AppSelect';

const METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'CASH', label: 'Naqd pul' },
  { value: 'CARD', label: 'Bank kartasi' },
  { value: 'BANK_TRANSFER', label: 'Bank o‘tkazmasi' },
  { value: 'PAYME', label: 'Payme' },
  { value: 'CLICK', label: 'Click' },
  { value: 'UZUM', label: 'Uzum' },
  { value: 'OTHER', label: 'Boshqa' },
];

const METHOD_LABELS: Record<PaymentMethod, string> = Object.fromEntries(
  METHOD_OPTIONS.map((option) => [option.value, option.label]),
) as Record<PaymentMethod, string>;

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}



function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(getActiveIntlLocale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Tashkent',
  }).format(date);
}

function StatusPill({ status }: { status: PaymentItem['status'] | PaymentDebtItem['status'] }) {
  const styles: Record<string, string> = {
    PAID: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    PARTIALLY_PAID: 'bg-amber-50 text-amber-700 ring-amber-200',
    UNPAID: 'bg-rose-50 text-rose-700 ring-rose-200',
    UNPRICED: 'bg-slate-100 text-slate-600 ring-slate-200',
    PENDING: 'bg-slate-100 text-slate-600 ring-slate-200',
    REFUNDED: 'bg-violet-50 text-violet-700 ring-violet-200',
    FAILED: 'bg-rose-50 text-rose-700 ring-rose-200',
  };
  const labels: Record<string, string> = {
    PAID: 'To‘langan',
    PARTIALLY_PAID: 'Qisman',
    UNPAID: 'To‘lanmagan',
    UNPRICED: 'Narx belgilanmagan',
    PENDING: 'Kutilmoqda',
    REFUNDED: 'Qaytarilgan',
    FAILED: 'Bekor bo‘lgan',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset ${styles[status] || styles.PENDING}`}>
      {labels[status] || status}
    </span>
  );
}

function SummaryCard({
  title,
  value,
  detail,
  icon,
  tone,
}: {
  title: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  tone: 'emerald' | 'blue' | 'amber' | 'slate' | 'rose';
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
    blue: 'bg-blue-50 text-blue-700',
    amber: 'bg-amber-50 text-amber-700',
    slate: 'bg-slate-100 text-slate-700',
    rose: 'bg-rose-50 text-rose-700',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500">{title}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</span>
      </div>
      <div className="mt-3 min-w-0 break-words text-base font-bold leading-tight tracking-tight text-slate-950 sm:text-lg xl:text-xl [overflow-wrap:anywhere]">{value}</div>
      <div className="mt-1 text-[11px] text-slate-400">{detail}</div>
    </div>
  );
}

export const PaymentsPage: React.FC = () => {
  const [month, setMonth] = useState(currentMonth);
  const [search, setSearch] = useState('');
  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [debts, setDebts] = useState<PaymentDebtItem[]>([]);
  const [students, setStudents] = useState<PaymentStudentOption[]>([]);
  const [groups, setGroups] = useState<PaymentGroupOption[]>([]);
  const [groupFilter, setGroupFilter] = useState('');
  const [debtStatusFilter, setDebtStatusFilter] = useState<'ALL' | 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'UNPRICED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentItem | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [draft, setDraft] = useState({
    studentId: '',
    enrollmentId: '',
    amount: '',
    method: 'CASH' as PaymentMethod,
    externalRef: '',
    note: '',
  });

  useEffect(() => {
    let cancelled = false;
    fetchPaymentGroups()
      .then((items) => {
        if (!cancelled) setGroups(Array.isArray(items) ? items : []);
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Guruhlar ro‘yxatini yuklab bo‘lmadi.');
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setOptionsLoading(true);
    fetchPaymentOptions(groupFilter)
      .then((items) => {
        if (cancelled) return;
        const studentItems = Array.isArray(items) ? items : [];
        setStudents(studentItems);
        setDraft((current) => {
          const existingStudent = studentItems.find((student) => student.id === current.studentId);
          const existingEnrollment = existingStudent?.enrollments.find((enrollment) => enrollment.id === current.enrollmentId);
          if (existingStudent && existingEnrollment) return current;
          const nextStudent = existingStudent ?? studentItems.find((student) => student.enrollments.length > 0);
          return {
            ...current,
            studentId: nextStudent?.id ?? '',
            enrollmentId: nextStudent?.enrollments[0]?.id ?? '',
            amount: '',
          };
        });
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'O‘quvchilarni yuklab bo‘lmadi.');
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });
    return () => { cancelled = true; };
  }, [groupFilter]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchPaymentSummary(month, groupFilter),
      fetchPayments(month, search, groupFilter),
      fetchPaymentDebts(month, '', groupFilter),
    ])
      .then(([latestSummary, latestPayments, latestDebts]) => {
        if (cancelled) return;
        setSummary(latestSummary);
        setPayments(latestPayments);
        setDebts(latestDebts);
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Moliya ma’lumotlarini yuklab bo‘lmadi.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [month, search, groupFilter, refreshKey]);

  const currency = summary?.currency || 'UZS';
  const paymentStudents = useMemo(
    () => students.filter((student) => student.enrollments.some((enrollment) => !groupFilter || enrollment.group?.id === groupFilter)),
    [students, groupFilter],
  );
  const selectedStudent = paymentStudents.find((student) => student.id === draft.studentId) ?? null;
  const selectedEnrollment = selectedStudent?.enrollments.find((item) => item.id === draft.enrollmentId && (!groupFilter || item.group?.id === groupFilter)) ?? null;
  const selectedDebt = debts.find((item) => item.enrollmentId === selectedEnrollment?.id) ?? null;
  const debtTotal = useMemo(() => debts.filter((item) => item.currency === currency).reduce((sum, item) => sum + item.remaining, 0), [debts, currency]);
  const debtTotalsByCurrency = useMemo(() => debts.reduce<Record<string, number>>((totals, item) => { totals[item.currency] = (totals[item.currency] ?? 0) + item.remaining; return totals; }, {}), [debts]);
  const visibleDebts = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return debts.filter((item) => {
      const searchable = `${item.student.fullName} ${item.student.phone} ${item.course.name} ${item.group?.name ?? ''}`.toLocaleLowerCase();
      return (!normalized || searchable.includes(normalized)) && (debtStatusFilter === 'ALL' || item.status === debtStatusFilter);
    });
  }, [debts, search, debtStatusFilter]);
  const paymentAmount = Number(draft.amount);
  const paymentBlockReason = month !== currentMonth()
    ? 'Yangi to‘lov faqat joriy oy uchun qabul qilinadi. Hisobot oyini joriy oyga qaytaring.'
    : !draft.studentId
      ? 'Avval faol o‘quvchini tanlang.'
    : !selectedEnrollment
      ? 'Ushbu o‘quvchiga tanlangan guruh bo‘yicha faol kurs yozuvi topilmadi.'
      : selectedEnrollment.monthlyFee <= 0
        ? 'Bu kurs uchun oylik to‘lov belgilanmagan. Guruhlar bo‘limidan kurs narxini kiriting.'
        : !selectedDebt
          ? 'Qarzdorlik ma’lumoti yuklanmadi. Yangilash tugmasini bosing.'
          : selectedDebt.remaining <= 0
            ? 'Oldingi oylar va joriy oy bo‘yicha qarz qolmagan. Yangi to‘lov kiritish mumkin emas.'
            : !draft.amount || !Number.isFinite(paymentAmount) || paymentAmount <= 0
              ? 'To‘lov summasini kiriting.'
              : paymentAmount > selectedDebt.remaining
                ? `Kiritilgan summa qolgan qarzdan oshib ketdi. Eng ko‘p: ${formatMoney(selectedDebt.remaining, selectedDebt.currency)}.`
                : null;
  const canSubmitPayment = Boolean(
    month === currentMonth() && !saving && !optionsLoading && selectedEnrollment && selectedDebt && selectedEnrollment.monthlyFee > 0 &&
    selectedDebt.remaining > 0 && Number.isFinite(paymentAmount) && paymentAmount > 0 && paymentAmount <= selectedDebt.remaining,
  );

  const handleStudentChange = (studentId: string) => {
    const nextStudent = students.find((student) => student.id === studentId);
    const firstMatchingEnrollment = nextStudent?.enrollments.find((item) => !groupFilter || item.group?.id === groupFilter);
    setDraft((current) => ({
      ...current,
      studentId,
      enrollmentId: firstMatchingEnrollment?.id ?? '',
      amount: '',
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(draft.amount);
    if (!canSubmitPayment) {
      setError(paymentBlockReason ?? 'To‘lovni kiritish shartlari bajarilmagan.');
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await createPayment({
        studentId: draft.studentId,
        enrollmentId: draft.enrollmentId,
        amount,
        method: draft.method,
        externalRef: draft.externalRef.trim(),
        note: draft.note.trim(),
      });
      setModalOpen(false);
      setMonth(currentMonth());
      setDraft((current) => ({ ...current, amount: '', externalRef: '', note: '' }));
      setSuccess('To‘lov muvaffaqiyatli saqlandi.');
      setRefreshKey((key) => key + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'To‘lovni saqlashda xatolik yuz berdi.');
    } finally {
      setSaving(false);
    }
  };

  const refresh = () => setRefreshKey((key) => key + 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-950"><Tx text={"To‘lovlar va moliya"} /></h2>
          <p className="mt-1 text-xs text-slate-500"><Tx text={"O‘quvchilar to‘lovlari, oylik tushum va qarzdorlik nazorati"} /></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-600">
            <CalendarDays className="h-4 w-4 text-slate-400" />
            <input aria-label={translateStaticText("Hisobot oyi")} type="month" max={currentMonth()} value={month} onChange={(event) => setMonth(event.target.value)} className="min-w-0 bg-transparent text-xs font-semibold outline-none" />
          </label>
          <button onClick={refresh} disabled={loading} className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> <Tx text={"Yangilash"} /> {' '}</button>
          <button onClick={() => setModalOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-4 text-xs font-bold text-white shadow-sm hover:bg-slate-800">
            <Plus className="h-4 w-4" /> <Tx text={"To‘lov kiritish"} /> {' '}</button>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-[minmax(0,1fr)_280px] sm:items-center sm:p-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Filter className="h-4 w-4" /></span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-800"><Tx text={"Guruh bo‘yicha saralash"} /></div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400"><Tx text={"Tanlangan guruh bo‘yicha tushumlar, kutilayotgan to‘lov va qarzdorlikni ko‘ring."} /></p>
          </div>
        </div>
        <StyledSelect
          ariaLabel="Guruh bo‘yicha moliya filtri"
          value={groupFilter}
          onChange={setGroupFilter}
          className="h-11"
          options={[
            { value: '', label: 'Barcha guruhlar' },
            ...groups.map((group) => ({ value: group.id, label: `${group.name} · ${group.course.name}${group.isActive ? '' : ' · Nofaol'}` })),
          ]}
        />
      </section>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{translateStaticText(error)}</span>
          <button onClick={() => setError(null)} className="ml-auto text-rose-500" aria-label={translateStaticText("Xabarni yopish")}><X className="h-4 w-4" /></button>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> {translateStaticText(success)}
          <button onClick={() => setSuccess(null)} className="ml-auto text-emerald-600" aria-label={translateStaticText("Xabarni yopish")}><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard title={translateStaticText("Bugungi tushum")} value={formatMoney(summary?.todayReceived ?? 0, currency)} detail="Bugun qabul qilingan mablag‘" icon={<ArrowDownLeft className="h-4 w-4" />} tone="emerald" />
        <SummaryCard title={translateStaticText("Oylik tushum")} value={formatMoney(summary?.monthReceived ?? 0, currency)} detail={`${month} oyidagi to‘lovlar`} icon={<Wallet className="h-4 w-4" />} tone="blue" />
        <SummaryCard title={translateStaticText("Kutilayotgan to‘lov")} value={formatMoney(summary?.expectedMonthly ?? 0, currency)} detail={`${summary?.activeEnrollments ?? 0} ta faol yozuv · ${summary?.unpricedEnrollments ?? 0} ta narxi yo‘q`} icon={<CalendarDays className="h-4 w-4" />} tone="slate" />
        <SummaryCard title={translateStaticText("Qarzdorlik")} value={formatMoney(summary?.outstanding ?? debtTotal, currency)} detail="Oldingi oylar qarzi ham qo‘shilgan" icon={<Clock3 className="h-4 w-4" />} tone="rose" />
        <SummaryCard title={translateStaticText("Jami tushum")} value={formatMoney(summary?.lifetimeReceived ?? 0, currency)} detail="Barcha saqlangan to‘lovlar" icon={<Banknote className="h-4 w-4" />} tone="amber" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900"><Tx text={"To‘lovlar tarixi"} /></h3>
            <p className="mt-1 text-[11px] text-slate-400"><Tx text={"Tanlangan oyda qabul qilingan to‘lovlar"} /></p>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={translateStaticText("O‘quvchi yoki telefon...")} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none transition focus:border-slate-400 focus:bg-white" />
          </div>
        </div>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"Ma’lumotlar yuklanmoqda..."} /></div>
        ) : payments.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><Wallet className="h-5 w-5" /></div>
            <div className="mt-3 text-sm font-semibold text-slate-700"><Tx text={"To‘lovlar topilmadi"} /></div>
            <div className="mt-1 max-w-sm text-xs text-slate-400"><Tx text={"Tanlangan oy uchun hali to‘lov kiritilmagan yoki qidiruv natija bermadi."} /></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[910px] text-left">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-bold"><Tx text={"O‘quvchi"} /></th>
                  <th className="px-4 py-3 font-bold"><Tx text={"Kurs / guruh"} /></th>
                  <th className="px-4 py-3 font-bold"><Tx text={"Sana"} /></th>
                  <th className="px-4 py-3 font-bold"><Tx text={"Usul"} /></th>
                  <th className="px-4 py-3 text-right font-bold"><Tx text={"Summa"} /></th>
                  <th className="px-4 py-3 font-bold"><Tx text={"Holat"} /></th>
                  <th className="px-4 py-3 font-bold"><Tx text={"Qabul qildi"} /></th>
                  <th className="px-4 py-3 text-right font-bold"><Tx text={"Chek"} /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((payment) => (
                  <tr key={payment.id} className="text-xs hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{payment.student.fullName}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{payment.student.phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-700">{payment.enrollment?.course.name ?? 'Umumiy to‘lov'}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{payment.enrollment?.group?.name ?? 'Guruh biriktirilmagan'}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDate(payment.paidAt)}</td>
                    <td className="px-4 py-3 text-slate-600"><Tx text={METHOD_LABELS[payment.method]} /></td>
                    <td className="max-w-[170px] break-words px-4 py-3 text-right text-[11px] font-bold tabular-nums text-slate-900 [overflow-wrap:anywhere]">{formatMoney(payment.amount, payment.currency)}</td>
                    <td className="px-4 py-3"><StatusPill status={payment.status} /></td>
                    <td className="px-4 py-3 text-slate-500">{payment.receivedBy?.fullName ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setSelectedReceipt(payment)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100">
                        <Printer className="h-3.5 w-3.5" /> <Tx text={"Chek"} /> {' '}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-slate-100 px-4 py-3 text-[10px] text-slate-400"><Tx text={"Ko‘rsatilgan yozuvlar:"} /> {' '}{payments.length} <Tx text={"/"} /> {' '}{summary?.paymentCount ?? payments.length}</div>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900"><Tx text={"Oylik qarzdorlik"} /></h3>
            <p className="mt-1 text-[11px] text-slate-400"><Tx text={"O‘quvchi qo‘shilgan oydan tanlangan oygacha hisoblangan to‘lovlar. Oldingi oylardan qolgan qarz ham jami qoldiqqa qo‘shiladi."} /></p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-rose-600"><Tx text={"Jami:"} /> {' '}{Object.entries(debtTotalsByCurrency).length ? Object.entries(debtTotalsByCurrency).map(([code, total]) => formatMoney(total, code)).join(' · ') : formatMoney(0, currency)}</div>
            <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
              {([['ALL', 'Barchasi'], ['UNPAID', 'Qarzdor'], ['PARTIALLY_PAID', 'Qisman'], ['PAID', 'To‘langan'], ['UNPRICED', 'Narx yo‘q']] as const).map(([value, label]) => (
                <button key={value} type="button" onClick={() => setDebtStatusFilter(value)} className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition ${debtStatusFilter === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}><Tx text={label} /></button>
              ))}
            </div>
          </div>
        </div>
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400"><Tx text={"Qarzdorlik hisoblanmoqda..."} /></div>
        ) : visibleDebts.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400"><Tx text={"Tanlangan filtr bo‘yicha o‘quv yozuvlari topilmadi."} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-bold"><Tx text={"O‘quvchi"} /></th>
                  <th className="px-4 py-3 font-bold"><Tx text={"Kurs / guruh"} /></th>
                  <th className="px-4 py-3 text-right font-bold"><Tx text={"Oylik / oylar"} /></th>
                  <th className="px-4 py-3 text-right font-bold"><Tx text={"Oldingi qarz"} /></th>
                  <th className="px-4 py-3 text-right font-bold"><Tx text={"Jami to‘langan"} /></th>
                  <th className="px-4 py-3 text-right font-bold"><Tx text={"Umumiy qarz"} /></th>
                  <th className="px-4 py-3 font-bold"><Tx text={"Holat"} /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleDebts.map((debt) => (
                  <tr key={debt.enrollmentId} className="text-xs hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{debt.student.fullName}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{debt.student.phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-700">{debt.course.name}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{debt.group?.name ?? 'Guruhsiz'}</div>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      <div className="font-semibold">{formatMoney(debt.monthlyFee, debt.currency || currency)}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">{debt.monthsCharged} <Tx text={"oy · jami"} /> {' '}{formatMoney(debt.expected, debt.currency || currency)}</div>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-amber-700">{formatMoney(debt.carriedForward, debt.currency || currency)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                      <div>{formatMoney(debt.paid, debt.currency || currency)}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400"><Tx text={"Tanlangan oy:"} /> {' '}{formatMoney(debt.paidThisMonth, debt.currency || currency)}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">{formatMoney(debt.remaining, debt.currency || currency)}</td>
                    <td className="px-4 py-3"><StatusPill status={debt.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedReceipt && (
        <div className="payment-receipt-overlay fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="payment-receipt-print my-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-dashed border-slate-300 pb-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400"><Tx text={"EduFlow AI"} /></div>
                <h3 className="mt-1 text-lg font-extrabold text-slate-950"><Tx text={"TO‘LOV CHEKI"} /></h3>
                <div className="mt-1 text-[10px] text-slate-400"><Tx text={"To‘lov qabul qilinganini tasdiqlovchi hujjat"} /></div>
              </div>
              <div className="no-print flex gap-1">
                <button onClick={() => window.print()} className="flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-[10px] font-bold text-white hover:bg-slate-800"><Printer className="h-3.5 w-3.5" /> <Tx text={"Chop etish"} /></button>
                <button onClick={() => setSelectedReceipt(null)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50" aria-label={translateStaticText("Chekni yopish")}><X className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="space-y-3 py-4 text-xs">
              <div className="flex justify-between gap-4"><span className="text-slate-400"><Tx text={"Chek ID"} /></span><span className="font-mono text-[10px] text-slate-700">{selectedReceipt.id}</span></div>
              <div className="flex justify-between gap-4"><span className="text-slate-400"><Tx text={"Sana"} /></span><span className="font-semibold text-slate-800">{formatDate(selectedReceipt.paidAt)}</span></div>
              <div className="flex justify-between gap-4"><span className="text-slate-400"><Tx text={"O‘quvchi"} /></span><span className="text-right font-semibold text-slate-800">{selectedReceipt.student.fullName}</span></div>
              <div className="flex justify-between gap-4"><span className="text-slate-400"><Tx text={"Telefon"} /></span><span className="font-semibold text-slate-800">{selectedReceipt.student.phone}</span></div>
              <div className="flex justify-between gap-4"><span className="text-slate-400"><Tx text={"Kurs"} /></span><span className="text-right font-semibold text-slate-800">{selectedReceipt.enrollment?.course.name ?? 'Umumiy to‘lov'}</span></div>
              <div className="flex justify-between gap-4"><span className="text-slate-400"><Tx text={"Guruh"} /></span><span className="text-right font-semibold text-slate-800">{selectedReceipt.enrollment?.group?.name ?? '—'}</span></div>
              <div className="flex justify-between gap-4"><span className="text-slate-400"><Tx text={"To‘lov usuli"} /></span><span className="font-semibold text-slate-800"><Tx text={METHOD_LABELS[selectedReceipt.method]} /></span></div>
              {selectedReceipt.externalRef && <div className="flex justify-between gap-4"><span className="text-slate-400"><Tx text={"Tranzaksiya ID"} /></span><span className="font-mono text-[10px] text-slate-700">{selectedReceipt.externalRef}</span></div>}
              <div className="flex justify-between gap-4 border-t border-dashed border-slate-300 pt-4"><span className="font-bold text-slate-600"><Tx text={"Qabul qilingan summa"} /></span><span className="max-w-[60%] break-words text-right text-base font-extrabold tabular-nums text-slate-950 [overflow-wrap:anywhere]">{formatMoney(selectedReceipt.amount, selectedReceipt.currency)}</span></div>
              <div className="flex justify-between gap-4"><span className="text-slate-400"><Tx text={"Holat"} /></span><StatusPill status={selectedReceipt.status} /></div>
              {selectedReceipt.note && <div className="rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600"><strong><Tx text={"Izoh:"} /></strong> {selectedReceipt.note}</div>}
              <div className="border-t border-dashed border-slate-300 pt-4 text-center text-[10px] text-slate-400"><Tx text={"Qabul qildi:"} /> {' '}{selectedReceipt.receivedBy?.fullName ?? '—'} <Tx text={"· EduFlow AI"} /></div>
            </div>
            <div className="no-print flex justify-end"><button onClick={() => setSelectedReceipt(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Tx text={"Yopish"} /></button></div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-950"><Tx text={"Yangi to‘lov"} /></h3>
                <p className="mt-1 text-[11px] text-slate-400"><Tx text={"Qabul qilingan mablag‘ni moliya tarixiga yozish"} /></p>
              </div>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label={translateStaticText("Yopish")}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {optionsLoading ? (
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"O‘quvchilar yuklanmoqda..."} /></div>
              ) : paymentStudents.length === 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><Tx text={"Tanlangan guruhda faol kurs yozuvi bo‘lgan o‘quvchi topilmadi. Avval guruhga o‘quvchi biriktiring."} /></div>
              ) : (
                <>
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold text-slate-600"><Tx text={"O‘quvchi *"} /></label>
                    <AppSelect required value={paymentStudents.some((student) => student.id === draft.studentId) ? draft.studentId : ''} onChange={(event) => handleStudentChange(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-slate-400">
                      <option value="">O‘quvchini tanlang</option>
                      {paymentStudents.map((student) => <option key={student.id} value={student.id}>{student.fullName} · {student.phone}</option>)}
                    </AppSelect>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold text-slate-600"><Tx text={"Kurs / guruh *"} /></label>
                    <AppSelect required value={selectedEnrollment?.id ?? ''} onChange={(event) => setDraft((current) => ({ ...current, enrollmentId: event.target.value, amount: '' }))} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-slate-400">
                      <option value="">Kurs yoki guruhni tanlang</option>
                      {selectedStudent?.enrollments.filter((enrollment) => !groupFilter || enrollment.group?.id === groupFilter).map((enrollment) => (
                        <option key={enrollment.id} value={enrollment.id}>{enrollment.course.name} · {enrollment.group?.name ?? 'Guruhsiz'} · {formatMoney(enrollment.monthlyFee, enrollment.currency || currency)}/oy</option>
                      ))}
                    </AppSelect>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[11px] font-bold text-slate-600"><Tx text={"To‘lov summasi *"} /></label>
                      <input required min="1" max={selectedDebt?.remaining ?? undefined} step="1" type="number" inputMode="numeric" disabled={month !== currentMonth() || !selectedDebt || selectedDebt.remaining <= 0 || selectedEnrollment?.monthlyFee === 0} value={draft.amount} onChange={(event) => setDraft((current) => ({ ...current, amount: event.target.value }))} placeholder={translateStaticText("Masalan: 500000")} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400" />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-bold text-slate-600"><Tx text={"To‘lov usuli *"} /></label>
                      <AppSelect value={draft.method} onChange={(event) => setDraft((current) => ({ ...current, method: event.target.value as PaymentMethod }))} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-slate-400">
                        {METHOD_OPTIONS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
                      </AppSelect>
                    </div>
                  </div>
                  {selectedEnrollment && selectedDebt && selectedEnrollment.monthlyFee > 0 && selectedDebt.remaining > 0 && (
                    <div className="grid grid-cols-3 gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-[10px]">
                      <div><div className="text-blue-600"><Tx text={"Oylik narx"} /></div><div className="mt-1 break-words font-bold text-blue-950">{formatMoney(selectedDebt.expected, selectedDebt.currency || currency)}</div></div>
                      <div><div className="text-blue-600"><Tx text={"To‘langan"} /></div><div className="mt-1 break-words font-bold text-emerald-700">{formatMoney(selectedDebt.paid, selectedDebt.currency || currency)}</div></div>
                      <div><div className="text-blue-600"><Tx text={"Qolgan qarz"} /></div><div className="mt-1 break-words font-bold text-rose-700">{formatMoney(selectedDebt.remaining, selectedDebt.currency)}</div></div>
                    </div>
                  )}
                  {paymentBlockReason && (
                    <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-900">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{paymentBlockReason}</span>
                    </div>
                  )}
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold text-slate-600"><Tx text={"Tranzaksiya raqami (ixtiyoriy)"} /></label>
                    <input value={draft.externalRef} onChange={(event) => setDraft((current) => ({ ...current, externalRef: event.target.value }))} placeholder={translateStaticText("Chek yoki tranzaksiya ID")} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-slate-400" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold text-slate-600"><Tx text={"Izoh (ixtiyoriy)"} /></label>
                    <textarea rows={2} value={draft.note} onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))} placeholder={translateStaticText("To‘lov haqida qo‘shimcha ma’lumot...")} className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-slate-400" />
                  </div>
                </>
              )}
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setModalOpen(false)} className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Tx text={"Bekor qilish"} /></button>
                <button type="submit" disabled={!canSubmitPayment} title={paymentBlockReason ?? 'To‘lovni saqlash'} className="flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-4 text-xs font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">
                  {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} <Tx text={"Saqlash"} /> {' '}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
