import { Tx, translateStaticText } from '../i18n';
import React, { useEffect, useState } from 'react';
import { Bot, CalendarDays, CheckCircle2, Link2, LoaderCircle, Unplug } from 'lucide-react';
import { confirmModal } from '../components/AppModalProvider';
import {
  connectTelegram,
  disconnectGoogleCalendar,
  disconnectTelegram,
  fetchIntegrations,
  requestGoogleCalendarUrl,
  type IntegrationsOverview,
} from '../services/integrations';

function statusLabel(status: string) {
  if (status === 'ACTIVE') return 'Ulangan';
  if (status === 'EXPIRED') return 'Ruxsat muddati tugagan';
  if (status === 'ERROR') return 'Xatolik';
  return 'Ulanmagan';
}

export const IntegrationsPanel: React.FC = () => {
  const [overview, setOverview] = useState<IntegrationsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [telegramToken, setTelegramToken] = useState('');
  const [busy, setBusy] = useState<'telegram' | 'google' | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const reload = async () => {
    setLoading(true);
    try {
      setOverview(await fetchIntegrations());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Integratsiyalar holatini yuklab bo‘lmadi.');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const integrationResult = params.get('integration');
    if (integrationResult === 'google-connected') setSuccess('Google Calendar muvaffaqiyatli ulandi.');
    if (integrationResult === 'google-error') setError(params.get('message') || 'Google Calendar ulanishida xatolik.');
    if (integrationResult) {
      params.delete('integration');
      params.delete('message');
      const query = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
    }
    void reload();
  }, []);

  const handleTelegramConnect = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!telegramToken.trim()) return;
    setBusy('telegram'); setError(''); setSuccess('');
    try {
      const result = await connectTelegram(telegramToken.trim());
      setTelegramToken('');
      setSuccess(result.botUsername ? `@${result.botUsername} Telegram bot ulandi.` : 'Telegram bot ulandi.');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Telegram botni ulab bo‘lmadi.');
    } finally { setBusy(null); }
  };

  const handleGoogleConnect = async () => {
    setBusy('google'); setError(''); setSuccess('');
    try {
      const url = await requestGoogleCalendarUrl();
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Calendar ulanishini boshlashda xatolik.');
      setBusy(null);
    }
  };

  const handleDisconnectTelegram = async () => {
    if (!await confirmModal('Telegram botni uzmoqchimisiz?')) return;
    setBusy('telegram'); setError('');
    try { await disconnectTelegram(); setSuccess('Telegram bot uzildi.'); await reload(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Telegramni uzib bo‘lmadi.'); }
    finally { setBusy(null); }
  };

  const handleDisconnectGoogle = async () => {
    if (!await confirmModal('Google Calendar ulanishini uzmoqchimisiz?')) return;
    setBusy('google'); setError('');
    try { await disconnectGoogleCalendar(); setSuccess('Google Calendar uzildi.'); await reload(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Google Calendar’ni uzib bo‘lmadi.'); }
    finally { setBusy(null); }
  };

  if (loading && !overview) return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500"><Tx text={"Integratsiyalar yuklanmoqda..."} /></div>;

  return (
    <div className="space-y-4">
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{translateStaticText(error)}</div>}
      {success && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{translateStaticText(success)}</div>}

      <div className="grid xl:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center"><Bot className="w-5 h-5" /></div>
              <div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Telegram lead bot"} /></h3><p className="text-xs text-slate-500 mt-1"><Tx text={"Bot orqali kelgan murojaatlarni CRM lidlariga aylantiradi."} /></p></div>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${overview?.telegram.connected ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}><Tx text={statusLabel(overview?.telegram.status || 'DISCONNECTED')} /></span>
          </div>
          {overview?.telegram.connected ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="text-sm font-semibold text-slate-800">{overview.telegram.botUsername ? `@${overview.telegram.botUsername}` : 'Telegram bot'}</div>
              <p className="text-xs text-slate-500"><Tx text={"Bot /start buyrug‘iga javob beradi. CRM’ga lid faqat foydalanuvchi rozilik bergach va voyaga yetgan mas’ul kontakt ma’lumotlarini yuborgach yoziladi."} /></p>
              <button type="button" disabled={busy !== null} onClick={() => void handleDisconnectTelegram()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"><Unplug className="w-3.5 h-3.5" /> <Tx text={"Botni uzish"} /></button>
            </div>
          ) : (
            <form onSubmit={handleTelegramConnect} className="space-y-3">
              <div><label className="mb-1.5 block text-xs font-semibold text-slate-700"><Tx text={"BotFather bergan bot tokeni"} /></label><input type="password" autoComplete="new-password" value={telegramToken} onChange={(event) => setTelegramToken(event.target.value)} placeholder={translateStaticText("123456789:AA...")} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-500" /></div>
              <p className="text-[11px] leading-relaxed text-slate-500"><Tx text={"Token faqat serverda shifrlangan holda saqlanadi. Ulanishda token Telegram orqali tekshiriladi. Bot server ishlayotgan paytda xabarlarni qabul qiladi."} /></p>
              <button type="submit" disabled={!telegramToken.trim() || busy !== null} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy === 'telegram' ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />} <Tx text={"Telegram’ni ulash"} /></button>
            </form>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3"><div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center"><CalendarDays className="w-5 h-5" /></div><div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Google Calendar"} /></h3><p className="text-xs text-slate-500 mt-1"><Tx text={"EduFlow kalendar hodisalarini Google Calendar’ga yuboradi."} /></p></div></div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${overview?.google.connected ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}><Tx text={statusLabel(overview?.google.status || 'DISCONNECTED')} /></span>
          </div>
          {overview?.google.connected ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="text-sm font-semibold text-slate-800">{overview.google.email || 'Google akkaunt ulangan'}</div>
              <p className="text-xs text-slate-500"><Tx text={"Calendar hodisalari asosiy Google kalendaringizga sinxronlanadi. Google ruxsati tugasa qayta ulash kerak bo‘ladi."} /></p>
              <button type="button" disabled={busy !== null} onClick={() => void handleDisconnectGoogle()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"><Unplug className="w-3.5 h-3.5" /> <Tx text={"Google’ni uzish"} /></button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-slate-600"><Tx text={"Google akkauntingizga faqat kalendar hodisalarini ko‘rish va yaratish uchun ruxsat so‘raladi. Ulanish Google OAuth oynasida tasdiqlanadi."} /></p>
              {!overview?.googleOAuthConfigured && <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-[11px] text-amber-800"><Tx text={"Google OAuth hali serverda sozlanmagan. GOOGLE_CLIENT_ID va GOOGLE_CLIENT_SECRET kerak."} /></p>}
              <button type="button" disabled={!overview?.googleOAuthConfigured || busy !== null} onClick={() => void handleGoogleConnect()} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy === 'google' ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />} <Tx text={"Google Calendar’ni ulash"} /></button>
            </div>
          )}
        </section>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 flex items-start gap-2.5">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
        <p className="text-xs leading-relaxed text-slate-600"><Tx text={"Telegram polling orqali ishlaydi va backend doimiy ishga tushgan bo‘lishi kerak. Google Calendar OAuth redirect URL’i Google Cloud Console’da aniq sozlanadi."} /></p>
      </div>
    </div>
  );
};
