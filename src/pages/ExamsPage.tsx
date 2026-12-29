import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CalendarDays,
  Check,
  FileCheck2,
  GraduationCap,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { fetchGroups, type StudyGroupItem } from '../services/groups';
import { AppSelect } from '../components/AppSelect';
import { confirmModal } from '../components/AppModalProvider';
import {
  createExam,
  fetchExams,
  fetchExamRoster,
  saveExamResults,
  updateExam,
  type ExamInput,
  type ExamItem,
  type ExamRoster,
  type ExamStatus,
} from '../services/exams';

interface ExamsPageProps {
  canManage: boolean;
}

interface ExamFormState {
  groupId: string;
  title: string;
  description: string;
  startsAt: string;
  durationMinutes: number;
  maxScore: number;
  passingScore: number;
  status: ExamStatus;
}

interface GradeDraft {
  score: string;
  feedback: string;
}

const EMPTY_FORM: ExamFormState = {
  groupId: '',
  title: '',
  description: '',
  startsAt: '',
  durationMinutes: 60,
  maxScore: 100,
  passingScore: 60,
  status: 'SCHEDULED',
};

const STATUS_LABELS: Record<ExamStatus, string> = {
  DRAFT: 'Qoralama',
  SCHEDULED: 'Rejalashtirilgan',
  COMPLETED: 'Yakunlangan',
  CANCELLED: 'Bekor qilingan',
};

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sana belgilanmagan';
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function toLocalInput(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function statusClasses(status: ExamStatus) {
  if (status === 'COMPLETED') return 'bg-emerald-50 text-emerald-700';
  if (status === 'CANCELLED') return 'bg-rose-50 text-rose-700';
  if (status === 'DRAFT') return 'bg-slate-100 text-slate-600';
  return 'bg-blue-50 text-blue-700';
}

function scoreStatus(score: number, passingScore: number) {
  return score >= passingScore ? 'O‘tdi' : 'O‘tmadi';
}

export const ExamsPage: React.FC<ExamsPageProps> = ({ canManage }) => {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [groups, setGroups] = useState<StudyGroupItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingGrades, setSavingGrades] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'ALL' | ExamStatus>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamItem | null>(null);
  const [form, setForm] = useState<ExamFormState>(EMPTY_FORM);
  const [roster, setRoster] = useState<ExamRoster | null>(null);
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, GradeDraft>>({});
  const [rosterLoading, setRosterLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [latestExams, latestGroups] = await Promise.all([fetchExams(), fetchGroups()]);
      setExams(latestExams);
      setGroups(latestGroups.filter((group) => group.isActive));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Imtihonlarni yuklashda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const filteredExams = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return exams.filter((exam) => {
      const matchesStatus = filter === 'ALL' || exam.status === filter;
      const searchable = `${exam.title} ${exam.group.name} ${exam.group.course.name} ${exam.group.teacher?.fullName ?? ''}`.toLocaleLowerCase();
      return matchesStatus && (!normalized || searchable.includes(normalized));
    });
  }, [exams, query, filter]);

  const completedCount = exams.filter((exam) => exam.status === 'COMPLETED').length;
  const scheduledCount = exams.filter((exam) => exam.status === 'SCHEDULED').length;
  const totalGraded = exams.reduce((sum, exam) => sum + exam.resultsCount, 0);
  const weightedScore = exams.reduce((sum, exam) => sum + (exam.averageScore ?? 0) * exam.resultsCount, 0);
  const overallAverage = totalGraded ? weightedScore / totalGraded : null;

  const openCreate = () => {
    setEditingExam(null);
    setForm({
      ...EMPTY_FORM,
      groupId: groups[0]?.id ?? '',
      startsAt: toLocalInput(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()),
    });
    setFormOpen(true);
    setError(null);
  };

  const openEdit = (exam: ExamItem) => {
    setEditingExam(exam);
    setForm({
      groupId: exam.groupId,
      title: exam.title,
      description: exam.description ?? '',
      startsAt: toLocalInput(exam.startsAt),
      durationMinutes: exam.durationMinutes,
      maxScore: exam.maxScore,
      passingScore: exam.passingScore,
      status: exam.status,
    });
    setFormOpen(true);
    setError(null);
  };

  const handleSaveExam = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingExam && !form.groupId) {
      setError('Avval faol guruhni tanlang.');
      return;
    }
    if (!form.title.trim() || !form.startsAt) {
      setError('Imtihon nomi va sanasi majburiy.');
      return;
    }
    if (form.passingScore > form.maxScore) {
      setError('O‘tish bali maksimal balldan yuqori bo‘lishi mumkin emas.');
      return;
    }
    const payload: ExamInput = {
      groupId: form.groupId,
      title: form.title.trim(),
      description: form.description.trim() || null,
      startsAt: new Date(form.startsAt).toISOString(),
      durationMinutes: Number(form.durationMinutes),
      maxScore: Number(form.maxScore),
      passingScore: Number(form.passingScore),
      status: form.status,
    };
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      if (editingExam) {
        const { groupId: _ignored, ...updatePayload } = payload;
        await updateExam(editingExam.id, updatePayload);
        setSuccess('Imtihon ma’lumotlari yangilandi.');
      } else {
        await createExam(payload);
        setSuccess('Yangi imtihon yaratildi.');
      }
      setFormOpen(false);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Imtihonni saqlab bo‘lmadi.');
    } finally {
      setSaving(false);
    }
  };

  const openRoster = async (exam: ExamItem) => {
    setRoster(null);
    setGradeDrafts({});
    setRosterLoading(true);
    setError(null);
    try {
      const data = await fetchExamRoster(exam.id);
      setRoster(data);
      const nextDrafts: Record<string, GradeDraft> = {};
      for (const student of data.students) {
        nextDrafts[student.id] = {
          score: student.result ? String(student.result.score) : '',
          feedback: student.result?.feedback ?? '',
        };
      }
      setGradeDrafts(nextDrafts);
    } catch (rosterError) {
      setError(rosterError instanceof Error ? rosterError.message : 'O‘quvchilar natijalarini yuklab bo‘lmadi.');
    } finally {
      setRosterLoading(false);
    }
  };

  const updateGradeDraft = (studentId: string, patch: Partial<GradeDraft>) => {
    setGradeDrafts((current) => ({
      ...current,
      [studentId]: { score: '', feedback: '', ...current[studentId], ...patch },
    }));
  };

  const handleSaveGrades = async () => {
    if (!roster) return;
    const records = roster.students.flatMap((student) => {
      const draft = gradeDrafts[student.id];
      if (!draft || draft.score.trim() === '') return [];
      const score = Number(draft.score);
      if (!Number.isFinite(score)) return [];
      return [{ studentId: student.id, score, feedback: draft.feedback.trim() || null }];
    });
    if (!records.length) {
      setError('Saqlash uchun kamida bitta o‘quvchining balini kiriting.');
      return;
    }
    setSavingGrades(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await saveExamResults(roster.exam.id, records);
      const refreshedRoster = await fetchExamRoster(roster.exam.id);
      const refreshedDrafts: Record<string, GradeDraft> = {};
      for (const student of refreshedRoster.students) {
        refreshedDrafts[student.id] = {
          score: student.result ? String(student.result.score) : '',
          feedback: student.result?.feedback ?? '',
        };
      }
      setRoster(refreshedRoster);
      setGradeDrafts(refreshedDrafts);
      setSuccess(`${result.savedCount} ta natija saqlandi.`);
      await load();
    } catch (gradeError) {
      setError(gradeError instanceof Error ? gradeError.message : 'Natijalarni saqlab bo‘lmadi.');
    } finally {
      setSavingGrades(false);
    }
  };

  const handleCancelExam = async (exam: ExamItem) => {
    if (!await confirmModal(`“${exam.title}” imtihonini bekor qilasizmi? Mavjud baholar saqlanadi.`)) return;
    setError(null);
    setSuccess(null);
    try {
      await updateExam(exam.id, { status: 'CANCELLED' });
      setSuccess('Imtihon bekor qilindi.');
      await load();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : 'Imtihonni bekor qilib bo‘lmadi.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700"><Tx text={"Ta’lim sifati"} /></div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900"><Tx text={"Imtihonlar va baholash"} /></h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500"><Tx text={"Guruhlar uchun imtihon rejalashtiring, o‘quvchilar ballarini kiriting va natijalarni avtomatik tahlil qiling."} /></p>
        </div>
        {canManage && <button type="button" onClick={openCreate} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900"><Plus className="h-4 w-4" /> <Tx text={"Yangi imtihon"} /></button>}
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 flex-1">{translateStaticText(error)}</span><button type="button" onClick={() => setError(null)} aria-label={translateStaticText("Xabarni yopish")}><X className="h-4 w-4" /></button></div>}
      {success && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><Check className="h-4 w-4" />{translateStaticText(success)}</div>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between text-xs text-slate-500"><span><Tx text={"Jami imtihonlar"} /></span><FileCheck2 className="h-4 w-4 text-blue-700" /></div><div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{exams.length}</div></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between text-xs text-slate-500"><span><Tx text={"Rejalashtirilgan"} /></span><CalendarDays className="h-4 w-4 text-violet-700" /></div><div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{scheduledCount}</div></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between text-xs text-slate-500"><span><Tx text={"Yakunlangan"} /></span><Check className="h-4 w-4 text-emerald-700" /></div><div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{completedCount}</div></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between text-xs text-slate-500"><span><Tx text={"O‘rtacha ball"} /></span><Award className="h-4 w-4 text-amber-600" /></div><div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{overallAverage === null ? '—' : overallAverage.toFixed(1)}</div></div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="relative min-w-0 sm:w-80"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={translateStaticText("Imtihon, guruh yoki kurs...")} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-blue-400 focus:bg-white" /></div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">{([['ALL', 'Barchasi'], ['SCHEDULED', 'Rejada'], ['COMPLETED', 'Yakunlangan'], ['DRAFT', 'Qoralama'], ['CANCELLED', 'Bekor qilingan']] as const).map(([value, label]) => <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${filter === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}><Tx text={label} /></button>)}</div>
      </div>

      {loading ? <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"Imtihonlar yuklanmoqda..."} /></div> : filteredExams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><GraduationCap className="h-6 w-6" /></div><h3 className="mt-3 text-sm font-bold text-slate-900">{exams.length ? 'Mos imtihon topilmadi' : 'Hozircha imtihonlar yo‘q'}</h3><p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500"><Tx text={"Faol guruhni tanlab, birinchi imtihonni yarating. O‘quvchilar ro‘yxati guruhdagi faol yozuvlardan olinadi."} /></p>{canManage && exams.length === 0 && <button type="button" onClick={openCreate} className="mt-4 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white"><Tx text={"Birinchi imtihonni yaratish"} /></button>}</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredExams.map((exam) => <article key={exam.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-base font-bold text-slate-900">{exam.title}</h3><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClasses(exam.status)}`}><Tx text={STATUS_LABELS[exam.status]} /></span></div><p className="mt-1 text-xs font-medium text-blue-800">{exam.group.course.name} <Tx text={"·"} /> {' '}{exam.group.name}</p></div>{canManage && <button type="button" onClick={() => openEdit(exam)} title={translateStaticText("Tahrirlash")} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"><Pencil className="h-3.5 w-3.5" /></button>}</div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"><div className="rounded-xl bg-slate-50 px-3 py-2.5"><div className="text-[10px] text-slate-400"><Tx text={"Sana"} /></div><div className="mt-0.5 text-xs font-semibold text-slate-800">{formatDateTime(exam.startsAt)}</div></div><div className="rounded-xl bg-slate-50 px-3 py-2.5"><div className="text-[10px] text-slate-400"><Tx text={"Davomiyligi"} /></div><div className="mt-0.5 text-xs font-semibold text-slate-800">{exam.durationMinutes} <Tx text={"daqiqa"} /></div></div><div className="rounded-xl bg-slate-50 px-3 py-2.5"><div className="text-[10px] text-slate-400"><Tx text={"Maksimal ball"} /></div><div className="mt-0.5 text-xs font-semibold text-slate-800">{exam.maxScore}</div></div><div className="rounded-xl bg-slate-50 px-3 py-2.5"><div className="text-[10px] text-slate-400"><Tx text={"O‘tish bali"} /></div><div className="mt-0.5 text-xs font-semibold text-slate-800">{exam.passingScore}</div></div></div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500"><span>{exam.group.teacher?.fullName ?? 'O‘qituvchi biriktirilmagan'} <Tx text={"·"} /> {' '}{exam.branch?.name ?? 'Filial belgilanmagan'}</span><span><Tx text={"Baholangan:"} /> {' '}{exam.resultsCount}</span></div>
            {exam.resultsCount > 0 && <div className="mt-3 flex flex-wrap gap-3 rounded-xl border border-slate-100 px-3 py-2 text-[11px]"><span className="font-semibold text-slate-700"><Tx text={"O‘rtacha:"} /> {' '}{exam.averageScore?.toFixed(1) ?? '—'}</span><span className="text-emerald-700"><Tx text={"O‘tgan:"} /> {' '}{exam.passedCount}</span><span className="text-rose-700"><Tx text={"O‘tmagan:"} /> {' '}{exam.failedCount}</span></div>}
            <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">{exam.status !== 'DRAFT' && exam.status !== 'CANCELLED' && <button type="button" onClick={() => void openRoster(exam)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-2 text-[11px] font-semibold text-white"><GraduationCap className="h-3.5 w-3.5" /> <Tx text={"Natijalarni kiritish"} /></button>}{canManage && exam.status !== 'CANCELLED' && <button type="button" onClick={() => void handleCancelExam(exam)} className="rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"><Tx text={"Bekor qilish"} /></button>}</div>
          </div></article>)}
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setFormOpen(false); }}><div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-base font-bold text-slate-900">{editingExam ? 'Imtihonni tahrirlash' : 'Yangi imtihon'}</h3><p className="mt-0.5 text-xs text-slate-500"><Tx text={"Guruh, sana va baholash mezonlarini belgilang."} /></p></div><button type="button" onClick={() => setFormOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div>
          <form onSubmit={handleSaveExam} className="space-y-4 p-5">{error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{translateStaticText(error)}</div>}
            <div className="space-y-1.5"><label className="text-xs font-semibold text-slate-700"><Tx text={"Imtihon nomi *"} /></label><input required minLength={2} maxLength={120} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder={translateStaticText("Masalan: IELTS Unit 4 test")} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></div>
            {!editingExam && <div className="space-y-1.5"><label className="text-xs font-semibold text-slate-700"><Tx text={"Guruh *"} /></label><AppSelect required value={form.groupId} onChange={(event) => setForm((current) => ({ ...current, groupId: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"><option value="">Faol guruhni tanlang</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name} · {group.course.name} · {group.branch?.name ?? 'Filial yo‘q'}</option>)}</AppSelect></div>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Sana va vaqt *"} /></span><input required type="datetime-local" value={form.startsAt} onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label><label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Davomiyligi (daqiqa)"} /></span><input required type="number" min={5} max={600} step={1} value={form.durationMinutes} onChange={(event) => setForm((current) => ({ ...current, durationMinutes: Number(event.target.value) }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label><label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Maksimal ball"} /></span><input required type="number" min={0.01} max={100000} step="0.01" value={form.maxScore} onChange={(event) => setForm((current) => ({ ...current, maxScore: Number(event.target.value) }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label><label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"O‘tish bali"} /></span><input required type="number" min={0} max={100000} step="0.01" value={form.passingScore} onChange={(event) => setForm((current) => ({ ...current, passingScore: Number(event.target.value) }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label></div>
            {editingExam && <label className="block space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Holati"} /></span><AppSelect value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as ExamStatus }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">{(Object.keys(STATUS_LABELS) as ExamStatus[]).map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</AppSelect></label>}
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Izoh"} /></span><textarea rows={3} maxLength={1000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder={translateStaticText("Imtihon mavzulari yoki qo‘shimcha ko‘rsatmalar...")} className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label>
            <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-4 sm:flex-row"><button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving || (!editingExam && !groups.length)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}{editingExam ? 'Saqlash' : 'Imtihon yaratish'}</button></div>
          </form></div></div>
      )}

      {rosterLoading && <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/40"><div className="flex items-center gap-2 rounded-xl bg-white px-5 py-4 text-sm text-slate-600 shadow-xl"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"O‘quvchilar yuklanmoqda..."} /></div></div>}

      {roster && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-2 sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingGrades) setRoster(null); }}><div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5"><div><h3 className="text-base font-bold text-slate-900">{roster.exam.title}</h3><p className="mt-1 text-xs text-slate-500">{roster.exam.group.course.name} <Tx text={"·"} /> {' '}{roster.exam.group.name} <Tx text={"·"} /> {' '}{roster.exam.maxScore} <Tx text={"ball · O‘tish:"} /> {' '}{roster.exam.passingScore}</p></div><button type="button" onClick={() => setRoster(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="text-xs text-slate-500">{roster.students.length} <Tx text={"nafar o‘quvchi · Kiritilgan natijalar saqlangach foiz avtomatik hisoblanadi."} /></div><div className="text-[11px] font-semibold text-slate-600">{roster.students.filter((student) => Boolean(student.result)).length} <Tx text={"/"} /> {' '}{roster.students.length} <Tx text={"baholangan"} /></div></div>
            {roster.students.length ? <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="min-w-[760px] w-full text-left"><thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3"><Tx text={"O‘quvchi"} /></th><th className="px-3 py-3"><Tx text={"Ball"} /></th><th className="px-3 py-3"><Tx text={"Foiz / natija"} /></th><th className="px-3 py-3"><Tx text={"Izoh"} /></th></tr></thead><tbody className="divide-y divide-slate-100">{roster.students.map((student) => { const draft = gradeDrafts[student.id] ?? { score: '', feedback: '' }; const numericScore = draft.score.trim() === '' ? null : Number(draft.score); const percent = numericScore === null || !Number.isFinite(numericScore) ? null : (numericScore / Math.max(0.01, roster.exam.maxScore)) * 100; const passed = numericScore !== null && Number.isFinite(numericScore) && numericScore >= roster.exam.passingScore; return <tr key={student.id}><td className="px-3 py-3"><div className="text-xs font-semibold text-slate-800">{student.fullName}</div><div className="mt-0.5 text-[10px] text-slate-400">{student.phone}</div></td><td className="px-3 py-3"><input aria-label={`${student.fullName} ball`} type="number" min={0} max={roster.exam.maxScore} step="0.01" value={draft.score} onChange={(event) => updateGradeDraft(student.id, { score: event.target.value })} placeholder={`0–${roster.exam.maxScore}`} className="w-28 rounded-lg border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-blue-500" /></td><td className="px-3 py-3">{percent === null ? <span className="text-[11px] text-slate-400"><Tx text={"Kiritilmagan"} /></span> : <div><div className="text-xs font-semibold text-slate-800">{percent.toFixed(1)}<Tx text={"%"} /></div><span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${passed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{scoreStatus(numericScore!, roster.exam.passingScore)}</span></div>}{student.result && <div className="mt-1 text-[9px] text-slate-400"><Tx text={"Saqlangan:"} /> {' '}{formatDateTime(student.result.gradedAt)}</div>}</td><td className="px-3 py-3"><input aria-label={`${student.fullName} izoh`} type="text" maxLength={1000} value={draft.feedback} onChange={(event) => updateGradeDraft(student.id, { feedback: event.target.value })} placeholder={translateStaticText("Izoh (ixtiyoriy)")} className="w-full min-w-[180px] rounded-lg border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-blue-500" /></td></tr>; })}</tbody></table></div> : <div className="rounded-xl border border-dashed border-slate-200 px-5 py-10 text-center text-xs text-slate-500"><Tx text={"Bu guruhda faol o‘quvchilar mavjud emas."} /></div>}
          </div>
          <div className="flex flex-col-reverse justify-between gap-2 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:px-5"><div className="text-[10px] text-slate-400"><Tx text={"Bo‘sh ball maydonlari saqlashda e’tiborga olinmaydi. Oldin baholanganlar o‘zgartirilmasa, mavjud qiymatlari saqlanadi."} /></div><div className="flex justify-end gap-2"><button type="button" onClick={() => setRoster(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"><Tx text={"Yopish"} /></button><button type="button" onClick={() => void handleSaveGrades()} disabled={savingGrades || roster.exam.status === 'DRAFT' || roster.exam.status === 'CANCELLED' || !roster.students.length} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{savingGrades && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />} <Tx text={"Natijalarni saqlash"} /></button></div></div>
        </div></div>
      )}
    </div>
  );
};
