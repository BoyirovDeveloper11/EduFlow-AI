import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { useEffect, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Clock3,
  CreditCard,
  Eye,
  Filter,
  History,
  LoaderCircle,
  MessageCircle,
  Play,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  Workflow,
  ClipboardCheck,
  X,
} from 'lucide-react';
import {
  deleteAutomationRun,
  fetchAutomationOverview,
  runAutomationsNow,
  sendAutomationTestMessage,
  updateAutomationRule,
  updateAutomationSettings,
  type AutomationOverview,
  type AutomationRuleKey,
  type AutomationRunItem,
  type AutomationRunStatus,
} from '../services/automations';

type RuleDisplay = {
  key: AutomationRuleKey;
  icon: LucideIcon;
  category: string;
  impact: string;
};

type RunFilter = 'ALL' | AutomationRunStatus;

const ruleDisplays: RuleDisplay[] = [
  { key: 'AUTO_ASSIGN_NEW_LEADS', icon: Users, category: 'CRM', impact: 'Biriktirilmagan yangi lidlarni filialdagi eng kam yuklamali faol menejerga beradi.' },
  { key: 'LEAD_FOLLOWUP_DIGEST', icon: BellRing, category: 'CRM', impact: 'Belgilangan muddatdan beri yangilanmagan lidlar haqida xodimlarga eslatma yuboradi.' },
  { key: 'PAYMENT_DEBT_DIGEST', icon: CreditCard, category: 'Moliya', impact: 'Faol yozilishlar bo‘yicha amaldagi qarzdorlikni hisoblaydi.' },
  { key: 'ATTENDANCE_ABSENCE_DIGEST', icon: ClipboardCheck, category: 'Ta’lim', impact: 'Bugungi kelmaganlar sonini ichki xodimlar bildirishnomasiga yuboradi.' },
];

