import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, BookOpen, ClipboardList, ExternalLink, FilePlus2, GraduationCap, Loader2, Plus, RefreshCw, Save, TrendingUp } from 'lucide-react';
import type { OrganizationRole } from '../services/api';
import { apiRequest } from '../services/api';
import { AppSelect } from '../components/AppSelect';
import { confirmModal } from '../components/AppModalProvider';
import { useLocale, Tx, translateStaticText, getActiveIntlLocale } from '../i18n';

type TabKey = 'homework' | 'materials' | 'progress';
interface GroupOption { id: string; name: string; course?: { id: string; name: string } | null; }
interface HomeworkSubmission { id: string; status: 'PENDING' | 'SUBMITTED' | 'REVIEWED'; score: number | string | null; feedback: string | null; student: { id: string; fullName: string }; }
interface HomeworkItem { id: string; title: string; instructions: string | null; dueAt: string | null; maxScore: number | string; attachmentUrl: string | null; isActive: boolean; group: GroupOption; submissions: HomeworkSubmission[]; }
interface MaterialItem { id: string; title: string; description: string | null; resourceUrl: string; resourceType: string; course?: { name: string } | null; subject?: { name: string } | null; group?: { name: string } | null; }
interface ProgressItem { id: string; fullName: string; attendanceSessions: number; attendancePercent: number | null; examAverage: number | null; homeworkPercent: number | null; groups: Array<{ id: string; name: string; courseName: string }>; }

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-white/10 dark:bg-[#1b1a2b] dark:text-slate-100';
const cardClass = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#171625] sm:p-5';

export const LearningHubPage: React.FC<{ currentRole: OrganizationRole }> = ({ currentRole }) => {
  const { t } = useLocale();
  const [tab, setTab] = useState<TabKey>('homework');
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [homework, setHomework] = useState<HomeworkItem[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [progress, setProgress] = useState<ProgressItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [homeworkForm, setHomeworkForm] = useState({ groupId: '', title: '', instructions: '', dueAt: '', maxScore: '100', attachmentUrl: '' });
  const [materialForm, setMaterialForm] = useState({ title: '', description: '', resourceUrl: '', resourceType: 'LINK', courseId: '', subjectId: '', groupId: '' });
  const [courses, setCourses] = useState<Array<{ id: string; name: string }>>([]);
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [submissionEdits, setSubmissionEdits] = useState<Record<string, { status: 'PENDING' | 'SUBMITTED' | 'REVIEWED'; score: string; feedback: string }>>({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [groupResult, homeworkResult, materialResult, progressResult] = await Promise.all([
        apiRequest<{ data: GroupOption[] }>('/api/learning/groups'),
        apiRequest<{ data: HomeworkItem[] }>('/api/learning/homework'),
        apiRequest<{ data: MaterialItem[] }>('/api/learning/materials'),
        apiRequest<{ data: ProgressItem[] }>('/api/learning/progress'),
      ]);
      // Teachers are intentionally scoped to their own groups and do not have catalog-management permissions.
      const [courseResult, subjectResult] = currentRole === 'TEACHER'
        ? [{ data: [] as Array<{ id: string; name: string }> }, { data: [] as Array<{ id: string; name: string }> }]
        : await Promise.all([
            apiRequest<{ data: Array<{ id: string; name: string }> }>('/api/catalog/courses'),
            apiRequest<{ data: Array<{ id: string; name: string }> }>('/api/catalog/subjects'),
          ]);
      setGroups(groupResult.data); setHomework(homeworkResult.data); setMaterials(materialResult.data); setProgress(progressResult.data); setCourses(courseResult.data); setSubjects(subjectResult.data);
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('Ma’lumotlarni yuklab bo‘lmadi.')); }
    finally { setLoading(false); }
  }, [t, currentRole]);

  useEffect(() => { void load(); }, [load]);

  const activeHomework = useMemo(() => homework.filter((item) => item.isActive), [homework]);
  const handleCreateHomework = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      await apiRequest('/api/learning/homework', { method: 'POST', body: JSON.stringify({ ...homeworkForm, maxScore: Number(homeworkForm.maxScore), dueAt: homeworkForm.dueAt ? new Date(homeworkForm.dueAt).toISOString() : null }) });
      setHomeworkForm({ groupId: '', title: '', instructions: '', dueAt: '', maxScore: '100', attachmentUrl: '' });
      setSuccess(t('Uy vazifasi yaratildi.')); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('Saqlashda xatolik yuz berdi.')); }
    finally { setSaving(false); }
  };

  const handleSaveSubmission = async (homeworkId: string, submission: HomeworkSubmission) => {
    const edit = submissionEdits[submission.id] ?? { status: submission.status, score: submission.score == null ? '' : String(submission.score), feedback: submission.feedback ?? '' };
    setSaving(true); setError('');
    try {
      await apiRequest(`/api/learning/homework/${homeworkId}/submissions/${submission.id}`, { method: 'PATCH', body: JSON.stringify({ status: edit.status, score: edit.score === '' ? null : Number(edit.score), feedback: edit.feedback }) });
      setSuccess(t('Natija saqlandi.')); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('Saqlashda xatolik yuz berdi.')); }
    finally { setSaving(false); }
  };

  const handleArchiveHomework = async (item: HomeworkItem) => {
    const accepted = await confirmModal({ title: t('Vazifani arxivlash'), message: t('Uy vazifasi ro‘yxatdan yashiriladi, topshiriq va baholash tarixi saqlanadi.'), confirmText: t('Arxivlash'), tone: 'warning' });
    if (!accepted) return;
    try { await apiRequest(`/api/learning/homework/${item.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: false }) }); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('Amal bajarilmadi.')); }
  };

  const handleCreateMaterial = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      await apiRequest('/api/learning/materials', { method: 'POST', body: JSON.stringify({ ...materialForm, courseId: materialForm.courseId || null, subjectId: materialForm.subjectId || null, groupId: materialForm.groupId || null }) });
      setMaterialForm({ title: '', description: '', resourceUrl: '', resourceType: 'LINK', courseId: '', subjectId: '', groupId: '' });
      setSuccess(t('Material qo‘shildi.')); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('Saqlashda xatolik yuz berdi.')); }
    finally { setSaving(false); }
  };

  const handleArchiveMaterial = async (item: MaterialItem) => {
    const accepted = await confirmModal({ title: t('Materialni arxivlash'), message: t('Material faol ro‘yxatdan chiqariladi. Havola va tarixiy ma’lumotlar saqlanadi.'), confirmText: t('Arxivlash'), tone: 'warning' });
    if (!accepted) return;
    try { await apiRequest(`/api/learning/materials/${item.id}`, { method: 'DELETE' }); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('Amal bajarilmadi.')); }
  };

  const tabs = [
    { id: 'homework' as const, label: t('Uy vazifalari'), icon: ClipboardList },
    { id: 'materials' as const, label: t('O‘quv materiallari'), icon: BookOpen },
    { id: 'progress' as const, label: t('O‘quvchi rivojlanishi'), icon: TrendingUp },
  ];

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-bold text-slate-900 dark:text-white">{t('Ta’lim resurslari')}</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('Vazifalar, o‘quv materiallari va o‘zlashtirish natijalarini bir joyda boshqaring.')}</p></div><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-[#171625] dark:text-slate-200 dark:hover:bg-white/5"><RefreshCw className="h-3.5 w-3.5" />{t('Yangilash')}</button></div>
    <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-[#171625]">{tabs.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${tab === item.id ? 'bg-[#1E3A8A] text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'}`}><Icon className="h-3.5 w-3.5" />{item.label}</button>; })}</div>
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200">{translateStaticText(error)}</div>}
    {success && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200">{translateStaticText(success)}</div>}
    {loading ? <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />{t('Yuklanmoqda...')}</div> : <>
      {tab === 'homework' && <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.5fr)]">
        <form onSubmit={handleCreateHomework} className={`${cardClass} space-y-3`}><div className="flex items-center gap-2"><FilePlus2 className="h-4 w-4 text-indigo-500" /><h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('Yangi vazifa')}</h3></div>
          <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Guruh')} <Tx text={"*"} /></span><AppSelect aria-label={t('Guruh')} value={homeworkForm.groupId} onChange={(event) => setHomeworkForm((old) => ({ ...old, groupId: event.target.value }))}><option value="">{t('Guruhni tanlang')}</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</AppSelect></label>
          <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Vazifa nomi')} <Tx text={"*"} /></span><input required minLength={2} maxLength={140} value={homeworkForm.title} onChange={(event) => setHomeworkForm((old) => ({ ...old, title: event.target.value }))} className={fieldClass} placeholder={t('Masalan: Unit 5 exercises')} /></label>
          <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Ko‘rsatmalar')}</span><textarea rows={3} value={homeworkForm.instructions} onChange={(event) => setHomeworkForm((old) => ({ ...old, instructions: event.target.value }))} className={fieldClass} /></label>
          <div className="grid grid-cols-2 gap-3"><label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Topshirish muddati')}</span><input type="datetime-local" value={homeworkForm.dueAt} onChange={(event) => setHomeworkForm((old) => ({ ...old, dueAt: event.target.value }))} className={fieldClass} /></label><label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Maksimal ball')}</span><input type="number" min="1" step="0.01" value={homeworkForm.maxScore} onChange={(event) => setHomeworkForm((old) => ({ ...old, maxScore: event.target.value }))} className={fieldClass} /></label></div>
          <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Biriktirma havolasi')}</span><input type="url" value={homeworkForm.attachmentUrl} onChange={(event) => setHomeworkForm((old) => ({ ...old, attachmentUrl: event.target.value }))} className={fieldClass} placeholder={translateStaticText("https://...")} /></label>
          <button disabled={saving || !groups.length} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><Plus className="h-4 w-4" />{saving ? t('Saqlanmoqda...') : t('Vazifani yaratish')}</button>
          {!groups.length && <p className="text-[11px] text-amber-600">{t('Vazifa yaratish uchun avval faol guruh bo‘lishi kerak.')}</p>}
        </form>
        <div className="space-y-3">{activeHomework.length === 0 ? <div className={`${cardClass} py-12 text-center`}><ClipboardList className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Hozircha uy vazifalari yo‘q')}</p></div> : activeHomework.map((item) => <article key={item.id} className={cardClass}><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.group.name} <Tx text={"·"} /> {' '}{item.submissions.length} {t('nafar o‘quvchi')} <Tx text={"·"} /> {' '}{t('Maksimal ball')}<Tx text={":"} /> {' '}{item.maxScore}</p>{item.dueAt && <p className="mt-1 text-[11px] text-slate-400">{t('Muddat')}<Tx text={":"} /> {' '}{new Date(item.dueAt).toLocaleString(getActiveIntlLocale())}</p>}{item.instructions && <p className="mt-3 whitespace-pre-line text-xs leading-5 text-slate-600 dark:text-slate-300">{item.instructions}</p>}{item.attachmentUrl && <a href={item.attachmentUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"><ExternalLink className="h-3 w-3" />{t('Biriktirilgan fayl')}</a>}</div><button type="button" onClick={() => void handleArchiveHomework(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-[11px] font-semibold text-slate-500 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"><Archive className="h-3.5 w-3.5" />{t('Arxivlash')}</button></div>
            {item.submissions.length > 0 && <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10"><table className="w-full min-w-[600px] text-left text-xs"><thead className="bg-slate-50 text-slate-500 dark:bg-white/5 dark:text-slate-400"><tr><th className="px-3 py-2.5">{t('O‘quvchi')}</th><th className="px-3 py-2.5">{t('Holat')}</th><th className="px-3 py-2.5">{t('Ball')}</th><th className="px-3 py-2.5">{t('Izoh')}</th><th className="px-3 py-2.5"></th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-white/5">{item.submissions.map((submission) => { const edit = submissionEdits[submission.id] ?? { status: submission.status, score: submission.score == null ? '' : String(submission.score), feedback: submission.feedback ?? '' }; return <tr key={submission.id}><td className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-200">{submission.student.fullName}</td><td className="w-36 px-3 py-2"><AppSelect aria-label={t('Holat')} value={edit.status} onChange={(event) => setSubmissionEdits((old) => ({ ...old, [submission.id]: { ...edit, status: event.target.value as HomeworkSubmission['status'] } }))}><option value="PENDING">{t('Topshirilmadi')}</option><option value="SUBMITTED">{t('Topshirildi')}</option><option value="REVIEWED">{t('Tekshirildi')}</option></AppSelect></td><td className="w-24 px-3 py-2"><input type="number" min="0" max={Number(item.maxScore)} step="0.01" value={edit.score} onChange={(event) => setSubmissionEdits((old) => ({ ...old, [submission.id]: { ...edit, score: event.target.value } }))} className={`${fieldClass} !px-2 !py-2`} /></td><td className="min-w-40 px-3 py-2"><input value={edit.feedback} onChange={(event) => setSubmissionEdits((old) => ({ ...old, [submission.id]: { ...edit, feedback: event.target.value } }))} className={`${fieldClass} !px-2 !py-2`} /></td><td className="px-3 py-2"><button type="button" disabled={saving} onClick={() => void handleSaveSubmission(item.id, submission)} className="rounded-lg bg-indigo-600 p-2 text-white hover:bg-indigo-700 disabled:opacity-50" aria-label={t('Natijani saqlash')}><Save className="h-3.5 w-3.5" /></button></td></tr>; })}</tbody></table></div>}
          </article>)}</div>
      </div>}
      {tab === 'materials' && <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.5fr)]"><form onSubmit={handleCreateMaterial} className={`${cardClass} space-y-3`}><div className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-indigo-500" /><h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('Material qo‘shish')}</h3></div>
        <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Nomi')} <Tx text={"*"} /></span><input required minLength={2} value={materialForm.title} onChange={(event) => setMaterialForm((old) => ({ ...old, title: event.target.value }))} className={fieldClass} /></label>
        <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Havola')} <Tx text={"*"} /></span><input required type="url" value={materialForm.resourceUrl} onChange={(event) => setMaterialForm((old) => ({ ...old, resourceUrl: event.target.value }))} className={fieldClass} placeholder={translateStaticText("https://...")} /></label>
        <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Turi')}</span><AppSelect aria-label={t('Turi')} value={materialForm.resourceType} onChange={(event) => setMaterialForm((old) => ({ ...old, resourceType: event.target.value }))}><option value="LINK">Link</option><option value="PDF">PDF</option><option value="DOCUMENT">{t('Hujjat')}</option><option value="VIDEO">Video</option><option value="OTHER">{t('Boshqa')}</option></AppSelect></label>
        {currentRole !== 'TEACHER' && <><label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Kurs')}</span><AppSelect aria-label={t('Kurs')} value={materialForm.courseId} onChange={(event) => setMaterialForm((old) => ({ ...old, courseId: event.target.value }))}><option value="">{t('Kursni tanlang')}</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</AppSelect></label><label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Fan')}</span><AppSelect aria-label={t('Fan')} value={materialForm.subjectId} onChange={(event) => setMaterialForm((old) => ({ ...old, subjectId: event.target.value }))}><option value="">{t('Fanni tanlang')}</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</AppSelect></label></>}
        <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Guruh')}</span><AppSelect aria-label={t('Guruh')} value={materialForm.groupId} onChange={(event) => setMaterialForm((old) => ({ ...old, groupId: event.target.value }))}><option value="">{t('Guruhni tanlang')}</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</AppSelect></label>
        <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('Tavsif')}</span><textarea rows={2} value={materialForm.description} onChange={(event) => setMaterialForm((old) => ({ ...old, description: event.target.value }))} className={fieldClass} /></label>
        <button disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><Plus className="h-4 w-4" />{t('Materialni saqlash')}</button>
      </form><div className="space-y-3">{materials.length === 0 ? <div className={`${cardClass} py-12 text-center`}><BookOpen className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Materiallar hali qo‘shilmagan')}</p></div> : materials.map((item) => <article key={item.id} className={`${cardClass} flex flex-wrap items-start justify-between gap-3`}><div className="min-w-0"><h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{[item.course?.name, item.subject?.name, item.group?.name].filter(Boolean).join(' · ') || t('Umumiy material')}</p>{item.description && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{item.description}</p>}<a href={item.resourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"><ExternalLink className="h-3.5 w-3.5" />{t('Ochish')}</a></div>{currentRole !== 'TEACHER' && <button type="button" onClick={() => void handleArchiveMaterial(item)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5" aria-label={t('Arxivlash')}><Archive className="h-4 w-4" /></button>}</article>)}</div></div>}
      {tab === 'progress' && <div className={`${cardClass} overflow-hidden`}><div className="mb-4 flex items-center gap-2"><GraduationCap className="h-4 w-4 text-indigo-500" /><h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('O‘quvchilar rivojlanishi')}</h3></div>{progress.length === 0 ? <div className="py-12 text-center text-xs text-slate-500">{t('Hozircha o‘zlashtirish ma’lumotlari yo‘q')}</div> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead className="bg-slate-50 text-slate-500 dark:bg-white/5 dark:text-slate-400"><tr><th className="px-3 py-3">{t('O‘quvchi')}</th><th className="px-3 py-3">{t('Guruh / kurs')}</th><th className="px-3 py-3">{t('Davomat')}</th><th className="px-3 py-3">{t('Imtihon o‘rtachasi')}</th><th className="px-3 py-3">{t('Uy vazifalari')}</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-white/5">{progress.map((item) => <tr key={item.id}><td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-100">{item.fullName}</td><td className="px-3 py-3 text-slate-500 dark:text-slate-400">{item.groups.map((group) => group.name).join(', ') || '—'}</td><td className="px-3 py-3 tabular-nums">{item.attendancePercent == null ? '—' : `${Math.round(item.attendancePercent)}%`}</td><td className="px-3 py-3 tabular-nums">{item.examAverage == null ? '—' : `${Math.round(item.examAverage)}%`}</td><td className="px-3 py-3 tabular-nums">{item.homeworkPercent == null ? '—' : `${Math.round(item.homeworkPercent)}%`}</td></tr>)}</tbody></table></div>}</div>}
    </>}
  </div>;
};
