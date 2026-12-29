import { Tx, translateStaticText } from '../i18n';
import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, BookText, Edit3, LoaderCircle, Plus, Power, RefreshCw, X } from 'lucide-react';
import { formatMoney } from '../services/money';
import { getCurrentCurrency } from '../services/preferences';
import { confirmModal } from '../components/AppModalProvider';
import {
  createCatalogCourse,
  createCatalogSubject,
  fetchCatalogCourses,
  fetchCatalogSubjects,
  updateCatalogCourse,
  updateCatalogSubject,
  type CatalogCourse,
  type CatalogSubject,
} from '../services/catalog';

const EMPTY_COURSE = { name: '', description: '', price: '', durationWeeks: '', subjectIds: [] as string[] };
const EMPTY_SUBJECT = { name: '', description: '' };

export const CatalogPage: React.FC = () => {
  const [tab, setTab] = useState<'courses' | 'subjects'>('courses');
  const [courses, setCourses] = useState<CatalogCourse[]>([]);
  const [subjects, setSubjects] = useState<CatalogSubject[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CatalogCourse | null>(null);
  const [editingSubject, setEditingSubject] = useState<CatalogSubject | null>(null);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);
  const [subjectForm, setSubjectForm] = useState(EMPTY_SUBJECT);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [latestCourses, latestSubjects] = await Promise.all([fetchCatalogCourses(), fetchCatalogSubjects()]);
      setCourses(latestCourses); setSubjects(latestSubjects);
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : 'Katalogni yuklab bo‘lmadi.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openCourseForm = (course?: CatalogCourse) => {
    setEditingCourse(course ?? null); setEditingSubject(null);
    setCourseForm(course ? {
      name: course.name,
      description: course.description ?? '',
      price: String(course.price),
      durationWeeks: course.durationWeeks ? String(course.durationWeeks) : '',
      subjectIds: course.subjects.map((subject) => subject.id),
    } : EMPTY_COURSE);
    setError(null); setShowForm(true);
  };

  const openSubjectForm = (subject?: CatalogSubject) => {
    setEditingSubject(subject ?? null); setEditingCourse(null);
    setSubjectForm(subject ? { name: subject.name, description: subject.description ?? '' } : EMPTY_SUBJECT);
    setError(null); setShowForm(true);
  };

  const closeForm = () => { if (!saving) setShowForm(false); };

  const saveCourse = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const price = Number(courseForm.price);
    if (!Number.isFinite(price) || price < 0) { setError('Kurs narxini to‘g‘ri kiriting.'); return; }
    setSaving(true); setError(null); setSuccess(null);
    try {
      const input = { name: courseForm.name.trim(), description: courseForm.description.trim(), price, durationWeeks: courseForm.durationWeeks ? Number(courseForm.durationWeeks) : null, subjectIds: courseForm.subjectIds };
      if (editingCourse) await updateCatalogCourse(editingCourse.id, input);
      else await createCatalogCourse(input);
      setShowForm(false); setSuccess(editingCourse ? 'Kurs ma’lumotlari yangilandi.' : 'Yangi kurs yaratildi.'); await load();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Kursni saqlab bo‘lmadi.'); }
    finally { setSaving(false); }
  };

  const saveSubject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError(null); setSuccess(null);
    try {
      const input = { name: subjectForm.name.trim(), description: subjectForm.description.trim() };
      if (editingSubject) await updateCatalogSubject(editingSubject.id, input);
      else await createCatalogSubject(input);
      setShowForm(false); setSuccess(editingSubject ? 'Fan ma’lumotlari yangilandi.' : 'Yangi fan yaratildi.'); await load();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Fanni saqlab bo‘lmadi.'); }
    finally { setSaving(false); }
  };

  const toggleCourse = async (course: CatalogCourse) => {
    const nextActive = !course.isActive;
    if (!await confirmModal(`${course.name} kursini ${nextActive ? 'qayta faollashtirasizmi' : 'arxivlaysizmi'}? Tarixiy yozilishlar va to‘lovlar saqlanadi.`)) return;
    try { await updateCatalogCourse(course.id, { isActive: nextActive }); setSuccess(nextActive ? 'Kurs faollashtirildi.' : 'Kurs arxivlandi.'); await load(); }
    catch (toggleError) { setError(toggleError instanceof Error ? toggleError.message : 'Kurs holatini o‘zgartirib bo‘lmadi.'); }
  };

  const toggleSubject = async (subject: CatalogSubject) => {
    const nextActive = !subject.isActive;
    if (!await confirmModal(`${subject.name} fanini ${nextActive ? 'qayta faollashtirasizmi' : 'arxivlaysizmi'}? Kurslardagi oldingi bog‘lanishlar saqlanadi.`)) return;
    try { await updateCatalogSubject(subject.id, { isActive: nextActive }); setSuccess(nextActive ? 'Fan faollashtirildi.' : 'Fan arxivlandi.'); await load(); }
    catch (toggleError) { setError(toggleError instanceof Error ? toggleError.message : 'Fan holatini o‘zgartirib bo‘lmadi.'); }
  };

  return (
    <div className="space-y-5 pb-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><div className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700"><Tx text={"Ta’lim sozlamalari"} /></div><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950"><Tx text={"Kurslar va fanlar"} /></h1><p className="mt-1 max-w-2xl text-sm text-slate-500"><Tx text={"Markazda o‘qitiladigan kurslar, ularning narxlari va kurs tarkibidagi fanlarni boshqaring."} /></p></div>
        <button type="button" onClick={() => tab === 'courses' ? openCourseForm() : openSubjectForm()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#172E6E]"><Plus className="h-4 w-4" /> {tab === 'courses' ? 'Kurs qo‘shish' : 'Fan qo‘shish'}</button>
      </header>

      {error && <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{translateStaticText(error)}<button type="button" onClick={() => setError(null)}><X className="h-4 w-4" /></button></div>}
      {success && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">{translateStaticText(success)}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1"><button type="button" onClick={() => { setTab('courses'); setShowForm(false); }} className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold ${tab === 'courses' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}><BookOpen className="h-3.5 w-3.5" /> <Tx text={"Kurslar"} /> {' '}<span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-700">{courses.filter((c) => c.isActive).length}</span></button><button type="button" onClick={() => { setTab('subjects'); setShowForm(false); }} className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold ${tab === 'subjects' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}><BookText className="h-3.5 w-3.5" /> <Tx text={"Fanlar"} /> {' '}<span className="rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] text-violet-700">{subjects.filter((s) => s.isActive).length}</span></button></div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> <Tx text={"Yangilash"} /></button>
      </div>

      {loading ? <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"Katalog yuklanmoqda..."} /></div> : tab === 'courses' ? (
        courses.length ? <div className="grid gap-3 lg:grid-cols-2">{courses.map((course) => <article key={course.id} className={`rounded-2xl border bg-white p-4 shadow-sm ${course.isActive ? 'border-slate-200' : 'border-slate-200 opacity-70'}`}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold text-slate-900">{course.name}</h3><span className={`eduflow-status-label ${course.isActive ? 'eduflow-status-success' : 'eduflow-status-neutral'}`}>{course.isActive ? 'Faol' : 'Arxivlangan'}</span></div>{course.description && <p className="mt-1 text-xs text-slate-500">{course.description}</p>}</div><div className="shrink-0 text-right"><div className="text-sm font-extrabold tabular-nums text-slate-900">{formatMoney(course.price, course.currency)}</div><div className="text-[10px] text-slate-400"><Tx text={"oyiga"} /></div></div></div><div className="mt-3 flex flex-wrap gap-1.5">{course.subjects.length ? course.subjects.map((subject) => <span key={subject.id} className="eduflow-tag">{subject.name}</span>) : <span className="text-[10px] text-slate-400"><Tx text={"Fanlar biriktirilmagan"} /></span>}</div><div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3"><div className="flex flex-wrap gap-3 text-[10px] text-slate-500"><span>{course.durationWeeks ? `${course.durationWeeks} hafta` : 'Muddat belgilanmagan'}</span><span>{course.groupCount} <Tx text={"guruh"} /></span><span>{course.enrollmentCount} <Tx text={"yozilish"} /></span></div><div className="flex gap-1.5"><button type="button" onClick={() => openCourseForm(course)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50" title={translateStaticText("Tahrirlash")}><Edit3 className="h-3.5 w-3.5" /></button><button type="button" onClick={() => void toggleCourse(course)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50" title={course.isActive ? 'Faolsizlantirish' : 'Faollashtirish'}><Power className="h-3.5 w-3.5" /></button></div></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><BookOpen className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700"><Tx text={"Kurslar hali qo‘shilmagan"} /></p><button type="button" onClick={() => openCourseForm()} className="mt-3 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white"><Tx text={"Birinchi kursni qo‘shish"} /></button></div>
      ) : (
        subjects.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{subjects.map((subject) => <article key={subject.id} className={`rounded-2xl border bg-white p-4 shadow-sm ${subject.isActive ? 'border-slate-200' : 'border-slate-200 opacity-70'}`}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold text-slate-900">{subject.name}</h3><span className={`eduflow-status-label ${subject.isActive ? 'eduflow-status-success' : 'eduflow-status-neutral'}`}>{subject.isActive ? 'Faol' : 'Arxivlangan'}</span></div>{subject.description && <p className="mt-1 text-xs text-slate-500">{subject.description}</p>}<p className="mt-3 text-[10px] text-slate-400">{subject.courseCount ?? 0} <Tx text={"ta kursga biriktirilgan"} /></p></div><div className="flex gap-1"><button type="button" onClick={() => openSubjectForm(subject)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50" title={translateStaticText("Tahrirlash")}><Edit3 className="h-3.5 w-3.5" /></button><button type="button" onClick={() => void toggleSubject(subject)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50" title={subject.isActive ? 'Faolsizlantirish' : 'Faollashtirish'}><Power className="h-3.5 w-3.5" /></button></div></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><BookText className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700"><Tx text={"Fanlar hali qo‘shilmagan"} /></p><button type="button" onClick={() => openSubjectForm()} className="mt-3 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white"><Tx text={"Birinchi fanni qo‘shish"} /></button></div>
      )}

      {showForm && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"><div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-bold text-slate-900">{tab === 'courses' ? (editingCourse ? 'Kursni tahrirlash' : 'Yangi kurs') : (editingSubject ? 'Fanni tahrirlash' : 'Yangi fan')}</h3><p className="mt-1 text-[11px] text-slate-500"><Tx text={"Ma’lumotlar markaz katalogida saqlanadi."} /></p></div><button type="button" onClick={closeForm} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div>
        {tab === 'courses' ? <form onSubmit={saveCourse} className="space-y-4 p-5"><label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600"><Tx text={"Kurs nomi *"} /></span><input required minLength={2} maxLength={120} value={courseForm.name} onChange={(e) => setCourseForm((s) => ({ ...s, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" placeholder={translateStaticText("Masalan, IELTS Foundation")} /></label><label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600"><Tx text={"Tavsif"} /></span><textarea rows={2} maxLength={1000} value={courseForm.description} onChange={(e) => setCourseForm((s) => ({ ...s, description: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" placeholder={translateStaticText("Kurs haqida qisqacha ma’lumot")} /></label><div className="grid grid-cols-2 gap-3"><label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600"><Tx text={"Oylik narx ("} />{getCurrentCurrency()}<Tx text={") *"} /></span><input required type="number" min="0" step="1" value={courseForm.price} onChange={(e) => setCourseForm((s) => ({ ...s, price: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" placeholder={translateStaticText("500000")} /></label><label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600"><Tx text={"Davomiyligi (hafta)"} /></span><input type="number" min="1" max="520" step="1" value={courseForm.durationWeeks} onChange={(e) => setCourseForm((s) => ({ ...s, durationWeeks: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" placeholder={translateStaticText("12")} /></label></div><div className="rounded-xl border border-slate-200 p-3"><div className="mb-2 text-xs font-bold text-slate-800"><Tx text={"Kurs tarkibidagi fanlar"} /></div>{subjects.filter((subject) => subject.isActive).length ? <div className="grid gap-2 sm:grid-cols-2">{subjects.filter((subject) => subject.isActive).map((subject) => <label key={subject.id} className="flex items-center gap-2 rounded-lg border border-slate-100 px-3 py-2 text-xs text-slate-700"><input type="checkbox" checked={courseForm.subjectIds.includes(subject.id)} onChange={(e) => setCourseForm((s) => ({ ...s, subjectIds: e.target.checked ? [...s.subjectIds, subject.id] : s.subjectIds.filter((id) => id !== subject.id) }))} />{subject.name}</label>)}</div> : <p className="text-[11px] text-slate-400"><Tx text={"Avval “Fanlar” bo‘limida fanlar qo‘shishingiz mumkin."} /></p>}</div><div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={closeForm} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{saving && <LoaderCircle className="h-4 w-4 animate-spin" />} <Tx text={"Saqlash"} /></button></div></form> : <form onSubmit={saveSubject} className="space-y-4 p-5"><label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600"><Tx text={"Fan nomi *"} /></span><input required minLength={2} maxLength={120} value={subjectForm.name} onChange={(e) => setSubjectForm((s) => ({ ...s, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" placeholder={translateStaticText("Masalan, Grammar")} /></label><label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600"><Tx text={"Tavsif"} /></span><textarea rows={3} maxLength={1000} value={subjectForm.description} onChange={(e) => setSubjectForm((s) => ({ ...s, description: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" placeholder={translateStaticText("Fan haqida izoh")} /></label><div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={closeForm} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{saving && <LoaderCircle className="h-4 w-4 animate-spin" />} <Tx text={"Saqlash"} /></button></div></form>}
      </div></div>}
    </div>
  );
};
