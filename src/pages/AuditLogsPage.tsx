import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, CalendarClock, ChevronLeft, ChevronRight, Download, FileText, Filter, RefreshCw, Search, ShieldCheck, UserRound } from 'lucide-react';
import { AppSelect } from '../components/AppSelect';
import { Tx, translateStaticText, useLocale } from '../i18n';
import { exportAuditLogs, fetchAuditLogs, type AuditLogFilters, type AuditLogItem } from '../services/audit-logs';
import type { OrganizationRole } from '../services/api';

interface AuditLogsPageProps {
  role: OrganizationRole;
  branches?: Array<{ id: string; name: string }>;
}

const moduleOptions = [
  ['', 'Barcha modullar'],
  ['Authentication', 'Kirish va xavfsizlik'],
  ['Lead', 'CRM / Lidlar'],
  ['Student', 'O‘quvchilar'],
  ['Course', 'Kurslar'],
  ['Subject', 'Fanlar'],
  ['StudyGroup', 'Guruhlar'],
  ['Enrollment', 'Guruhga biriktirish'],
  ['Attendance', 'Davomat'],
  ['Exam', 'Imtihonlar'],
  ['Payment', 'To‘lovlar'],
  ['Expense', 'Xarajatlar'],
  ['ExpenseRecurringRule', 'Takroriy xarajatlar'],
  ['TeacherPayroll', 'O‘qituvchi maoshi'],
  ['TeacherSalaryProfile', 'Maosh sozlamalari'],
  ['Membership', 'Xodimlar va rollar'],
  ['User', 'Foydalanuvchi hisobi'],
  ['Branch', 'Filiallar'],
  ['Organization', 'Markaz sozlamalari'],
  ['Subscription', 'Obuna'],
  ['SubscriptionOrder', 'Obuna buyurtmalari'],
  ['IntegrationConnection', 'Integratsiyalar'],
  ['CalendarEvent', 'Kalendar'],
  ['CalendarIntegration', 'Kalendar sinxronlash'],
  ['AutomationRule', 'Avtomatlashtirish'],
  ['AutomationSettings', 'Avtomatlashtirish sozlamalari'],
  ['AutomationRun', 'Avtomatlashtirish ishga tushishi'],
  ['Notification', 'Bildirishnoma'],
  ['AiAgentSettings', 'AI Agent sozlamalari'],
] as const;

