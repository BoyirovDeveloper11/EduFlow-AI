import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { formatMoney } from '../services/money';
import {
  AlertCircle,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  LoaderCircle,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { AppSelect } from '../components/AppSelect';
import { confirmModal } from '../components/AppModalProvider';
import {
  createExpense,
  deleteExpense,
  fetchExpenseOverview,
  fetchBranchFinancialComparison,
  stopRecurringExpense,
  updateExpense,
  type ExpenseCategory,
  type ExpenseInput,
  type BranchFinancialComparison,
  type ExpenseItem,
  type ExpenseOverview,
  type ExpensePaymentMethod,
} from '../services/expenses';

const CATEGORY_OPTIONS: Array<{ value: ExpenseCategory; label: string }> = [
  { value: 'RENT', label: 'Ijara haqi' },
  { value: 'SALARIES', label: 'Maoshlar' },
  { value: 'MARKETING', label: 'Marketing va reklama' },
  { value: 'UTILITIES', label: 'Kommunal va internet' },
  { value: 'EQUIPMENT', label: 'Jihozlar' },
  { value: 'SUPPLIES', label: 'Materiallar va ofis' },
  { value: 'TAXES', label: 'Soliqlar va majburiy to‘lovlar' },
  { value: 'TRANSPORT', label: 'Transport' },
  { value: 'OTHER', label: 'Boshqa' },
];

const METHOD_OPTIONS: Array<{ value: ExpensePaymentMethod; label: string }> = [
  { value: 'CASH', label: 'Naqd pul' },
  { value: 'CARD', label: 'Bank kartasi' },
  { value: 'BANK_TRANSFER', label: 'Bank o‘tkazmasi' },
  { value: 'OTHER', label: 'Boshqa' },
];

function dateInTashkent(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function initialRange() {
  const today = dateInTashkent(new Date());
  return { from: `${today.slice(0, 7)}-01`, to: today };
}



function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return '—';
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { day: '2-digit', month: 'short', year: 'numeric' })
    .format(new Date(year, month - 1, day));
}

function categoryLabel(category: ExpenseCategory) {
  return CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? 'Boshqa';
}

function methodLabel(method: ExpensePaymentMethod) {
  return METHOD_OPTIONS.find((option) => option.value === method)?.label ?? 'Boshqa';
}

interface ExpenseFormState {
  category: ExpenseCategory;
  description: string;
  vendor: string;
  amount: string;
  method: ExpensePaymentMethod;
  spentAt: string;
  note: string;
  repeatMonthly: boolean;
}

function emptyForm(): ExpenseFormState {
  return {
    category: 'OTHER', description: '', vendor: '', amount: '',
    method: 'CASH', spentAt: dateInTashkent(new Date()), note: '', repeatMonthly: false,
  };
}

