import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, CloudUpload, Edit2, LoaderCircle, MapPin, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { confirmModal } from '../components/AppModalProvider';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  syncCalendarEvents,
  updateCalendarEvent,
  type CalendarEventItem,
} from '../services/integrations';

function toLocalInputValue(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function defaultTimes() {
  const start = new Date();
  start.setHours(start.getHours() + 1, 0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60_000);
  return { start: toLocalInputValue(start), end: toLocalInputValue(end) };
}

function syncLabel(status: CalendarEventItem['syncStatus']) {
  if (status === 'SYNCED') return 'Google bilan sinxronlangan';
  if (status === 'PENDING') return 'Sinxronlash kutilmoqda';
  if (status === 'ERROR') return 'Sinxronlash xatosi';
  return 'Faqat EduFlow’da';
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

interface CalendarPageProps { canManage: boolean }

export const CalendarPage: React.FC<CalendarPageProps> = ({ canManage }) => {
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const initial = useMemo(defaultTimes, []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startsAt, setStartsAt] = useState(initial.start);
  const [endsAt, setEndsAt] = useState(initial.end);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const response = await fetchCalendarEvents();
      setEvents(response.data);
      setGoogleConnected(response.meta.googleConnected);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kalendar ma’lumotlarini yuklab bo‘lmadi.');
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
      };
      const response = editingId
        ? await updateCalendarEvent(editingId, payload)
        : await createCalendarEvent(payload);
      const wasEditing = Boolean(editingId);
      resetForm();
      await load();
      setNotice(response.warning || (wasEditing ? 'Kalendar hodisasi yangilandi.' : response.data.syncStatus === 'SYNCED' ? 'Hodisa Google Calendar’ga yuborildi.' : 'Hodisa EduFlow kalendariga saqlandi.'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kalendar hodisasini saqlab bo‘lmadi.');
    } finally { setBusy(false); }
  };

  const handleSync = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await syncCalendarEvents();
      await load();
      setNotice(`${result.synced} ta hodisa sinxronlandi. Xatolar: ${result.failed}.`);
      if (result.errors.length) setError(result.errors.join(' | '));
    } catch (err) { setError(err instanceof Error ? err.message : 'Sinxronlash amalga oshmadi.'); }
    finally { setBusy(false); }
  };

  const handleDelete = async (item: CalendarEventItem) => {
    if (!await confirmModal(`“${item.title}” hodisasini o‘chirmoqchimisiz?`)) return;
    setBusy(true); setError('');
    try { await deleteCalendarEvent(item.id); if (editingId === item.id) resetForm(); await load(); setNotice('Kalendar hodisasi o‘chirildi.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Hodisani o‘chirib bo‘lmadi.'); }
    finally { setBusy(false); }
  };

  const resetForm = () => {
    const times = defaultTimes();
    setEditingId(null); setTitle(''); setDescription(''); setLocation('');
    setStartsAt(times.start); setEndsAt(times.end);
  };

  const handleEdit = (item: CalendarEventItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setDescription(item.description ?? '');
    setLocation(item.location ?? '');
    setStartsAt(toLocalInputValue(new Date(item.startsAt)));
    setEndsAt(toLocalInputValue(new Date(item.endsAt)));
    setError(''); setNotice('Hodisa ma’lumotlarini o‘zgartirib, saqlash tugmasini bosing.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h2 className="text-base font-bold text-slate-900"><Tx text={"Kalendar hodisalari"} /></h2><p className="text-xs text-slate-500 mt-1"><Tx text={"Sinov darslari, uchrashuvlar va markaz tadbirlarini rejalashtiring."} /></p></div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${googleConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{googleConnected ? 'Google Calendar ulangan' : 'Google ulanmagan'}</span>
          {canManage && <button type="button" onClick={() => void handleSync()} disabled={!googleConnected || busy} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"><RefreshCw className="w-3.5 h-3.5" /> <Tx text={"Sinxronlash"} /></button>}
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{translateStaticText(error)}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">{translateStaticText(notice)}</div>}

      <div className={`grid gap-5 ${canManage ? 'xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.85fr)]' : 'grid-cols-1'}`}>
        {canManage && <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><div className="rounded-lg bg-violet-50 p-2 text-violet-700">{editingId ? <Edit2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}</div><h3 className="text-sm font-bold text-slate-900">{editingId ? 'Kalendar hodisasini tahrirlash' : 'Yangi kalendar hodisasi'}</h3></div>{editingId && <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"><X className="h-3.5 w-3.5" /> <Tx text={"Bekor qilish"} /></button>}</div>
          <div><label className="mb-1.5 block text-xs font-semibold text-slate-700"><Tx text={"Hodisa nomi"} /></label><input required minLength={2} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={translateStaticText("Masalan: IELTS bepul sinov darsi")} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-500" /></div>
          <div><label className="mb-1.5 block text-xs font-semibold text-slate-700"><Tx text={"Izoh"} /></label><textarea rows={2} maxLength={3000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={translateStaticText("Hodisa haqida qo‘shimcha ma’lumot")} className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-500" /></div>
          <div><label className="mb-1.5 block text-xs font-semibold text-slate-700"><Tx text={"Manzil"} /></label><input maxLength={300} value={location} onChange={(event) => setLocation(event.target.value)} placeholder={translateStaticText("Filial yoki onlayn uchrashuv")} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-500" /></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="mb-1.5 block text-xs font-semibold text-slate-700"><Tx text={"Boshlanish vaqti"} /></label><input type="datetime-local" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="w-full min-w-0 rounded-xl border border-slate-200 px-2.5 py-2.5 text-xs outline-none focus:border-violet-500" /></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-slate-700"><Tx text={"Tugash vaqti"} /></label><input type="datetime-local" required min={startsAt} value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="w-full min-w-0 rounded-xl border border-slate-200 px-2.5 py-2.5 text-xs outline-none focus:border-violet-500" /></div>
          </div>
          <button type="submit" disabled={busy || !title.trim() || new Date(endsAt) <= new Date(startsAt)} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : editingId ? <CheckCircle2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />} {editingId ? 'O‘zgarishlarni saqlash' : 'Hodisani saqlash'}</button>
          <p className="text-[11px] leading-relaxed text-slate-500"><Tx text={"Google Calendar ulanmagan bo‘lsa ham hodisa EduFlow’da saqlanadi. Google ulangach «Sinxronlash» tugmasi orqali yuborishingiz mumkin."} /></p>
        </form>}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold text-slate-900"><Tx text={"Yaqin hodisalar"} /></h3><span className="text-[11px] text-slate-400">{events.length} <Tx text={"ta"} /></span></div>
          {loading ? <div className="py-10 text-center text-xs text-slate-500"><Tx text={"Kalendar yuklanmoqda..."} /></div> : events.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center"><CalendarDays className="mx-auto mb-2 h-7 w-7 text-slate-300" /><p className="text-sm font-semibold text-slate-700"><Tx text={"Hozircha hodisalar yo‘q"} /></p><p className="mt-1 text-xs text-slate-400"><Tx text={"Yangi hodisa yaratsangiz, shu yerda ko‘rinadi."} /></p></div>
          ) : (
            <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1">
              {events.map((item) => (
                <article key={item.id} className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h4 className="text-sm font-bold text-slate-900 break-words">{item.title}</h4><p className="mt-1 text-xs text-slate-500">{formatDate(item.startsAt)} <Tx text={"–"} /> {' '}{formatDate(item.endsAt)}</p></div>{canManage && <div className="flex shrink-0 items-center gap-1"><button type="button" onClick={() => handleEdit(item)} disabled={busy} title={translateStaticText("Tahrirlash")} className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-40"><Edit2 className="h-4 w-4" /></button><button type="button" onClick={() => void handleDelete(item)} disabled={busy} title={translateStaticText("O‘chirish")} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"><Trash2 className="h-4 w-4" /></button></div>}</div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">{item.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{item.location}</span>}{item.branch && <span>{item.branch.name}</span>}</div>
                  {item.description && <p className="text-xs leading-relaxed text-slate-600 whitespace-pre-wrap">{item.description}</p>}
                  <div className="flex flex-wrap items-center gap-2 pt-1"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${item.syncStatus === 'SYNCED' ? 'bg-emerald-50 text-emerald-700' : item.syncStatus === 'ERROR' ? 'bg-red-50 text-red-700' : item.syncStatus === 'PENDING' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{item.syncStatus === 'SYNCED' ? <CheckCircle2 className="h-3 w-3" /> : item.syncStatus === 'PENDING' ? <CloudUpload className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}{syncLabel(item.syncStatus)}</span>{item.syncError && <span className="text-[10px] text-red-600">{item.syncError}</span>}</div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
