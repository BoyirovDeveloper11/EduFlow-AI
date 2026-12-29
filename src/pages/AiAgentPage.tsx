import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  History,
  LoaderCircle,
  MessageCircle,
  Plus,
  Send,
  Settings2,
  Sparkles,
  UserRound,
  Users,
  WandSparkles,
} from 'lucide-react';
import {
  fetchAiAgentOverview,
  fetchAiConversation,
  fetchAiConversations,
  sendAiAgentMessage,
  testAiAgentConnection,
  updateAiAgentSettings,
  type AiAgentOverview,
  type AiAgentSettings,
  type AiAgentTone,
  type AiDemoConversationSummary,
} from '../services/ai-agent';

type ChatMessage = { role: 'USER' | 'ASSISTANT'; content: string; id: string };

const toneOptions: Array<{ id: AiAgentTone; title: string; description: string }> = [
  { id: 'FRIENDLY', title: 'Samimiy', description: 'O‘quvchi va ota-onalar bilan iliq, tushunarli muloqot.' },
  { id: 'EXPERT', title: 'Ekspert', description: 'Kurslar va qabul jarayoni haqida professional ohang.' },
  { id: 'CONCISE', title: 'Qisqa', description: 'Qisqa javoblar va aniq keyingi qadam.' },
];

const defaultSettings: AiAgentSettings = {
  isEnabled: false,
  tone: 'FRIENDLY',
  autoCreateLead: true,
  askPhoneBeforePrice: false,
  handoffOnDiscountAsk: true,
  uzbekAndRussianAuto: true,
  faqText: null,
};

function money(value: number, currency = 'UZS') {
  const formatted = new Intl.NumberFormat(getActiveIntlLocale(), { maximumFractionDigits: 0 }).format(value);
  if (currency === 'USD') return `$${formatted}`;
  if (currency === 'RUB') return `${formatted} ₽`;
  return `${formatted} so‘m`;
}

function formatConversationDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sana noma’lum';
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
}

function AccordionHeading({ icon: Icon, title, description, trailing }: {
  icon: React.ElementType;
  title: string;
  description?: string;
  trailing?: React.ReactNode;
}) {
  return (
    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-violet-700"><Icon className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold text-slate-900">{title}</span>
        {description && <span className="mt-0.5 block truncate text-[10px] text-slate-500">{description}</span>}
      </span>
      {trailing}
      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
    </summary>
  );
}