function formatDate(value: string, locale: string) {
  const date = new Date(value);
  return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : locale === 'en' ? 'en-GB' : 'uz-UZ', {
    year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(date);
}

function humanizeAction(value: string) {
  return value.replace(/_/g, ' ').toLocaleLowerCase().replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
}

function getActionTone(action: string) {
  if (action.includes('DENIED') || action.includes('FAILED')) return 'border-rose-200 bg-rose-50 text-rose-700';
  if (action.includes('DELETED') || action.includes('ARCHIVED') || action.includes('CANCELLED')) return 'border-amber-200 bg-amber-50 text-amber-700';
  if (action.includes('CREATED') || action.includes('SUCCESS') || action.includes('PAID')) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  return 'border-blue-200 bg-blue-50 text-blue-700';
}

function metadataSummary(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  const entries = Object.entries(value as Record<string, unknown>).filter(([key]) => !/(password|token|secret|authorization|api.?key|cookie|refresh)/i.test(key));
  return entries.slice(0, 6).map(([key, item]) => `${key}: ${typeof item === 'object' ? JSON.stringify(item) : String(item)}`).join(' · ');
}

export const AuditLogsPage: React.FC<AuditLogsPageProps> = ({ role, branches = [] }) => {
  const { locale } = useLocale();
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [actionDraft, setActionDraft] = useState('');
  const [moduleDraft, setModuleDraft] = useState('');
  const [branchDraft, setBranchDraft] = useState('');
  const [fromDraft, setFromDraft] = useState('');
  const [toDraft, setToDraft] = useState('');
  const [filters, setFilters] = useState<AuditLogFilters>({ limit: 30 });

  const isOwner = role === 'OWNER';
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchAuditLogs({ ...filters, page, limit: 30 });
      setItems(result.items);
      setTotal(result.total);
      setPages(Math.max(1, result.pages));
    } catch (err) {
      setError(err instanceof Error ? err.message : translateStaticText('Faoliyat tarixini yuklab bo‘lmadi.'));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => { void load(); }, [load]);

  const rangeLabel = useMemo(() => {
    if (!total) return '0';
    const start = (page - 1) * 30 + 1;
    return `${start}–${Math.min(page * 30, total)} / ${total}`;
  }, [page, total]);

  const applyFilters = () => {
    setPage(1);
    setFilters({
      limit: 30,
      q: searchDraft.trim() || undefined,
      action: actionDraft.trim() || undefined,
      entityType: moduleDraft || undefined,
      branchId: isOwner ? (branchDraft || undefined) : undefined,
      from: fromDraft || undefined,
      to: toDraft || undefined,
    });
  };

  const clearFilters = () => {
    setSearchDraft(''); setActionDraft(''); setModuleDraft(''); setBranchDraft(''); setFromDraft(''); setToDraft('');
    setPage(1); setFilters({ limit: 30 });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await exportAuditLogs(filters);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'eduflow-audit-logs.csv';
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : translateStaticText('CSV eksport bajarilmadi.'));
    } finally { setExporting(false); }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-700">
            <ShieldCheck className="h-3.5 w-3.5" /> <Tx text="Audit va xavfsizlik" />
          </div>
          <h2 className="text-xl font-bold text-slate-950"><Tx text="Faoliyat tarixi" /></h2>
          <p className="mt-1 text-sm text-slate-500"><Tx text="Markazdagi muhim amallar, o‘zgarishlar va xavfsizlik hodisalari." /></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /><Tx text="Yangilash" />
          </button>
          <button onClick={() => void handleExport()} disabled={exporting || total === 0} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-blue-900 disabled:opacity-50">
            <Download className="h-3.5 w-3.5" />{exporting ? <Tx text="Tayyorlanmoqda..." /> : <Tx text="CSV eksport" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500"><Tx text="Jami audit yozuvlari" /></span><Activity className="h-4 w-4 text-blue-600" /></div><div className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">{total.toLocaleString()}</div></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500"><Tx text="Joriy sahifa" /></span><FileText className="h-4 w-4 text-violet-600" /></div><div className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">{items.length}</div></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500"><Tx text="Sahifalar" /></span><CalendarClock className="h-4 w-4 text-emerald-600" /></div><div className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">{pages}</div></div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800"><Filter className="h-4 w-4 text-slate-500" /><Tx text="Audit filtrlari" /></div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text="Qidirish" /></span><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }} placeholder={translateStaticText('Amal, xodim yoki ID...')} className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-blue-400" /></div></label>
          <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text="Amal turi" /></span><input value={actionDraft} onChange={(e) => setActionDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }} placeholder="Masalan: STUDENT_CREATED" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-blue-400" /></label>
          <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text="Modul" /></span><AppSelect value={moduleDraft} onChange={(e) => setModuleDraft(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"><option value="">Barcha modullar</option>{moduleOptions.slice(1).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</AppSelect></label>
          {isOwner && <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text="Filial" /></span><AppSelect value={branchDraft} onChange={(e) => setBranchDraft(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"><option value="">Barcha filiallar</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</AppSelect></label>}
          <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text="Dan" /></span><input type="date" value={fromDraft} onChange={(e) => setFromDraft(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-blue-400" /></label>
          <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text="Gacha" /></span><input type="date" value={toDraft} onChange={(e) => setToDraft(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-blue-400" /></label>
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-2"><button onClick={clearFilters} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Tx text="Tozalash" /></button><button onClick={applyFilters} className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"><Tx text="Filtrlarni qo‘llash" /></button></div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5"><div className="text-sm font-bold text-slate-800"><Tx text="Audit yozuvlari" /></div><div className="text-[11px] text-slate-500 tabular-nums">{rangeLabel}</div></div>
        {loading ? <div className="flex items-center justify-center gap-2 p-12 text-xs text-slate-500"><RefreshCw className="h-4 w-4 animate-spin"/><Tx text="Faoliyat tarixi yuklanmoqda..." /></div>
          : items.length === 0 ? <div className="flex flex-col items-center justify-center p-12 text-center"><Activity className="mb-3 h-8 w-8 text-slate-300"/><div className="text-sm font-semibold text-slate-700"><Tx text="Audit yozuvlari topilmadi" /></div><p className="mt-1 max-w-md text-xs text-slate-500"><Tx text="Tanlangan filtrlar bo‘yicha faoliyat tarixi mavjud emas." /></p></div>
          : <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left"><thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3 font-bold"><Tx text="Sana va vaqt" /></th><th className="px-4 py-3 font-bold"><Tx text="Amal" /></th><th className="px-4 py-3 font-bold"><Tx text="Obyekt" /></th><th className="px-4 py-3 font-bold"><Tx text="Bajargan xodim" /></th><th className="px-4 py-3 font-bold"><Tx text="Filial" /></th><th className="px-4 py-3 font-bold"><Tx text="Tarmoq" /></th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 tabular-nums">{formatDate(item.createdAt, locale)}</td><td className="px-4 py-3"><span className={`inline-flex max-w-[250px] rounded-lg border px-2.5 py-1 text-[10px] font-bold ${getActionTone(item.action)}`}>{humanizeAction(item.action)}</span><div className="mt-1 text-[10px] text-slate-400">{item.actorRole ?? 'SYSTEM'}</div></td><td className="px-4 py-3"><div className="text-xs font-semibold text-slate-700">{item.entityType}</div><div className="mt-0.5 max-w-[190px] truncate text-[10px] text-slate-400">{item.entityId ?? '—'}</div>{metadataSummary(item.metadata) && <details className="mt-1 max-w-[280px]"><summary className="cursor-pointer text-[10px] font-semibold text-blue-700"><Tx text="Tafsilotlar" /></summary><pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-2 text-[10px] text-slate-600">{JSON.stringify(item.metadata, null, 2)}</pre></details>}</td><td className="px-4 py-3"><div className="flex items-center gap-2 text-xs font-semibold text-slate-700"><UserRound className="h-3.5 w-3.5 text-slate-400"/>{item.actor?.fullName ?? 'Tizim'}</div></td><td className="px-4 py-3 text-xs text-slate-600">{item.branch?.name ?? '—'}</td><td className="px-4 py-3"><div className="text-xs text-slate-600">{item.ipAddress ?? '—'}</div><div className="mt-0.5 max-w-[180px] truncate text-[10px] text-slate-400" title={item.userAgent ?? ''}>{item.userAgent ?? ''}</div></td></tr>)}</tbody></table></div>}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 sm:px-5"><div className="text-[11px] text-slate-500">{rangeLabel}</div><div className="flex items-center gap-2"><button disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40"><ChevronLeft className="h-3.5 w-3.5"/><Tx text="Oldingi" /></button><span className="text-xs font-semibold text-slate-600 tabular-nums">{page} / {pages}</span><button disabled={page >= pages || loading} onClick={() => setPage((current) => Math.min(pages, current + 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40"><Tx text="Keyingi"/><ChevronRight className="h-3.5 w-3.5"/></button></div></div>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-400"><Tx text="Audit yozuvlari serverda tashkilot bo‘yicha ajratiladi. Ushbu sahifada yozuvlarni o‘zgartirish yoki o‘chirish imkoniyati mavjud emas. Maxfiy kalitlar va parollar jurnalga kiritilmaydi." /></p>
    </section>
  );
};
