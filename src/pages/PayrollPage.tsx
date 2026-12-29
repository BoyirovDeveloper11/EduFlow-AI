import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { formatMoney } from '../services/money';
import { getCurrentCurrency } from '../services/preferences';
import {
  AlertCircle, BadgeCheck, Banknote, CalendarDays, Check, CheckCircle2,
  Clock3, Coins, FileText, GraduationCap, LoaderCircle, Pencil, RefreshCw,
  Settings2, ShieldCheck, Wallet, X,
} from 'lucide-react';
import { AppSelect } from '../components/AppSelect';
import { confirmModal } from '../components/AppModalProvider';
import {
  approveTeacherPayroll, calculateTeacherPayroll, fetchPayrollOverview, payTeacherPayroll,
  saveTeacherSalaryProfile, updateTeacherPayroll,
  type ExpensePaymentMethod, type PayrollOverview, type TeacherPayrollItem,
  type TeacherSalaryType,
} from '../services/payroll';

const SALARY_TYPES: Array<{ value: TeacherSalaryType; label: string; description: string }> = [
  { value: 'FIXED_MONTHLY', label: 'Belgilangan oylik', description: 'Har oy bir xil summa' },
  { value: 'HOURLY', label: 'Dars soati bo‘yicha', description: 'Davomat sessiyasi va jadvaldagi soat' },
  { value: 'PER_LESSON', label: 'Har bir dars uchun', description: 'O‘tilgan darslar soni × stavka' },
  { value: 'PER_STUDENT', label: 'O‘quvchi soni bo‘yicha', description: 'Davrda faol bo‘lgan guruh o‘quvchilari' },
  { value: 'REVENUE_PERCENT', label: 'Tushumdan foiz', description: 'Guruhlarga biriktirilgan real tushumlar' },
  { value: 'BASE_PLUS_PERCENT', label: 'Oylik + foiz', description: 'Asosiy maosh + tushumdan foiz' },
];
const METHOD_OPTIONS: Array<{ value: ExpensePaymentMethod; label: string }> = [
  { value: 'CASH', label: 'Naqd pul' },
  { value: 'CARD', label: 'Bank kartasi' },
  { value: 'BANK_TRANSFER', label: 'Bank o‘tkazmasi' },
  { value: 'OTHER', label: 'Boshqa' },
];

function getCurrentPeriod() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit' }).format(new Date());
  return parts.slice(0, 7);
}
function dateInTashkent() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function formatNumber(value: number, fraction = 1) {
  return new Intl.NumberFormat(getActiveIntlLocale(), { maximumFractionDigits: fraction }).format(value);
}
function formatPeriod(period: string) {
  const [year, month] = period.split('-').map(Number);
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}
function salaryTypeLabel(type: TeacherSalaryType) {
  return SALARY_TYPES.find((item) => item.value === type)?.label ?? type;
}
function statusLabel(status: TeacherPayrollItem['status']) {
  return status === 'DRAFT' ? 'Qoralama' : status === 'APPROVED' ? 'Tasdiqlangan' : 'To‘langan';
}
function statusClass(status: TeacherPayrollItem['status']) {
  return status === 'DRAFT' ? 'bg-amber-50 text-amber-700 border-amber-200' : status === 'APPROVED' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200';
}
function todayIso() { return dateInTashkent(); }

interface ProfileForm {
  salaryType: TeacherSalaryType;
  monthlyAmount: string;
  rate: string;
  baseAmount: string;
}
function emptyProfileForm(): ProfileForm {
  return { salaryType: 'FIXED_MONTHLY', monthlyAmount: '', rate: '', baseAmount: '' };
}

function MetricCard({ label, value, detail, icon, tone }: { label: string; value: string; detail: string; icon: React.ReactNode; tone: 'blue' | 'amber' | 'emerald' }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', amber: 'bg-amber-50 text-amber-700', emerald: 'bg-emerald-50 text-emerald-700' };
  return <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold text-slate-500"><Tx text={label} /></span><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</span></div><div className="mt-3 break-words text-lg font-bold text-slate-950">{value}</div><p className="mt-1 text-[11px] text-slate-400">{detail}</p></div>;
}