function formatDate(value: string | null) {
  if (!value) return 'Hali bajarilmagan';
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function statusLabel(status: AutomationRunItem['status']) {
  if (status === 'SUCCESS') return { label: 'Bajarildi', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
  if (status === 'FAILED') return { label: 'Xatolik', className: 'border-rose-200 bg-rose-50 text-rose-700' };
  if (status === 'SKIPPED') return { label: 'O‘tkazildi', className: 'border-amber-200 bg-amber-50 text-amber-800' };
  return { label: 'Jarayonda', className: 'border-sky-200 bg-sky-50 text-sky-800' };
}

const filterOptions: Array<{ id: RunFilter; label: string }> = [
  { id: 'ALL', label: 'Barchasi' },
  { id: 'SUCCESS', label: 'Bajarildi' },
  { id: 'FAILED', label: 'Xatolik' },
  { id: 'SKIPPED', label: 'O‘tkazildi' },
  { id: 'PROCESSING', label: 'Jarayonda' },
];

export const AutomationsPage: React.FC<{ canManage: boolean }> = ({ canManage }) => {
  const [overview, setOverview] = useState<AutomationOverview | null>(null);
  const [settings, setSettings] = useState({ telegramChatId: '', leadIdleHours: 24 });
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [busyRule, setBusyRule] = useState<AutomationRuleKey | null>(null);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [runningNow, setRunningNow] = useState(false);
  const [deletingRunId, setDeletingRunId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AutomationRunItem | null>(null);
  const [selectedRun, setSelectedRun] = useState<AutomationRunItem | null>(null);
  const [showRunConfirm, setShowRunConfirm] = useState(false);
  const [runFilter, setRunFilter] = useState<RunFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await fetchAutomationOverview();
      setOverview(data);
      setSettings(data.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avtomatlashtirish ma’lumotlarini yuklab bo‘lmadi.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const enabledCount = useMemo(() => overview?.rules.filter((rule) => rule.enabled).length ?? 0, [overview]);
  const ruleByKey = useMemo(() => new Map((overview?.rules ?? []).map((rule) => [rule.key, rule] as const)), [overview]);
  const runs = overview?.runs ?? [];
  const failedCount = runs.filter((run) => run.status === 'FAILED').length;
  const successCount = runs.filter((run) => run.status === 'SUCCESS').length;
  const visibleRuns = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    return runs.filter((run) => {
      const matchesStatus = runFilter === 'ALL' || run.status === runFilter;
      const title = ruleByKey.get(run.ruleKey)?.title ?? run.ruleKey;
      const matchesSearch = !query || `${title} ${run.message} ${run.channel} ${run.errorMessage ?? ''}`.toLocaleLowerCase().includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [runs, runFilter, searchTerm, ruleByKey]);

  const handleSaveSettings = async () => {
    setSavingSettings(true); setError(''); setNotice('');
    try {
      const saved = await updateAutomationSettings(settings);
      setSettings(saved);
      await load(true);
      setNotice('Bildirishnoma sozlamalari saqlandi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sozlamalarni saqlab bo‘lmadi.');
    } finally { setSavingSettings(false); }
  };

  const handleToggleRule = async (key: AutomationRuleKey, enabled: boolean) => {
    setBusyRule(key); setError(''); setNotice('');
    try {
      await updateAutomationRule(key, enabled);
      await load(true);
      setNotice(enabled ? 'Avtomatlashtirish yoqildi.' : 'Avtomatlashtirish o‘chirildi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Qoidani yangilab bo‘lmadi.');
    } finally { setBusyRule(null); }
  };

  const handleTestTelegram = async () => {
    setTestingTelegram(true); setError(''); setNotice('');
    try {
      await sendAutomationTestMessage();
      setNotice('Test xabar Telegram chatiga yuborildi.');
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test xabar yuborilmadi.');
    } finally { setTestingTelegram(false); }
  };

  const handleRunNow = async () => {
    setRunningNow(true); setError(''); setNotice('');
    try {
      const result = await runAutomationsNow();
      await load(true);
      setNotice(`Tekshiruv yakunlandi. ${result.assignedLeads} ta yangi lid avtomatik biriktirildi.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avtomatlashtirishni ishga tushirib bo‘lmadi.');
    } finally { setRunningNow(false); setShowRunConfirm(false); }
  };

  const handleHideRun = async () => {
    if (!deleteTarget) return;
    setDeletingRunId(deleteTarget.id); setError(''); setNotice('');
    try {
      await deleteAutomationRun(deleteTarget.id);
      setDeleteTarget(null);
      if (selectedRun?.id === deleteTarget.id) setSelectedRun(null);
      await load(true);
      setNotice('Yozuv tarixdan olib tashlandi. Avtomatlashtirishning takroriy yuborishdan himoya yozuvi saqlanadi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tarix yozuvini olib tashlab bo‘lmadi.');
    } finally { setDeletingRunId(null); }
  };

  return (
    <div className="space-y-4 pb-10">
      <header className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-700">Smart Automation Center</div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950"><Tx text={"Avtomatlashtirish markazi"} /></h2>
          <p className="mt-1 text-xs text-slate-500"><Tx text={"CRM, moliya va davomat vazifalarini bitta markazdan boshqaring."} /></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] font-semibold text-slate-600"><Workflow className="h-4 w-4 text-violet-600" /> {enabledCount}/4 qoida faol</div>
          {canManage && <button type="button" onClick={() => setShowRunConfirm(true)} disabled={runningNow || loading} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#172f72] disabled:opacity-60"><Play className="h-4 w-4" /><Tx text={"Hozir tekshirish"} /></button>}
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /><Tx text={"Yangilash"} /></button>
        </div>
      </header>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span className="flex-1">{translateStaticText(error)}</span><button type="button" onClick={() => setError('')} aria-label="Xabarni yopish"><X className="h-4 w-4" /></button></div>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /><span className="flex-1">{translateStaticText(notice)}</span><button type="button" onClick={() => setNotice('')} aria-label="Xabarni yopish"><X className="h-4 w-4" /></button></div>}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Workflow className="h-4 w-4" /></span><span><span className="block text-[10px] font-semibold text-slate-500">Faol qoidalar</span><span className="block text-xl font-bold text-slate-900">{enabledCount}<span className="ml-1 text-xs font-medium text-slate-400">/ 4</span></span></span></div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-4 w-4" /></span><span><span className="block text-[10px] font-semibold text-slate-500">Oxirgi 40 yozuvda bajarildi</span><span className="block text-xl font-bold text-slate-900">{successCount}</span></span></div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700"><AlertCircle className="h-4 w-4" /></span><span><span className="block text-[10px] font-semibold text-slate-500">Oxirgi 40 yozuvda xato</span><span className="block text-xl font-bold text-slate-900">{failedCount}</span></span></div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.8fr)]">
        <section className="space-y-3">
          <div className="flex items-center justify-between"><h3 className="text-sm font-bold text-slate-900"><Tx text={"Avtomatlashtirish qoidalari"} /></h3><span className="text-[10px] text-slate-400">4 ta qoida</span></div>
          {loading && !overview ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500"><LoaderCircle className="mx-auto mb-2 h-5 w-5 animate-spin" /><Tx text={"Yuklanmoqda..."} /></div> : (
            <div className="space-y-2.5">
              {ruleDisplays.map((display) => {
                const rule = ruleByKey.get(display.key);
                const Icon = display.icon;
                const enabled = Boolean(rule?.enabled);
                return <details key={display.key} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Icon className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold text-slate-900">{rule?.title ?? display.category}</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-500">{display.category}</span></span><span className="mt-1 block truncate text-[10px] text-slate-500">{display.impact}</span></span>
                    <span className={`hidden rounded-full px-2 py-1 text-[9px] font-bold sm:inline-flex ${enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{enabled ? 'Faol' : 'O‘chiq'}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0"><p className="text-[11px] leading-relaxed text-slate-600">{rule?.description}</p><p className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-400"><Clock3 className="h-3 w-3" /> Oxirgi ishga tushish: {formatDate(rule?.lastExecutedAt ?? null)}</p></div>
                    {canManage ? <button type="button" role="switch" aria-checked={enabled} aria-label={`${rule?.title ?? 'Avtomatlashtirish'} ${enabled ? 'o‘chirish' : 'yoqish'}`} disabled={busyRule === display.key || loading} onClick={() => void handleToggleRule(display.key, !enabled)} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${enabled ? 'bg-emerald-600' : 'bg-slate-300'}`}>{busyRule === display.key ? <LoaderCircle className="absolute left-3 top-1 h-4 w-4 animate-spin text-white" /> : <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />}</button> : <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{enabled ? 'Faol' : 'O‘chiq'}</span>}
                  </div>
                </details>;
              })}
            </div>
          )}
        </section>

        <aside className="space-y-3">
          <details open className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700"><MessageCircle className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block text-xs font-bold text-slate-900">Telegram bildirishnomalari</span><span className="mt-0.5 block text-[10px] text-slate-500">Umumiy xodimlar guruhi</span></span><span className={`h-2 w-2 rounded-full ${overview?.telegramConnected ? 'bg-emerald-500' : 'bg-rose-500'}`} /><ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" /></summary>
            <div className="space-y-3 border-t border-slate-100 p-4">
              <div className="flex items-center justify-between text-[10px]"><span className="text-slate-500">Telegram bot holati</span><span className={overview?.telegramConnected ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>{overview?.telegramConnected ? 'Ulangan' : 'Ulanmagan'}</span></div>
              <label className="block space-y-1.5"><span className="text-xs font-semibold text-slate-700">Umumiy guruh / chat ID</span><input disabled={!canManage} inputMode="numeric" value={settings.telegramChatId} onChange={(event) => setSettings((current) => ({ ...current, telegramChatId: event.target.value }))} placeholder={translateStaticText('Masalan: 123456789 yoki -100...')} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50" /><span className="block text-[10px] leading-relaxed text-slate-400">Botga Telegram orqali /start yuboring. Guruh uchun botni guruhga qo‘shing va guruh chat ID'sini kiriting.</span></label>
              <label className="block space-y-1.5"><span className="text-xs font-semibold text-slate-700">Lid javobsiz qolish muddati</span><div className="flex items-center gap-2"><input disabled={!canManage} type="number" min={1} max={168} value={settings.leadIdleHours} onChange={(event) => setSettings((current) => ({ ...current, leadIdleHours: Number(event.target.value) }))} className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50" /><span className="text-xs text-slate-500">soat (1–168)</span></div></label>
              {canManage && <div className="flex flex-wrap gap-2"><button type="button" onClick={() => void handleSaveSettings()} disabled={savingSettings || loading} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{savingSettings ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Saqlash</button><button type="button" onClick={() => void handleTestTelegram()} disabled={testingTelegram || !overview?.telegramConnected || !settings.telegramChatId.trim()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{testingTelegram ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Test yuborish</button></div>}
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3"><p className="text-[10px] leading-relaxed text-slate-500">Shaxsiy xodim chatlari uchun xodimni Telegram bilan xavfsiz bog‘lash va har bir qoida bo‘yicha qabul qiluvchilarni belgilash alohida sozlama sifatida qo‘shiladi. Hozirgi maydon umumiy chatni boshqaradi.</p></div>
            </div>
          </details>

          <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-card">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden"><ShieldCheck className="h-4 w-4 text-slate-600" /><span className="flex-1 text-xs font-bold text-slate-800">Xavfsizlik va boshqaruv</span><ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" /></summary>
            <p className="border-t border-slate-200 px-4 py-3 text-[11px] leading-relaxed text-slate-500">Avtomatik xabarlar faqat tashkilot xodimi belgilagan Telegram chatiga yuboriladi. Xabarlarda o‘quvchilarning ismi va telefon raqami ko‘rsatilmaydi. Avtomatlashtirishni faqat OWNER yoki ADMIN boshqarishi mumkin.</p>
          </details>
        </aside>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><History className="h-4 w-4 text-slate-500" /><h3 className="text-sm font-bold text-slate-900"><Tx text={"Bajarilgan ishlar tarixi"} /></h3><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-500">{runs.length}/40</span></div><span className="text-[10px] text-slate-400">Yozuvni o‘chirish avtomatlashtirish qoidasini o‘chirmaydi</span></div>
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative min-w-0 flex-1 lg:max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Tarixdan qidirish..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-blue-600" /></div>
            <div className="flex flex-wrap items-center gap-1.5"><span className="mr-1 inline-flex items-center gap-1 text-[10px] text-slate-400"><Filter className="h-3 w-3" /> Filtr</span>{filterOptions.map((option) => <button key={option.id} type="button" onClick={() => setRunFilter(option.id)} className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition ${runFilter === option.id ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{option.label}</button>)}</div>
          </div>
        </div>
        {loading && !overview ? <div className="p-8 text-center text-sm text-slate-500"><LoaderCircle className="mx-auto mb-2 h-5 w-5 animate-spin" />Yuklanmoqda...</div> : visibleRuns.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full table-fixed text-left">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400"><tr><th className="w-[23%] px-5 py-3 font-semibold">Vazifa</th><th className="w-[15%] px-3 py-3 font-semibold">Holat</th><th className="px-3 py-3 font-semibold">Natija</th><th className="w-[18%] px-3 py-3 font-semibold">Vaqt</th><th className="w-[88px] px-4 py-3 text-right font-semibold">Amal</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{visibleRuns.map((run) => { const status = statusLabel(run.status); const title = ruleByKey.get(run.ruleKey)?.title ?? run.ruleKey; return <tr key={run.id} className="align-middle hover:bg-slate-50/70"><td className="px-5 py-3"><div className="truncate text-xs font-semibold text-slate-800" title={title}>{title}</div><div className="mt-0.5 text-[10px] text-slate-400">{run.channel}</div></td><td className="px-3 py-3"><span className={`inline-flex rounded-full border px-2 py-1 text-[9px] font-bold ${status.className}`}>{status.label}</span></td><td className="px-3 py-3"><p className="max-w-[460px] truncate text-xs text-slate-500" title={run.message}>{run.message}</p>{run.errorMessage && <p className="mt-0.5 max-w-[460px] truncate text-[10px] text-rose-600" title={run.errorMessage}>{run.errorMessage}</p>}</td><td className="px-3 py-3 text-[10px] text-slate-400">{formatDate(run.createdAt)}</td><td className="px-4 py-3"><div className="flex items-center justify-end gap-1"><button type="button" onClick={() => setSelectedRun(run)} title="Tafsilotlarni ko‘rish" aria-label="Tafsilotlarni ko‘rish" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Eye className="h-4 w-4" /></button>{canManage && run.status !== 'PROCESSING' && <button type="button" onClick={() => setDeleteTarget(run)} title="Tarixdan olib tashlash" aria-label="Tarixdan olib tashlash" className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>}</div></td></tr>; })}</tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 md:hidden">{visibleRuns.map((run) => { const status = statusLabel(run.status); const title = ruleByKey.get(run.ruleKey)?.title ?? run.ruleKey; return <article key={run.id} className="space-y-2 px-4 py-3.5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-slate-800">{title}</p><p className="mt-0.5 text-[10px] text-slate-400">{run.channel} · {formatDate(run.createdAt)}</p></div><span className={`shrink-0 rounded-full border px-2 py-1 text-[9px] font-bold ${status.className}`}>{status.label}</span></div><p className="max-h-10 overflow-hidden text-xs leading-relaxed text-slate-500">{run.message}</p><div className="flex justify-end gap-1"><button type="button" onClick={() => setSelectedRun(run)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[10px] font-semibold text-slate-600"><Eye className="mr-1 inline h-3 w-3" />Tafsilot</button>{canManage && run.status !== 'PROCESSING' && <button type="button" onClick={() => setDeleteTarget(run)} className="rounded-lg border border-rose-200 px-3 py-1.5 text-[10px] font-semibold text-rose-700"><Trash2 className="mr-1 inline h-3 w-3" />O‘chirish</button>}</div></article>; })}</div>
          </>
        ) : <div className="px-5 py-10 text-center"><History className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-600">{runs.length ? 'Tanlangan filtr bo‘yicha yozuv topilmadi' : 'Hali avtomatlashtirish yozuvlari yo‘q'}</p><p className="mt-1 text-xs text-slate-400">{runs.length ? 'Filtr yoki qidiruv so‘zini o‘zgartiring.' : 'Qoidani yoqing. Tizim ishga tushirgach natijalar shu yerda ko‘rinadi.'}</p></div>}
      </section>

      {selectedRun && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedRun(null); }}><section role="dialog" aria-modal="true" aria-labelledby="automation-run-detail-title" className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"><div className="flex items-start justify-between gap-3"><div><h3 id="automation-run-detail-title" className="text-sm font-bold text-slate-900">{ruleByKey.get(selectedRun.ruleKey)?.title ?? selectedRun.ruleKey}</h3><p className="mt-1 text-[10px] text-slate-400">{formatDate(selectedRun.createdAt)} · {selectedRun.channel}</p></div><button type="button" onClick={() => setSelectedRun(null)} aria-label="Yopish" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div><div className="mt-4"><span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusLabel(selectedRun.status).className}`}>{statusLabel(selectedRun.status).label}</span></div><div className="mt-3 rounded-xl bg-slate-50 p-3.5"><p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700">{selectedRun.message}</p></div>{selectedRun.errorMessage && <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5"><p className="text-[10px] font-bold text-rose-700">Xatolik tafsiloti</p><p className="mt-1 whitespace-pre-wrap break-words text-xs text-rose-700">{selectedRun.errorMessage}</p></div>}<div className="mt-4 flex justify-end"><button type="button" onClick={() => setSelectedRun(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Yopish</button></div></section></div>}

      {deleteTarget && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingRunId) setDeleteTarget(null); }}><section role="alertdialog" aria-modal="true" aria-labelledby="automation-delete-title" aria-describedby="automation-delete-description" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="h-5 w-5" /></div><h3 id="automation-delete-title" className="mt-3 text-sm font-bold text-slate-900">Tarix yozuvini olib tashlash</h3><p id="automation-delete-description" className="mt-1 text-xs leading-relaxed text-slate-500">Ushbu bajarilish yozuvi tarix ro‘yxatidan yashiriladi. CRM, moliya, davomat ma’lumotlari va avtomatlashtirish qoidasi o‘zgarmaydi; takroriy yuborishni oldini oluvchi texnik yozuv saqlanadi.</p><p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs font-semibold text-slate-700">{ruleByKey.get(deleteTarget.ruleKey)?.title ?? deleteTarget.ruleKey}</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setDeleteTarget(null)} disabled={Boolean(deletingRunId)} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">Bekor qilish</button><button type="button" onClick={() => void handleHideRun()} disabled={Boolean(deletingRunId)} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50">{deletingRunId ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Olib tashlash</button></div></section></div>}

      {showRunConfirm && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !runningNow) setShowRunConfirm(false); }}><section role="alertdialog" aria-modal="true" aria-labelledby="automation-run-confirm-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Play className="h-5 w-5" /></div><h3 id="automation-run-confirm-title" className="mt-3 text-sm font-bold text-slate-900">Avtomatlashtirishni hozir tekshirish</h3><p className="mt-1 text-xs leading-relaxed text-slate-500">Yoqilgan qoidalar hozirgi ma’lumotlar bo‘yicha bajariladi. Yangi lidlar biriktirilishi va shartga mos bo‘lsa Telegram bildirishnomalari yuborilishi mumkin.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setShowRunConfirm(false)} disabled={runningNow} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600">Bekor qilish</button><button type="button" onClick={() => void handleRunNow()} disabled={runningNow} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-3.5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{runningNow ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Tasdiqlash</button></div></section></div>}
    </div>
  );
};