export const AiAgentPage: React.FC = () => {
  const [overview, setOverview] = useState<AiAgentOverview | null>(null);
  const [settings, setSettings] = useState<AiAgentSettings>(defaultSettings);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [conversationHistory, setConversationHistory] = useState<AiDemoConversationSummary[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadingConversationId, setLoadingConversationId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lastMode, setLastMode] = useState<'openai' | 'local' | null>(null);
  const messageEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const refreshConversationHistory = async () => {
    const data = await fetchAiConversations(30);
    setConversationHistory(data);
  };

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAiAgentOverview();
      setOverview(data);
      setSettings(data.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI Agent ma’lumotlarini yuklab bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
    void refreshConversationHistory().catch(() => undefined);
  }, []);
  useEffect(() => { messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, sending]);

  const updateSetting = <K extends keyof AiAgentSettings>(key: K, value: AiAgentSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = await updateAiAgentSettings(settings);
      setSettings(saved);
      const data = await fetchAiAgentOverview();
      setOverview(data);
      setNotice('AI Agent sozlamalari saqlandi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sozlamalarni saqlab bo‘lmadi.');
    } finally { setSaving(false); }
  };

  const handleTestConnection = async () => {
    setTestingConnection(true); setError(''); setNotice('');
    try {
      const result = await testAiAgentConnection();
      const latest = await fetchAiAgentOverview();
      setOverview(latest);
      if (result.ok) {
        setNotice(`AI API muvaffaqiyatli ulandi (${result.model}). Test sarfi: $${(result.usage?.estimatedCostUsd ?? 0).toFixed(6)}.`);
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI API ulanishini tekshirib bo‘lmadi.');
    } finally { setTestingConnection(false); }
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    if (inputRef.current) inputRef.current.style.height = '46px';
    setError(''); setNotice(''); setSending(true);
    const localId = `user-${Date.now()}`;
    setMessages((current) => [...current, { id: localId, role: 'USER', content: text }]);
    try {
      const result = await sendAiAgentMessage({ conversationId, message: text });
      setConversationId(result.conversationId);
      setLastMode(result.mode);
      setMessages((current) => [...current, { id: `assistant-${Date.now()}`, role: 'ASSISTANT', content: result.reply }]);
      void refreshConversationHistory().catch(() => undefined);
      if (result.mode === 'local') setNotice('Bu javob mahalliy sinov mexanizmi orqali yaratildi; OpenAI API javobi emas.');
      if (result.leadCreated) {
        setNotice('Yangi lid CRM bazasiga muvaffaqiyatli qo‘shildi.');
        const latest = await fetchAiAgentOverview();
        setOverview(latest);
      } else if (result.leadId) {
        setNotice('Bu telefon raqami avval CRM bazasida bor edi. Murojaat mavjud lidga biriktirildi.');
        const latest = await fetchAiAgentOverview();
        setOverview(latest);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI Agent javob bera olmadi.');
      setMessages((current) => current.filter((message) => message.id !== localId));
      setInput(text);
    } finally { setSending(false); }
  };

  const openSavedConversation = async (item: AiDemoConversationSummary) => {
    if (loadingConversationId || sending) return;
    setLoadingConversationId(item.id);
    setError('');
    setNotice('');
    try {
      const saved = await fetchAiConversation(item.id);
      setConversationId(saved.id);
      setMessages(saved.messages
        .filter((message) => message.role === 'USER' || message.role === 'ASSISTANT')
        .map((message) => ({ id: message.id, role: message.role as 'USER' | 'ASSISTANT', content: message.content })));
      setLastMode(null);
      setHistoryOpen(false);
      setNotice('Oldingi sinov suhbati ochildi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suhbat tarixini ochib bo‘lmadi.');
    } finally {
      setLoadingConversationId(null);
    }
  };

  const startNewChat = () => {
    setConversationId(undefined);
    setMessages([]);
    setHistoryOpen(false);
    setLastMode(null);
    setInput('');
    if (inputRef.current) inputRef.current.style.height = '46px';
    setNotice('Yangi sinov suhbati boshlandi.');
    setError('');
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
    event.currentTarget.style.height = '46px';
    event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 112)}px`;
  };

  const activeCourses = overview?.courses ?? [];
  const budgetReached = Boolean(overview?.usageThisMonth?.budgetReached || overview?.platformBudgetReached);
  const usage = overview?.usageThisMonth;

  if (loading) {
    return <div className="flex min-h-[300px] items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle className="h-5 w-5 animate-spin" /> <Tx text={"AI Agent yuklanmoqda..."} /></div>;
  }

  return (
    <div className="space-y-4 pb-8">
      <header className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-900 to-violet-600 text-white shadow-sm"><Bot className="h-5 w-5" /></div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-base font-bold tracking-tight text-slate-950"><Tx text={"AI Enrollment Agent"} /></h2><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${settings.isEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{settings.isEnabled ? 'Faol' : 'O‘chiq'}</span></div>
            <p className="mt-0.5 text-xs text-slate-500"><Tx text={"Telegram murojaatlarini qabul qiluvchi va CRM lidlariga aylantiruvchi yordamchi."} /></p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => void loadOverview()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"><Activity className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /><span className="hidden sm:inline">Yangilash</span></button>
          <button type="button" onClick={() => void handleSave()} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-900 disabled:opacity-50">{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} <Tx text={"Saqlash"} /></button>
        </div>
      </header>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(error)}</div>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(notice)}</div>}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><MessageCircle className="h-4 w-4" /></span><span className="min-w-0"><span className="block text-[10px] font-semibold text-slate-500">Suhbatlar</span><span className="block text-xl font-bold text-slate-900">{overview?.stats.conversations ?? 0}</span></span><span className="ml-auto text-[10px] text-slate-400">Jami</span></div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><UserRound className="h-4 w-4" /></span><span className="min-w-0"><span className="block text-[10px] font-semibold text-slate-500">Saralangan</span><span className="block text-xl font-bold text-slate-900">{overview?.stats.qualified ?? 0}</span></span><span className="ml-auto text-[10px] text-slate-400">CRM</span></div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Users className="h-4 w-4" /></span><span className="min-w-0"><span className="block text-[10px] font-semibold text-slate-500">AI lidlar</span><span className="block text-xl font-bold text-slate-900">{overview?.stats.leads ?? 0}</span></span><span className="ml-auto text-[10px] text-slate-400">Agent</span></div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(340px,0.88fr)_minmax(0,1.12fr)]">
        <div className="space-y-3">
          <details open className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <AccordionHeading icon={Bot} title="Agent holati va API" description="Telegram, model va sarf nazorati" trailing={<span className={`rounded-full px-2 py-1 text-[9px] font-bold ${overview?.telegramConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{overview?.telegramConnected ? 'Telegram ulangan' : 'Telegram ulanmagan'}</span>} />
            <div className="space-y-3 border-t border-slate-100 p-4">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <span><span className="block text-xs font-bold text-slate-800">AI Agentni yoqish</span><span className="mt-0.5 block text-[10px] leading-relaxed text-slate-500">Yoqilganda ulangan Telegram bot yangi murojaatlarga javob beradi.</span></span>
                <input type="checkbox" checked={settings.isEnabled} onChange={(event) => updateSetting('isEnabled', event.target.checked)} className="h-4 w-4 shrink-0 accent-blue-800" />
              </label>
              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div className={`rounded-xl border p-3 ${overview?.telegramConnected ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}><div className="font-bold">Telegram bot</div><div className="mt-1">{overview?.telegramConnected ? 'Ulangan' : 'Hali ulanmagan'}</div></div>
                <div className={`rounded-xl border p-3 ${overview?.openAiConfigured ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-blue-200 bg-blue-50 text-blue-800'}`}><div className="font-bold">AI modeli</div><div className="mt-1">{overview?.openAiConfigured ? 'Server API kaliti sozlangan' : 'Mahalliy sinov rejimi'}</div></div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><div className="text-[11px] font-bold text-slate-800">Model: {overview?.openAiModel ?? '—'}</div><div className="mt-1 text-[10px] text-slate-500">Tashkilot limiti: ${Number(overview?.openAiMonthlyBudgetUsd ?? 0).toFixed(2)} · Umumiy limit: ${Number(overview?.openAiGlobalMonthlyBudgetUsd ?? 0).toFixed(2)}</div></div><span className={`rounded-full px-2 py-1 text-[9px] font-bold ${budgetReached ? 'bg-amber-100 text-amber-800' : 'bg-white text-slate-600'}`}>{overview?.platformBudgetReached ? 'Umumiy limit tugagan' : overview?.usageThisMonth?.budgetReached ? 'Tashkilot limiti tugagan' : 'Limit ichida'}</span></div>
                <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-lg bg-white p-2.5"><div className="text-[9px] text-slate-400">Oy boshidan taxminiy sarf</div><div className="mt-1 text-sm font-bold text-slate-900">${Number(usage?.estimatedCostUsd ?? 0).toFixed(6)}</div></div><div className="rounded-lg bg-white p-2.5"><div className="text-[9px] text-slate-400">API so‘rovlari</div><div className="mt-1 text-sm font-bold text-slate-900">{usage?.requestCount ?? 0}</div></div></div>
                <div className="mt-2 text-[10px] text-slate-500">Tokenlar: {(usage?.inputTokens ?? 0).toLocaleString(getActiveIntlLocale())} kiruvchi · {(usage?.outputTokens ?? 0).toLocaleString(getActiveIntlLocale())} chiquvchi</div>
                <button type="button" onClick={() => void handleTestConnection()} disabled={testingConnection || !overview?.openAiConfigured || budgetReached} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50">{testingConnection ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} API ulanishini tekshirish</button>
              </div>
              {overview?.openAiConfigured && <p className="text-[10px] leading-relaxed text-slate-500">AI API'ga yuborishdan oldin aniqlangan telefon, email va ism kabi kontakt ma’lumotlari tozalanadi. Sarf miqdori taxminiy.</p>}
              {settings.isEnabled && !overview?.telegramConnected && <p className="text-[10px] text-amber-700">Telegram bot ulanmagan. Avval Sozlamalar → Integratsiyalar bo‘limida botni ulang.</p>}
            </div>
          </details>

          <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <AccordionHeading icon={Sparkles} title="Muloqot uslubi" description="Agent javoblarining ohangini tanlang" />
            <div className="grid gap-2 border-t border-slate-100 p-4 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
              {toneOptions.map((tone) => <button key={tone.id} type="button" onClick={() => updateSetting('tone', tone.id)} className={`rounded-xl border p-3 text-left transition ${settings.tone === tone.id ? 'border-blue-800 bg-blue-50 ring-1 ring-blue-800' : 'border-slate-200 hover:bg-slate-50'}`}><span className="block text-xs font-bold text-slate-900">{tone.title}</span><span className="mt-1 block text-[10px] leading-relaxed text-slate-500">{tone.description}</span></button>)}
            </div>
          </details>

          <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <AccordionHeading icon={Settings2} title="Avtomatik qoidalar" description="CRM va muloqot xatti-harakatlari" />
            <div className="space-y-3 border-t border-slate-100 p-4">
              {([
                ['autoCreateLead', 'Aniq rozilikdan keyin CRM’da lid yaratish', 'Avval filial va kurs tanlanadi. Rozilikdan keyin mas’ul kontaktning ismi va telefoni olinadi; dublikat raqam mavjud lidga biriktiriladi.'],
                ['askPhoneBeforePrice', 'Narxni aytishdan oldin telefon so‘rash', 'Yoqilsa, batafsil narx javobidan oldin menejer bilan bog‘lanish uchun kontakt so‘raydi.'],
                ['handoffOnDiscountAsk', 'Chegirma so‘ralganda menejerga yo‘naltirish', 'Tasdiqlanmagan chegirma va’da qilinmaydi.'],
                ['uzbekAndRussianAuto', 'O‘zbek va rus tilini aniqlash', 'Xabar tiliga qarab javob tilini avtomatik tanlaydi.'],
              ] as const).map(([key, label, description]) => <label key={key} className="flex cursor-pointer items-start justify-between gap-3"><span><span className="block text-xs font-semibold text-slate-800">{label}</span><span className="mt-0.5 block text-[10px] leading-relaxed text-slate-500">{description}</span></span><input type="checkbox" checked={settings[key]} onChange={(event) => updateSetting(key, event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-blue-800" /></label>)}
            </div>
          </details>

          <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <AccordionHeading icon={BookOpen} title="Bilimlar bazasi" description={`${activeCourses.length} ta faol kurs · ${overview?.branches.length ?? 0} ta filial`} />
            <div className="space-y-3 border-t border-slate-100 p-4">
              <p className="text-[10px] leading-relaxed text-slate-500">Agent faol kurslar, filiallar va tasdiqlangan FAQ ma’lumotlaridan foydalanadi. Narxlarni kurs sozlamalarida yangilang.</p>
              <details className="group rounded-xl border border-slate-200">
                <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-xs font-semibold text-slate-800 [&::-webkit-details-marker]:hidden"><span>Kurslar ({activeCourses.length})</span><ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform group-open:rotate-180" /></summary>
                <div className="space-y-2 border-t border-slate-100 p-3">{activeCourses.length ? activeCourses.map((course) => <div key={course.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5"><span className="min-w-0"><span className="block text-xs font-semibold text-slate-800">{course.name}</span>{overview?.branches.find((branch) => branch.id === course.branchId)?.name && <span className="block text-[10px] text-slate-500">{overview.branches.find((branch) => branch.id === course.branchId)?.name}</span>}{course.durationWeeks && <span className="mt-0.5 block text-[10px] text-slate-400">{course.durationWeeks} hafta</span>}</span><span className="shrink-0 text-xs font-bold text-slate-900">{money(course.price, course.currency)}/oy</span></div>) : <p className="text-xs text-slate-500">Hozircha faol kurs yo‘q.</p>}</div>
              </details>
              <details className="group rounded-xl border border-slate-200">
                <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-xs font-semibold text-slate-800 [&::-webkit-details-marker]:hidden"><span>Filiallar ({overview?.branches.length ?? 0})</span><ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform group-open:rotate-180" /></summary>
                <div className="space-y-2 border-t border-slate-100 p-3">{overview?.branches.map((branch) => <div key={branch.id} className="rounded-lg bg-slate-50 px-3 py-2"><p className="text-xs font-semibold text-slate-800">{branch.name}</p>{branch.address && <p className="mt-0.5 text-[10px] text-slate-500">{branch.address}</p>}</div>)}</div>
              </details>
              <details className="group rounded-xl border border-slate-200" open>
                <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-xs font-semibold text-slate-800 [&::-webkit-details-marker]:hidden"><span>Markaz FAQ va tasdiqlangan javoblar</span><ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform group-open:rotate-180" /></summary>
                <div className="border-t border-slate-100 p-3">
                  <p className="mb-2 text-[10px] leading-relaxed text-slate-500">Faqat aniq tasdiqlangan ma’lumotlarni yozing. AI bu matndan tashqarida siyosat yoki shartlarni o‘zi to‘qimasligi kerak.</p>
                  <textarea id="ai-agent-faq" value={settings.faqText ?? ''} onChange={(event) => updateSetting('faqText', event.target.value)} maxLength={5000} rows={4} placeholder={translateStaticText('Markaz manzili, ish vaqti, qabul hujjatlari va aloqa qoidalarini kiriting...')} className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs leading-relaxed text-slate-700 outline-none focus:border-blue-700" />
                  <div className="mt-1 text-right text-[10px] text-slate-400">{(settings.faqText ?? '').length}/5000</div>
                </div>
              </details>
            </div>
          </details>
        </div>

        <section className="flex h-[min(620px,calc(100vh-360px))] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-premium xl:sticky xl:top-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><WandSparkles className="h-4 w-4" /></div><div className="min-w-0"><h3 className="text-sm font-bold text-slate-900"><Tx text={"AI suhbat sinovi"} /></h3><p className="mt-0.5 truncate text-[10px] text-slate-500"><Tx text={"Agent javoblarini haqiqiy savollar bilan tekshiring"} /></p></div></div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button type="button" onClick={() => { setHistoryOpen((open) => !open); void refreshConversationHistory().catch(() => undefined); }} aria-expanded={historyOpen} className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] font-semibold transition ${historyOpen ? 'border-violet-300 bg-violet-50 text-violet-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}><History className="h-3.5 w-3.5" /><span>Tarix</span><span className="rounded-full bg-slate-100 px-1.5 py-0.5 tabular-nums">{conversationHistory.length}</span></button>
              <button type="button" onClick={startNewChat} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Plus className="h-3.5 w-3.5" /><span className="hidden sm:inline">Yangi suhbat</span></button>
            </div>
          </div>
          {historyOpen && <div className="max-h-48 shrink-0 overflow-y-auto border-b border-slate-100 bg-white p-2.5" aria-label="Oldingi sinov suhbatlari">
            <div className="mb-2 flex items-center justify-between px-1"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Oxirgi sinov suhbatlari</p><button type="button" onClick={() => void refreshConversationHistory().catch(() => undefined)} className="text-[10px] font-semibold text-violet-700 hover:text-violet-900">Yangilash</button></div>
            {conversationHistory.length === 0 ? <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-[11px] text-slate-500">Hozircha saqlangan sinov suhbati yo‘q.</p> : <div className="space-y-1">
              {conversationHistory.map((item) => <button key={item.id} type="button" onClick={() => void openSavedConversation(item)} disabled={Boolean(loadingConversationId) || sending} className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left transition disabled:opacity-50 ${conversationId === item.id ? 'border-violet-200 bg-violet-50' : 'border-transparent hover:border-slate-200 hover:bg-slate-50'}`}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">{loadingConversationId === item.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <MessageCircle className="h-3.5 w-3.5" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold text-slate-800">{item.branchName ? `${item.branchName} · sinov suhbati` : 'Sinov suhbati'}</span><span className="mt-0.5 block text-[9px] text-slate-500">{formatConversationDate(item.lastMessageAt)} · {item.messageCount} ta xabar</span></span>
                {conversationId === item.id && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[9px] font-semibold text-violet-700">Ochiq</span>}
              </button>)}
            </div>}
          </div>}
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-slate-50/70 p-3.5 sm:p-4">
            {messages.length === 0 && <div className="m-auto max-w-sm text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-violet-700 shadow-sm"><Bot className="h-6 w-6" /></div><h4 className="text-sm font-bold text-slate-800"><Tx text={"Agentni sinab ko‘ring"} /></h4><p className="mt-1 text-xs leading-relaxed text-slate-500"><Tx text={"Faol kurslar, narxlar va FAQ asosidagi javoblarni tekshiring. CRM testida haqiqiy shaxsiy ma’lumotlardan foydalanmang."} /></p><div className="mt-4 flex flex-wrap justify-center gap-2">{['Assalomu alaykum', 'IELTS kursi narxi qancha?', 'Filial manzili qayerda?'].map((sample) => <button key={sample} type="button" onClick={() => setInput(sample)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600 hover:border-blue-300 hover:text-blue-800">{sample}</button>)}</div></div>}
            {messages.map((message) => <div key={message.id} className={`flex ${message.role === 'USER' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${message.role === 'USER' ? 'rounded-br-md bg-blue-900 text-white' : 'rounded-bl-md border border-slate-200 bg-white text-slate-700'}`}><div className={`mb-1 text-[9px] font-bold uppercase tracking-wide ${message.role === 'USER' ? 'text-blue-200' : 'text-violet-700'}`}>{message.role === 'USER' ? 'Mijoz' : 'EduFlow AI'}</div><p className="whitespace-pre-wrap break-words">{message.content}</p></div></div>)}
            {sending && <div className="flex justify-start"><div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /> <Tx text={"Javob tayyorlanmoqda..."} /></div></div>}
            <div ref={messageEndRef} />
          </div>
          <div className="border-t border-slate-100 bg-white p-3 sm:p-3.5">
            {lastMode && <div className="mb-2 flex items-center gap-1.5 text-[10px] text-slate-400"><Clock3 className="h-3 w-3" /> {lastMode === 'openai' ? 'OpenAI Responses API' : 'Mahalliy sinov mexanizmi'}</div>}
            <form onSubmit={(event) => { event.preventDefault(); void handleSend(); }} className="flex items-end gap-2">
              <textarea ref={inputRef} value={input} onChange={handleInputChange} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void handleSend(); } }} rows={1} maxLength={2000} placeholder={translateStaticText('Mijoz xabarini yozing...')} className="min-h-[46px] max-h-[112px] min-w-0 flex-1 resize-none overflow-y-auto rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs leading-relaxed outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100" />
              <button type="submit" disabled={!input.trim() || sending} aria-label="Xabar yuborish" className="inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl bg-blue-900 text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"><Send className="h-4 w-4" /></button>
            </form>
            <p className="mt-2 text-[9px] leading-relaxed text-slate-400">Enter — yuborish · Shift + Enter — yangi qator. Sinov oynasida kiritilgan ma’lumotlar CRM’ga tushishi mumkin.</p>
          </div>
        </section>
      </div>
    </div>
  );
};