function SummaryCard({
  title, value, detail, icon, tone,
}: {
  title: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  tone: 'emerald' | 'blue' | 'rose' | 'violet';
}) {
  const toneClasses = {
    emerald: 'bg-emerald-50 text-emerald-700',
    blue: 'bg-blue-50 text-blue-700',
    rose: 'bg-rose-50 text-rose-700',
    violet: 'bg-violet-50 text-violet-700',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm min-w-0">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500">{title}</span>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${toneClasses[tone]}`}>{icon}</span>
      </div>
      <div className="mt-3 break-words text-lg font-bold tracking-tight text-slate-950 [overflow-wrap:anywhere]">{value}</div>
      <div className="mt-1 text-[11px] text-slate-400">{detail}</div>
    </div>
  );
}

export const ExpensesPage: React.FC = () => {
  const [dateRange] = useState(initialRange);
  const [from, setFrom] = useState(dateRange.from);
  const [to, setTo] = useState(dateRange.to);
  const [category, setCategory] = useState<ExpenseCategory | ''>('');
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshToken, setRefreshToken] = useState(0);
  const [overview, setOverview] = useState<ExpenseOverview | null>(null);
  const [branchComparison, setBranchComparison] = useState<BranchFinancialComparison | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [form, setForm] = useState<ExpenseFormState>(emptyForm);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [stoppingRuleId, setStoppingRuleId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setPageError(null);
    Promise.all([
      fetchExpenseOverview({ from, to, q: search, category, page, limit: 50 }),
      fetchBranchFinancialComparison(from, to),
    ])
      .then(([data, comparison]) => { if (!cancelled) { setOverview(data); setBranchComparison(comparison); } })
      .catch((error) => {
        if (!cancelled) setPageError(error instanceof Error ? error.message : 'Xarajatlar yuklanmadi.');
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [from, to, search, category, page, refreshToken]);

  const maxCategoryAmount = useMemo(
    () => Math.max(1, ...(overview?.categories.map((item) => item.amount) ?? [])),
    [overview?.categories],
  );

  const openCreateModal = () => {
    setEditingExpense(null);
    setForm(emptyForm());
    setActionMessage(null);
    setModalOpen(true);
  };

  const openEditModal = (item: ExpenseItem) => {
    setEditingExpense(item);
    setForm({
      category: item.category,
      description: item.description,
      vendor: item.vendor ?? '',
      amount: String(item.amount),
      method: item.method,
      spentAt: item.spentDate,
      note: item.note ?? '',
      repeatMonthly: false,
    });
    setActionMessage(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setPageError(null);
    const payload: ExpenseInput = {
      category: form.category,
      description: form.description.trim(),
      vendor: form.vendor.trim(),
      amount: Number(form.amount),
      method: form.method,
      spentAt: form.spentAt,
      note: form.note.trim(),
      repeatMonthly: editingExpense ? false : form.repeatMonthly,
    };
    try {
      if (editingExpense) {
        await updateExpense(editingExpense.id, payload);
        setActionMessage('Xarajat ma’lumotlari yangilandi.');
      } else {
        await createExpense(payload);
        setActionMessage('Yangi xarajat saqlandi.');
      }
      setModalOpen(false);
      setPage(1);
      setRefreshToken((value) => value + 1);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Xarajatni saqlashda xatolik yuz berdi.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStopRecurring = async (id: string, description: string) => {
    const confirmed = await confirmModal(`“${description}” uchun keyingi oylik xarajatlar avtomatik yaratilishini to‘xtatasizmi? Oldingi yozuvlar saqlanadi.`);
    if (!confirmed) return;
    setStoppingRuleId(id);
    setPageError(null);
    try {
      await stopRecurringExpense(id);
      setActionMessage('Takrorlanuvchi xarajat to‘xtatildi. Oldingi yozuvlar saqlandi.');
      setRefreshToken((value) => value + 1);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Takrorlanuvchi xarajatni to‘xtatib bo‘lmadi.');
    } finally {
      setStoppingRuleId(null);
    }
  };

  const handleDelete = async (item: ExpenseItem) => {
    const confirmed = await confirmModal(item.recurringRuleId ? `“${item.description}” xarajatining faqat ushbu oy yozuvini o‘chirasizmi? Oylik qoida davom etadi.` : `“${item.description}” xarajatini o‘chirishni tasdiqlaysizmi?`);
    if (!confirmed) return;
    setDeletingId(item.id);
    setPageError(null);
    try {
      await deleteExpense(item.id);
      setActionMessage('Xarajat o‘chirildi.');
      setPage(1);
      setRefreshToken((value) => value + 1);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Xarajatni o‘chirishda xatolik yuz berdi.');
    } finally {
      setDeletingId(null);
    }
  };

  const summary = overview?.summary;
  const currency = overview?.currency ?? 'UZS';

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-slate-950"><Tx text={"Xarajatlar va sof foyda"} /></h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            <Tx text={"Markaz chiqimlarini kiriting va tanlangan davrda haqiqiy tushumdan keyin qancha mablag‘ qolganini kuzating."} /> {' '}</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#172E6E]"
        >
          <Plus className="h-4 w-4" /> <Tx text={"Xarajat qo‘shish"} /> {' '}</button>
      </div>

      {pageError && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{pageError}</span>
        </div>
      )}
      {actionMessage && !pageError && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {actionMessage}
          <button type="button" onClick={() => setActionMessage(null)} className="ml-auto rounded p-1 hover:bg-emerald-100" aria-label={translateStaticText("Xabarni yopish")}><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text={"Boshlanish sanasi"} /></span>
              <span className="relative block"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="date" value={from} max={to} onChange={(event) => { setFrom(event.target.value); setPage(1); }} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]" /></span>
            </label>
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text={"Tugash sanasi"} /></span>
              <span className="relative block"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="date" value={to} min={from} onChange={(event) => { setTo(event.target.value); setPage(1); }} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]" /></span>
            </label>
          </div>
          <form onSubmit={(event) => { event.preventDefault(); setSearch(searchDraft.trim()); setPage(1); }} className="flex min-w-0 flex-1 items-center gap-2">
            <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder={translateStaticText("Xarajat yoki tashkilot nomi...")} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]" /></div>
            <button type="submit" className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"><Tx text={"Qidirish"} /></button>
          </form>
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex max-w-xs items-center gap-2 text-[11px] font-semibold text-slate-500">
            <Tx text={"Kategoriya"} /> {' '}<AppSelect value={category} onChange={(event) => { setCategory(event.target.value as ExpenseCategory | ''); setPage(1); }} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-[#1E3A8A]">
              <option value="">Barcha kategoriyalar</option>
              {CATEGORY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </AppSelect>
          </label>
          <button type="button" onClick={() => { setFrom(dateRange.from); setTo(dateRange.to); setCategory(''); setSearch(''); setSearchDraft(''); setPage(1); }} className="inline-flex items-center gap-1.5 self-start rounded-lg px-2.5 py-2 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 sm:self-auto">
            <RefreshCw className="h-3.5 w-3.5" /> <Tx text={"Filtrlarni tozalash"} /> {' '}</button>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title={translateStaticText("Haqiqiy tushum")} value={formatMoney(summary?.revenue ?? 0, currency)} detail={`${summary?.paymentCount ?? 0} ta qabul qilingan to‘lov`} icon={<TrendingUp className="h-4 w-4" />} tone="blue" />
        <SummaryCard title={translateStaticText("Jami xarajatlar")} value={formatMoney(summary?.expenses ?? 0, currency)} detail={`${summary?.expenseCount ?? 0} ta xarajat yozuvi`} icon={<TrendingDown className="h-4 w-4" />} tone="rose" />
        <SummaryCard title={translateStaticText("Sof moliyaviy natija")} value={formatMoney(summary?.netProfit ?? 0, currency)} detail="Haqiqiy tushum − qayd etilgan xarajat" icon={<CircleDollarSign className="h-4 w-4" />} tone={summary && summary.netProfit < 0 ? 'rose' : 'emerald'} />
        <SummaryCard title={translateStaticText("Davr")} value={`${formatDate(from)} — ${formatDate(to)}`} detail="Hisobot sanalari" icon={<CalendarDays className="h-4 w-4" />} tone="violet" />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Filiallar bo‘yicha daromad va foyda"} /></h3><p className="mt-1 text-[11px] text-slate-400"><Tx text={"Faqat qabul qilingan to‘lovlar va qayd etilgan xarajatlar hisoblanadi."} /></p></div>
          {branchComparison && <span className="text-[10px] font-semibold text-slate-500">{branchComparison.scope === 'ALL_BRANCHES' ? 'Barcha filiallar' : 'Tanlangan filial'} · {branchComparison.currency}</span>}
        </div>
        {branchComparison?.branches.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[640px] text-left text-xs"><thead><tr className="border-b border-slate-100 text-[10px] uppercase tracking-wide text-slate-400"><th className="py-2 pr-3">Filial</th><th className="py-2 px-3 text-right">Tushum</th><th className="py-2 px-3 text-right">Xarajat</th><th className="py-2 px-3 text-right">Maosh (xarajat ichida)</th><th className="py-2 pl-3 text-right">Sof foyda</th></tr></thead><tbody>{branchComparison.branches.map((branch) => <tr key={branch.branchId} className="border-b border-slate-50"><td className="py-3 pr-3 font-semibold text-slate-800">{branch.branchName}</td><td className="px-3 py-3 text-right tabular-nums">{formatMoney(branch.revenue, branchComparison.currency)}</td><td className="px-3 py-3 text-right tabular-nums">{formatMoney(branch.expenses, branchComparison.currency)}</td><td className="px-3 py-3 text-right tabular-nums text-slate-500">{formatMoney(branch.payrollExpenses, branchComparison.currency)}</td><td className={`py-3 pl-3 text-right font-bold tabular-nums ${branch.netProfit < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{formatMoney(branch.netProfit, branchComparison.currency)}</td></tr>)}</tbody><tfoot><tr className="bg-slate-50 font-bold"><td className="py-3 pr-3">Jami</td><td className="px-3 py-3 text-right">{formatMoney(branchComparison.totals.revenue, branchComparison.currency)}</td><td className="px-3 py-3 text-right">{formatMoney(branchComparison.totals.expenses, branchComparison.currency)}</td><td className="px-3 py-3 text-right">—</td><td className="py-3 pl-3 text-right">{formatMoney(branchComparison.totals.netProfit, branchComparison.currency)}</td></tr></tfoot></table></div> : <div className="py-8 text-center text-xs text-slate-400">Filiallar bo‘yicha ma’lumot topilmadi.</div>}
        {branchComparison?.unassignedExpenses.amount ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800">Filialga biriktirilmagan xarajatlar: <strong>{formatMoney(branchComparison.unassignedExpenses.amount, branchComparison.currency)}</strong>. Ular filiallar foydasiga qo‘shilmagan.</p> : null}
        <p className="mt-2 text-[10px] text-slate-400">Maosh summasi xarajatlarning ichidagi qism sifatida ko‘rsatilgan va jami xarajatlarga ikkinchi marta qo‘shilmaydi. To‘lanmagan qarzdorlik daromad hisoblanmaydi.</p>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Xarajatlar tarkibi"} /></h3><p className="mt-1 text-[11px] text-slate-400"><Tx text={"Kategoriyalar bo‘yicha taqsimot"} /></p></div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><BarChart3 className="h-4 w-4" /></span>
          </div>
          {isLoading && !overview ? <div className="flex h-36 items-center justify-center text-xs text-slate-400"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> <Tx text={"Yuklanmoqda..."} /></div> : overview?.categories.length ? (
            <div className="mt-5 space-y-4">
              {overview.categories.map((item) => {
                const percent = Math.max(2, (item.amount / maxCategoryAmount) * 100);
                return <div key={item.category}>
                  <div className="mb-1.5 flex items-center justify-between gap-3"><span className="min-w-0 truncate text-xs font-semibold text-slate-700"><Tx text={categoryLabel(item.category)} /></span><span className="shrink-0 text-xs font-bold text-slate-900">{formatMoney(item.amount, item.currency || currency)}</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#7C3AED] transition-all" style={{ width: `${Math.min(100, percent)}%` }} /></div>
                  <div className="mt-1 text-[10px] text-slate-400">{item.count} <Tx text={"ta yozuv"} /></div>
                </div>;
              })}
            </div>
          ) : <div className="flex h-36 items-center justify-center text-center text-xs text-slate-400"><Tx text={"Bu davrda xarajatlar kiritilmagan."} /></div>}
        </section>

        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3"><div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Xarajatlar tarixi"} /></h3><p className="mt-1 text-[11px] text-slate-400"><Tx text={"Kiritilgan va tahrirlangan chiqimlar"} /></p></div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700"><Receipt className="h-4 w-4" /></span></div>
          {isLoading && !overview ? <div className="flex h-40 items-center justify-center text-xs text-slate-400"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> <Tx text={"Yuklanmoqda..."} /></div> : overview?.items.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left">
                <thead><tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wide text-slate-400"><th className="pb-2 pr-3"><Tx text={"Xarajat"} /></th><th className="pb-2 px-3"><Tx text={"Sana"} /></th><th className="pb-2 px-3"><Tx text={"To‘lov turi"} /></th><th className="pb-2 px-3 text-right"><Tx text={"Summa"} /></th><th className="pb-2 pl-3 text-right"><Tx text={"Amallar"} /></th></tr></thead>
                <tbody>
                  {overview.items.map((item) => (
                    <tr key={item.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/70">
                      <td className="py-3 pr-3"><div className="max-w-[220px] truncate text-xs font-semibold text-slate-800">{item.description}</div><div className="mt-1 max-w-[220px] truncate text-[10px] text-slate-400"><Tx text={categoryLabel(item.category)} />{item.vendor ? ` · ${item.vendor}` : ''}{item.recurringRuleId ? ' · Oylik takrorlanuvchi' : ''}{item.payrollId ? ' · Avtomatik maosh' : ''}</div><div className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-400"><Building2 className="h-3 w-3" />{item.branch?.name ?? 'Umumiy xarajat'}</div></td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">{formatDate(item.spentDate)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500"><Tx text={methodLabel(item.method)} /></td>
                      <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-bold text-rose-700"><Tx text={"−"} />{formatMoney(item.amount, item.currency || currency)}</td>
                      <td className="whitespace-nowrap pl-3 py-3 text-right"><div className="inline-flex items-center gap-1">{item.payrollId ? <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700"><Tx text={"Maosh bo‘limidan boshqariladi"} /></span> : <><button type="button" onClick={() => openEditModal(item)} aria-label={translateStaticText("Tahrirlash")} title={translateStaticText("Tahrirlash")} className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-700"><Pencil className="h-3.5 w-3.5" /></button><button type="button" onClick={() => void handleDelete(item)} disabled={deletingId === item.id} aria-label={translateStaticText("O‘chirish")} title={translateStaticText("O‘chirish")} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50">{deletingId === item.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}</button></>}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="flex h-40 flex-col items-center justify-center text-center"><Wallet className="mb-2 h-7 w-7 text-slate-300" /><p className="text-xs font-semibold text-slate-500"><Tx text={"Xarajat topilmadi"} /></p><p className="mt-1 text-[11px] text-slate-400"><Tx text={"Filtrlarni o‘zgartiring yoki yangi xarajat qo‘shing."} /></p></div>}
          {overview && overview.meta.totalPages > 1 && <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3"><span className="text-[10px] text-slate-400"><Tx text={"Jami"} /> {' '}{overview.meta.total} <Tx text={"ta yozuv"} /></span><div className="flex items-center gap-2"><button type="button" disabled={page <= 1 || isLoading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button><span className="text-[10px] font-semibold text-slate-600">{page} <Tx text={"/"} /> {' '}{overview.meta.totalPages}</span><button type="button" disabled={page >= overview.meta.totalPages || isLoading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button></div></div>}
        </section>
      </div>

      {overview?.recurringRules.length ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Takrorlanuvchi oylik xarajatlar"} /></h3><p className="mt-1 text-[11px] text-slate-400"><Tx text={"Xarajatlar bo‘limi ochilganda muddati yetgan oylik yozuvlar avtomatik yaratiladi."} /></p></div>
            <span className="rounded-lg bg-violet-50 px-2.5 py-1.5 text-[10px] font-bold text-violet-700">{overview.recurringRules.length} <Tx text={"ta faol"} /></span>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {overview.recurringRules.map((rule) => (
              <div key={rule.id} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div className="min-w-0"><div className="truncate text-xs font-semibold text-slate-800">{rule.description}</div><div className="mt-1 text-[10px] text-slate-500"><Tx text={categoryLabel(rule.category)} /> <Tx text={"· Keyingi sana:"} /> {' '}{formatDate(rule.nextOccurrenceDate)}{rule.branch ? ` · ${rule.branch.name}` : ' · Barcha filiallar'}</div></div>
                <div className="shrink-0 text-right"><div className="text-xs font-bold text-slate-900">{formatMoney(rule.amount, rule.currency || currency)}</div><button type="button" onClick={() => void handleStopRecurring(rule.id, rule.description)} disabled={stoppingRuleId === rule.id} className="mt-1 text-[10px] font-semibold text-rose-600 hover:text-rose-800 disabled:opacity-50">{stoppingRuleId === rule.id ? 'To‘xtatilmoqda...' : 'Takrorlanishni to‘xtatish'}</button></div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-800">
        <strong><Tx text={"Eslatma:"} /></strong> sof moliyaviy natija tanlangan davrda amalda qabul qilingan to‘lovlardan kiritilgan xarajatlarni ayirish orqali hisoblanadi. O‘quvchilarning hali to‘lanmagan qarzlari daromad hisoblanmaydi. Bu boshqaruv ko‘rsatkichi bo‘lib, buxgalteriya yoki soliq hisobotining o‘rnini bosmaydi.
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-[2px]" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setModalOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="expense-modal-title" className="my-auto max-h-[calc(100vh-2rem)] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4"><div><h3 id="expense-modal-title" className="text-sm font-bold text-slate-900">{editingExpense ? 'Xarajatni tahrirlash' : 'Yangi xarajat'}</h3><p className="mt-1 text-[11px] text-slate-400"><Tx text={"Summa va xarajat sanasini aniq kiriting."} /></p></div><button type="button" onClick={() => setModalOpen(false)} disabled={isSaving} aria-label={translateStaticText("Yopish")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Kategoriya *"} /></span><AppSelect required value={form.category} onChange={(event) => setForm((value) => ({ ...value, category: event.target.value as ExpenseCategory }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]">{CATEGORY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</AppSelect></label>
                <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Xarajat sanasi *"} /></span><input type="date" required max={dateInTashkent(new Date())} value={form.spentAt} onChange={(event) => setForm((value) => ({ ...value, spentAt: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]" /></label>
              </div>
              <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Xarajat nomi *"} /></span><input required minLength={2} maxLength={180} value={form.description} onChange={(event) => setForm((value) => ({ ...value, description: event.target.value }))} placeholder={translateStaticText("Masalan: Chilonzor filiali ijara haqi")} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]" /></label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Summa *"} /></span><span className="relative block"><CreditCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="number" required min="0.01" max="999999999999.99" step="0.01" value={form.amount} onChange={(event) => setForm((value) => ({ ...value, amount: event.target.value }))} placeholder={translateStaticText("1500000")} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]" /></span></label>
                <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"To‘lov usuli *"} /></span><AppSelect required value={form.method} onChange={(event) => setForm((value) => ({ ...value, method: event.target.value as ExpensePaymentMethod }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]">{METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</AppSelect></label>
              </div>
              <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Kimga / yetkazib beruvchi"} /></span><input maxLength={120} value={form.vendor} onChange={(event) => setForm((value) => ({ ...value, vendor: event.target.value }))} placeholder={translateStaticText("Masalan: bino egasi yoki internet provayderi")} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]" /></label>
              <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Izoh"} /></span><textarea rows={3} maxLength={600} value={form.note} onChange={(event) => setForm((value) => ({ ...value, note: event.target.value }))} placeholder={translateStaticText("Qo‘shimcha ma’lumot...")} className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]" /></label>
              {!editingExpense && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-violet-200 bg-violet-50/70 p-3"><input type="checkbox" checked={form.repeatMonthly} onChange={(event) => setForm((value) => ({ ...value, repeatMonthly: event.target.checked }))} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-600" /><span><span className="block text-xs font-semibold text-slate-800"><Tx text={"Har oy takrorlansin"} /></span><span className="mt-1 block text-[10px] leading-relaxed text-slate-500"><Tx text={"Masalan, ijara yoki internet. Kelgusi oy shu sana o‘tgach Xarajatlar bo‘limini ochganingizda yangi yozuv yaratiladi. Takrorlanishni keyin to‘xtatish mumkin."} /></span></span></label>}
              {editingExpense && editingExpense.recurringRuleId && <div className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-[10px] leading-relaxed text-blue-700"><Tx text={"Bu yozuv takrorlanuvchi xarajatga tegishli. Tahrir faqat joriy oy yozuviga qo‘llanadi; keyingi oylar uchun qoida alohida davom etadi."} /></div>}
              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end"><button type="button" onClick={() => setModalOpen(false)} disabled={isSaving} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={isSaving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#172E6E] disabled:cursor-not-allowed disabled:opacity-60">{isSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{isSaving ? 'Saqlanmoqda...' : editingExpense ? 'O‘zgarishlarni saqlash' : 'Xarajatni saqlash'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