interface PayrollPageProps {
  canManage: boolean;
}

export const PayrollPage: React.FC<PayrollPageProps> = ({ canManage }) => {
  const [period, setPeriod] = useState(getCurrentPeriod);
  const [overview, setOverview] = useState<PayrollOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [profileTeacherId, setProfileTeacherId] = useState<string | null>(null);
  const [profileForm, setProfileForm] = useState<ProfileForm>(emptyProfileForm);
  const [adjusting, setAdjusting] = useState<TeacherPayrollItem | null>(null);
  const [bonus, setBonus] = useState('0');
  const [deduction, setDeduction] = useState('0');
  const [adjustmentNote, setAdjustmentNote] = useState('');
  const [paying, setPaying] = useState<TeacherPayrollItem | null>(null);
  const [payMethod, setPayMethod] = useState<ExpensePaymentMethod>('CASH');
  const [paidDate, setPaidDate] = useState(todayIso);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [calcResults, setCalcResults] = useState<Array<{ teacherName: string; status: string; reason?: string; totalAmount?: number }> | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null);
    fetchPayrollOverview(period)
      .then((data) => { if (!cancelled) setOverview(data); })
      .catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Maosh ma’lumotlari yuklanmadi.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [period, refreshKey]);

  const profileTeacher = useMemo(() => overview?.teachers.find((teacher) => teacher.id === profileTeacherId) ?? null, [overview?.teachers, profileTeacherId]);
  const openProfile = (teacherId: string) => {
    const teacher = overview?.teachers.find((item) => item.id === teacherId);
    const profile = teacher?.profile;
    setProfileForm(profile ? {
      salaryType: profile.salaryType,
      monthlyAmount: profile.monthlyAmount == null ? '' : String(profile.monthlyAmount),
      rate: profile.rate == null ? '' : String(profile.rate),
      baseAmount: profile.baseAmount == null ? '' : String(profile.baseAmount),
    } : emptyProfileForm());
    setProfileTeacherId(teacherId); setError(null);
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profileTeacher) return;
    setSaving(true); setError(null);
    try {
      await saveTeacherSalaryProfile(profileTeacher.id, {
        salaryType: profileForm.salaryType,
        ...(profileForm.salaryType === 'FIXED_MONTHLY' ? { monthlyAmount: Number(profileForm.monthlyAmount) } : {}),
        ...(['HOURLY', 'PER_LESSON', 'PER_STUDENT', 'REVENUE_PERCENT', 'BASE_PLUS_PERCENT'].includes(profileForm.salaryType) ? { rate: Number(profileForm.rate) } : {}),
        ...(profileForm.salaryType === 'BASE_PLUS_PERCENT' ? { baseAmount: Number(profileForm.baseAmount) } : {}),
      });
      setProfileTeacherId(null); setNotice(`${profileTeacher.fullName} uchun maosh shartlari saqlandi.`); setRefreshKey((value) => value + 1);
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Maosh shartlarini saqlab bo‘lmadi.'); }
    finally { setSaving(false); }
  };

  const handleCalculate = async () => {
    setCalculating(true); setError(null); setNotice(null); setCalcResults(null);
    try {
      const response = await calculateTeacherPayroll(period);
      setCalcResults(response.data.results);
      setNotice(`${response.data.createdOrUpdated} ta maosh hisob-kitobi tayyorlandi. O‘tkazib yuborilgan: ${response.data.skipped} ta.`);
      setRefreshKey((value) => value + 1);
    } catch (calcError) { setError(calcError instanceof Error ? calcError.message : 'Maoshni hisoblab bo‘lmadi.'); }
    finally { setCalculating(false); }
  };

  const openAdjustment = (item: TeacherPayrollItem) => {
    setAdjusting(item); setBonus(String(item.bonus)); setDeduction(String(item.deduction)); setAdjustmentNote(item.note ?? ''); setError(null);
  };
  const handleAdjustment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!adjusting) return;
    setSaving(true); setError(null);
    try {
      await updateTeacherPayroll(adjusting.id, { bonus: Number(bonus), deduction: Number(deduction), note: adjustmentNote.trim() });
      setAdjusting(null); setNotice('Mukofot va ushlab qolish summalari saqlandi.'); setRefreshKey((value) => value + 1);
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Tuzatishlarni saqlab bo‘lmadi.'); }
    finally { setSaving(false); }
  };

  const handleApprove = async (item: TeacherPayrollItem) => {
    if (!await confirmModal(`${item.teacherName} uchun ${formatMoney(item.totalAmount, item.currency)} maosh hisob-kitobini tasdiqlaysizmi?`)) return;
    setBusyId(item.id); setError(null);
    try { await approveTeacherPayroll(item.id); setNotice(`${item.teacherName} maoshi tasdiqlandi.`); setRefreshKey((value) => value + 1); }
    catch (approveError) { setError(approveError instanceof Error ? approveError.message : 'Maoshni tasdiqlab bo‘lmadi.'); }
    finally { setBusyId(null); }
  };

  const openPay = (item: TeacherPayrollItem) => { setPaying(item); setPayMethod('CASH'); setPaidDate(todayIso()); setError(null); };
  const handlePay = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!paying) return;
    setSaving(true); setError(null);
    try {
      await payTeacherPayroll(paying.id, { method: payMethod, paidDate, note: paying.note ?? '' });
      setPaying(null); setNotice(`${paying.teacherName} maoshi to‘langan deb belgilandi va Xarajatlar bo‘limiga yozildi.`); setRefreshKey((value) => value + 1);
    } catch (payError) { setError(payError instanceof Error ? payError.message : 'Maosh to‘lovini qayd etib bo‘lmadi.'); }
    finally { setSaving(false); }
  };

  const currency = overview?.currency ?? 'UZS';
  const payrolls = overview?.payrolls ?? [];
  const summary = overview?.summary;
  const methodLabel = (method: ExpensePaymentMethod | null) => METHOD_OPTIONS.find((option) => option.value === method)?.label ?? '—';

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0"><h2 className="text-xl font-bold text-slate-950"><Tx text={"O‘qituvchilar maoshi"} /></h2><p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500"><Tx text={"Maosh shartlarini belgilang, oy yakunida avtomatik hisoblang va to‘lov tarixini yuriting."} /></p></div>
        <div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"><CalendarDays className="h-4 w-4 text-slate-400" /><input aria-label={translateStaticText("Hisob-kitob oyi")} type="month" value={period} onChange={(event) => { setPeriod(event.target.value); setCalcResults(null); setNotice(null); }} className="min-w-0 border-0 bg-transparent text-xs font-semibold text-slate-700 outline-none" /></label><button type="button" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> <Tx text={"Yangilash"} /></button>{canManage && <button type="button" onClick={() => void handleCalculate()} disabled={calculating || loading || !overview?.summary.configuredCount} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#172E6E] disabled:cursor-not-allowed disabled:opacity-50">{calculating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Coins className="h-4 w-4" />} {calculating ? 'Hisoblanmoqda...' : 'Maoshni hisoblash'}</button>}</div>
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(error)}</div>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(notice)}<button type="button" onClick={() => setNotice(null)} className="ml-auto text-emerald-700" aria-label={translateStaticText("Xabarni yopish")}><X className="h-3.5 w-3.5" /></button></div>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard label="Qoralama maoshlar" value={formatMoney(summary?.draftTotal ?? 0, currency)} detail={`${summary?.draftCount ?? 0} ta tasdiqlanmagan hisob`} icon={<Clock3 className="h-4 w-4" />} tone="amber" />
        <MetricCard label="Tasdiqlangan maoshlar" value={formatMoney(summary?.approvedTotal ?? 0, currency)} detail={`${summary?.approvedCount ?? 0} ta to‘lov kutilmoqda`} icon={<BadgeCheck className="h-4 w-4" />} tone="blue" />
        <MetricCard label="To‘langan maoshlar" value={formatMoney(summary?.paidTotal ?? 0, currency)} detail={`${summary?.paidCount ?? 0} ta yakunlangan to‘lov`} icon={<Banknote className="h-4 w-4" />} tone="emerald" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-2"><GraduationCap className="h-4 w-4 text-slate-400" /><div><h3 className="text-sm font-bold text-slate-900"><Tx text={"O‘qituvchi maosh shartlari"} /></h3><p className="mt-0.5 text-[10px] text-slate-400">{summary?.configuredCount ?? 0} <Tx text={"/"} /> {' '}{summary?.teacherCount ?? 0} <Tx text={"ta xodim uchun sozlangan"} /></p></div></div><span className="text-[10px] text-slate-400">{formatPeriod(period)}</span></div>
        {loading ? <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"Yuklanmoqda..."} /></div> : !overview?.teachers.length ? <div className="py-12 text-center text-xs text-slate-500"><Tx text={"Hozircha faol o‘qituvchilar topilmadi. Avval guruhlarga o‘qituvchi biriktiring yoki xodim rolini tekshiring."} /></div> : <div className="divide-y divide-slate-100">{overview.teachers.map((teacher) => <div key={teacher.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-800">{teacher.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div><div className="min-w-0"><p className="truncate text-xs font-bold text-slate-900">{teacher.fullName}</p><p className="truncate text-[10px] text-slate-400">{teacher.email}</p><p className="mt-0.5 text-[10px] font-medium text-violet-700">{teacher.profile ? salaryTypeLabel(teacher.profile.salaryType) : 'Maosh turi sozlanmagan'}</p></div></div>{canManage && <button type="button" onClick={() => openProfile(teacher.id)} className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"><Settings2 className="h-3.5 w-3.5" />{teacher.profile ? 'Sozlamani tahrirlash' : 'Maoshni sozlash'}</button>}</div>)}</div>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5"><div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-slate-400" /><div><h3 className="text-sm font-bold text-slate-900">{formatPeriod(period)} <Tx text={"— hisob-kitoblar"} /></h3><p className="mt-0.5 text-[10px] text-slate-400"><Tx text={"Qoralama → Tasdiqlangan → To‘langan"} /></p></div></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">{payrolls.length} <Tx text={"ta"} /></span></div>
        {loading ? <div className="py-12 text-center text-xs text-slate-400"><Tx text={"Hisob-kitoblar yuklanmoqda..."} /></div> : payrolls.length === 0 ? <div className="px-4 py-12 text-center"><FileText className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-2 text-xs font-semibold text-slate-700"><Tx text={"Hali hisob-kitob yo‘q"} /></p><p className="mt-1 text-[10px] text-slate-400">{canManage ? "Maosh turlarini sozlab, “Maoshni hisoblash” tugmasini bosing." : "Rahbar maosh shartlarini sozlab, oylik hisob-kitobini yaratgach, natijalar shu yerda ko‘rinadi."}</p></div> : <div className="divide-y divide-slate-100">{payrolls.map((item) => { const metrics = item.breakdown?.metrics; const expanded = expandedId === item.id; return <div key={item.id} className="px-4 py-4"><div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-bold text-slate-900">{item.teacherName}</p><span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${statusClass(item.status)}`}><Tx text={statusLabel(item.status)} /></span></div><p className="mt-1 text-[10px] text-slate-500"><Tx text={salaryTypeLabel(item.salaryType)} />{item.branch?.name ? ` · ${item.branch.name}` : ''}</p><p className="mt-1 text-[10px] text-slate-400">{metrics ? `${metrics.sessions} dars · ${formatNumber(metrics.hours)} soat · ${metrics.students} o‘quvchi` : 'Hisob tafsilotlari mavjud'}</p></div><div className="flex flex-wrap items-center gap-2 xl:justify-end"><div className="mr-1 text-left xl:text-right"><p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400"><Tx text={"Jami maosh"} /></p><p className="text-sm font-bold text-slate-950">{formatMoney(item.totalAmount, item.currency || currency)}</p></div><button type="button" onClick={() => setExpandedId(expanded ? null : item.id)} className="rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-50">{expanded ? 'Yopish' : 'Tafsilot'}</button>{canManage && item.status === 'DRAFT' && <><button type="button" onClick={() => openAdjustment(item)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Pencil className="h-3 w-3" /><Tx text={"Tuzatish"} /></button><button type="button" disabled={busyId === item.id} onClick={() => void handleApprove(item)} className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-[10px] font-bold text-white hover:bg-blue-800 disabled:opacity-50">{busyId === item.id ? <LoaderCircle className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}<Tx text={"Tasdiqlash"} /></button></>}{item.status === 'APPROVED' && <button type="button" onClick={() => openPay(item)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-[10px] font-bold text-white hover:bg-emerald-800"><Banknote className="h-3 w-3" /><Tx text={"To‘lovni qayd etish"} /></button>}</div></div>
            {expanded && <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 md:grid-cols-2"><div className="space-y-1.5 text-[10px] text-slate-600"><p className="font-bold text-slate-800"><Tx text={"Hisob formulasi"} /></p><p><Tx text={"Asosiy hisob:"} /> {' '}<b>{formatMoney(item.calculatedAmount, item.currency || currency)}</b></p><p><Tx text={"Mukofot:"} /> {' '}<b>{formatMoney(item.bonus, item.currency || currency)}</b></p><p><Tx text={"Ushlab qolish:"} /> {' '}<b>{formatMoney(item.deduction, item.currency || currency)}</b></p><p className="border-t border-slate-200 pt-1 font-bold text-slate-900"><Tx text={"Jami:"} /> {' '}{formatMoney(item.totalAmount, item.currency || currency)}</p><p className="pt-1"><Tx text={"Turi:"} /> {' '}<Tx text={salaryTypeLabel(item.salaryType)} /> <Tx text={"· Stavka:"} /> {' '}{item.rateSnapshot == null ? '—' : formatNumber(item.rateSnapshot, 2)}</p>{item.approvedAt && <p><Tx text={"Tasdiqlangan sana:"} /> {' '}{new Date(item.approvedAt).toLocaleDateString(getActiveIntlLocale())}</p>}{item.approvedBy && <p><Tx text={"Tasdiqlagan:"} /> {' '}{item.approvedBy.fullName}</p>}{item.paidAt && <p><Tx text={"To‘langan sana:"} /> {' '}{new Date(item.paidAt).toLocaleDateString(getActiveIntlLocale())} <Tx text={"·"} /> {' '}<Tx text={methodLabel(item.paidMethod)} /></p>}{item.paidBy && <p><Tx text={"To‘lovni qayd etgan:"} /> {' '}{item.paidBy.fullName}</p>}</div><div className="space-y-2 text-[10px] text-slate-600"><p className="font-bold text-slate-800"><Tx text={"Guruhlar bo‘yicha"} /></p>{item.breakdown?.groups?.length ? item.breakdown.groups.map((group) => <div key={group.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-200 pb-1"><span className="font-semibold">{group.name}</span><span>{group.sessions} <Tx text={"dars ·"} /> {' '}{formatNumber(group.hours)} <Tx text={"soat ·"} /> {' '}{group.students} <Tx text={"o‘quvchi"} /></span></div>) : <p><Tx text={"Guruh statistikasi topilmadi."} /></p>}{(item.breakdown?.warnings ?? []).map((warning, index) => <p key={index} className="rounded-lg bg-amber-50 p-2 text-amber-800">{warning}</p>)}{item.expense && <p className="flex items-center gap-1 rounded-lg bg-emerald-50 p-2 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> <Tx text={"Xarajatlar bo‘limiga bog‘langan."} /></p>}{item.note && <p className="pt-1"><Tx text={"Izoh:"} /> {' '}{item.note}</p>}</div></div>}
          </div>; })}</div>}
      </section>

      <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4"><div className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" /><div><p className="text-xs font-bold text-blue-900"><Tx text={"Hisoblash qoidalari"} /></p><p className="mt-1 text-[10px] leading-relaxed text-blue-800">Dars va soatlar davomat yozuvlari hamda guruh jadvalidan olinadi. O‘quvchi soni davr bilan kesishgan faol enrollmentlardan hisoblanadi. Foizli maoshga shu o‘qituvchi guruhiga bog‘langan, tanlangan oyda PAID yoki PARTIALLY_PAID holatida amalda tushgan to‘lovlar qo‘shiladi. Hisob-kitob avtomatik to‘lanmaydi — avval tasdiqlash, so‘ng to‘lovni qayd etish kerak.</p></div></div></div>

      {calcResults && <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /><h3 className="text-xs font-bold text-slate-800"><Tx text={"Hisoblash natijalari"} /></h3></div><div className="mt-3 space-y-2">{calcResults.map((result, index) => <div key={`${result.teacherName}-${index}`} className="flex flex-wrap items-center justify-between gap-2 text-[10px]"><span className="font-semibold text-slate-700">{result.teacherName}</span><span className={result.status === 'SKIPPED' ? 'text-amber-700' : 'text-emerald-700'}>{result.status === 'SKIPPED' ? result.reason : formatMoney(result.totalAmount ?? 0, currency)}</span></div>)}</div></div>}

      {profileTeacher && <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"><div className="my-auto max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"><div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4"><div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Maosh shartlarini sozlash"} /></h3><p className="mt-1 text-[11px] text-slate-400">{profileTeacher.fullName}</p></div><button type="button" onClick={() => setProfileTeacherId(null)} disabled={saving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div><form onSubmit={handleSaveProfile} className="space-y-4 p-5"><label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Maosh hisoblash usuli"} /></span><AppSelect value={profileForm.salaryType} onChange={(event) => setProfileForm((current) => ({ ...current, salaryType: event.target.value as TeacherSalaryType }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-blue-600">{SALARY_TYPES.map((option) => <option key={option.value} value={option.value}>{option.label} — {option.description}</option>)}</AppSelect></label>
        {profileForm.salaryType === 'FIXED_MONTHLY' && <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Oylik summa ("} />{getCurrentCurrency()}<Tx text={")"} /></span><input autoFocus required type="number" min="1" step="1" value={profileForm.monthlyAmount} onChange={(event) => setProfileForm((current) => ({ ...current, monthlyAmount: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-blue-600" placeholder={translateStaticText("4000000")} /></label>}
        {['HOURLY', 'PER_LESSON', 'PER_STUDENT'].includes(profileForm.salaryType) && <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600">{profileForm.salaryType === 'HOURLY' ? `Bir soat uchun (${getCurrentCurrency()})` : profileForm.salaryType === 'PER_LESSON' ? `Bir dars uchun (${getCurrentCurrency()})` : `Har bir o‘quvchi uchun (${getCurrentCurrency()})`}</span><input autoFocus required type="number" min="1" step="1" value={profileForm.rate} onChange={(event) => setProfileForm((current) => ({ ...current, rate: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-blue-600" placeholder={translateStaticText("60000")} /></label>}
        {['REVENUE_PERCENT', 'BASE_PLUS_PERCENT'].includes(profileForm.salaryType) && <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Tushumdan ulush (%)"} /></span><input autoFocus required type="number" min="0.01" max="100" step="0.01" value={profileForm.rate} onChange={(event) => setProfileForm((current) => ({ ...current, rate: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-blue-600" placeholder={translateStaticText("30")} /></label>}
        {profileForm.salaryType === 'BASE_PLUS_PERCENT' && <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600"><Tx text={"Asosiy oylik ("} />{getCurrentCurrency()}<Tx text={")"} /></span><input required type="number" min="1" step="1" value={profileForm.baseAmount} onChange={(event) => setProfileForm((current) => ({ ...current, baseAmount: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-blue-600" placeholder={translateStaticText("1500000")} /></label>}
        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-[10px] leading-relaxed text-blue-800"><Tx text={"Maosh profili keyingi hisob-kitoblarga qo‘llanadi. Tasdiqlangan yoki to‘langan oldingi oylar o‘zgarmaydi."} /></div><div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end"><button type="button" onClick={() => setProfileTeacherId(null)} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}<Tx text={"Saqlash"} /></button></div></form></div></div>}

      {adjusting && <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"><div className="my-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Maoshga tuzatish"} /></h3><p className="mt-1 text-[11px] text-slate-400">{adjusting.teacherName}</p></div><button type="button" onClick={() => setAdjusting(null)} disabled={saving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div><form onSubmit={handleAdjustment} className="space-y-3 p-5"><label className="block"><span className="mb-1 block text-[11px] font-semibold text-slate-600"><Tx text={"Mukofot ("} />{adjusting.currency || currency}<Tx text={")"} /></span><input type="number" min="0" step="1" value={bonus} onChange={(event) => setBonus(event.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-blue-600" /></label><label className="block"><span className="mb-1 block text-[11px] font-semibold text-slate-600"><Tx text={"Ushlab qolish ("} />{adjusting.currency || currency}<Tx text={")"} /></span><input type="number" min="0" step="1" value={deduction} onChange={(event) => setDeduction(event.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-blue-600" /></label><label className="block"><span className="mb-1 block text-[11px] font-semibold text-slate-600"><Tx text={"Izoh"} /></span><textarea rows={2} maxLength={600} value={adjustmentNote} onChange={(event) => setAdjustmentNote(event.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-blue-600" placeholder={translateStaticText("Tuzatish sababi...")} /></label><div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setAdjusting(null)} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving || Number(bonus) < 0 || Number(deduction) < 0} className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? 'Saqlanmoqda...' : 'Saqlash'}</button></div></form></div></div>}

      {paying && <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"><div className="my-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Maosh to‘lovini qayd etish"} /></h3><p className="mt-1 text-[11px] text-slate-400">{paying.teacherName} <Tx text={"·"} /> {' '}{formatMoney(paying.totalAmount, paying.currency)}</p></div><button type="button" onClick={() => setPaying(null)} disabled={saving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div><form onSubmit={handlePay} className="space-y-3 p-5"><label className="block"><span className="mb-1 block text-[11px] font-semibold text-slate-600"><Tx text={"To‘lov sanasi"} /></span><input required type="date" max={todayIso()} value={paidDate} onChange={(event) => setPaidDate(event.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-blue-600" /></label><label className="block"><span className="mb-1 block text-[11px] font-semibold text-slate-600"><Tx text={"To‘lov usuli"} /></span><AppSelect value={payMethod} onChange={(event) => setPayMethod(event.target.value as ExpensePaymentMethod)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs outline-none focus:border-blue-600">{METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</AppSelect></label><div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-[10px] leading-relaxed text-emerald-800"><Tx text={"Tasdiqlangach, to‘lov tarixi saqlanadi va shu summa Xarajatlar bo‘limiga “Maoshlar” sifatida avtomatik qo‘shiladi."} /></div><div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setPaying(null)} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving || !paidDate || paidDate > todayIso()} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}<Tx text={"To‘lovni tasdiqlash"} /></button></div></form></div></div>}
    </div>
  );
};
