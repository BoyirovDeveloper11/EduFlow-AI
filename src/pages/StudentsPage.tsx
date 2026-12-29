import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  GraduationCap,
  Users,
  UserRoundCheck,
  PauseCircle,
  CheckCircle2,
  Pencil,
  X,
  Phone,
  AlertCircle,
  LoaderCircle,
  Trash2,
  Percent,
  Tag,
} from 'lucide-react';
import { formatMoney } from '../services/money';
import { getCurrentCurrency } from '../services/preferences';
import type {
  CreateStudentInput,
  StudentItem,
  StudentStatus,
  UpdateStudentInput,
} from '../services/students';
import { fetchCatalogCourses, type CatalogCourse } from '../services/catalog';
import { AppSelect } from '../components/AppSelect';
import { confirmModal } from '../components/AppModalProvider';

interface StudentsPageProps {
  students: StudentItem[];
  isLoading: boolean;
  error: string | null;
  onClearError: () => void;
  onCreateStudent: (input: CreateStudentInput) => Promise<void>;
  onUpdateStudent: (studentId: string, input: UpdateStudentInput) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
}

const STATUS_LABELS: Record<StudentStatus, string> = {
  ACTIVE: 'Faol',
  PAUSED: 'Vaqtincha to‘xtatilgan',
  GRADUATED: 'Bitirgan',
  LEFT: 'Ketgan',
};

const STATUS_STYLES: Record<StudentStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PAUSED: 'bg-amber-50 text-amber-700 border-amber-200',
  GRADUATED: 'bg-blue-50 text-blue-700 border-blue-200',
  LEFT: 'bg-slate-100 text-slate-600 border-slate-200',
};

type StudentFormState = {
  fullName: string; phone: string; email: string; guardianName: string; guardianPhone: string; status: StudentStatus;
  courseId: string; discountType: 'PERCENT' | 'AMOUNT'; discountValue: string;
};

const EMPTY_FORM: StudentFormState = {
  fullName: '', phone: '+998 ', email: '', guardianName: '', guardianPhone: '', status: 'ACTIVE',
  courseId: '', discountType: 'PERCENT', discountValue: '',
};

function joinedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export const StudentsPage: React.FC<StudentsPageProps> = ({
  students,
  isLoading,
  error,
  onClearError,
  onCreateStudent,
  onUpdateStudent,
  onDeleteStudent,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentStatus>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [courses, setCourses] = useState<CatalogCourse[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    fetchCatalogCourses().then((items) => setCourses(items.filter((course) => course.isActive))).catch((loadError) => setCatalogError(loadError instanceof Error ? loadError.message : 'Kurslar yuklanmadi.'));
  }, []);

  const filteredStudents = useMemo(() => students.filter((student) => {
    const text = query.trim().toLowerCase();
    const matchesQuery = !text || [
      student.fullName,
      student.phone,
      student.email ?? '',
      student.guardianName ?? '',
      student.guardianPhone ?? '',
      student.enrollments.map((enrollment) => enrollment.course.name).join(' '),
    ].some((value) => value.toLowerCase().includes(text));
    const matchesStatus = statusFilter === 'ALL' || student.status === statusFilter;
    return matchesQuery && matchesStatus;
  }), [students, query, statusFilter]);

  const activeCount = students.filter((student) => student.status === 'ACTIVE').length;
  const pausedCount = students.filter((student) => student.status === 'PAUSED').length;
  const graduatedCount = students.filter((student) => student.status === 'GRADUATED').length;

  const openCreate = () => {
    setEditingStudent(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    onClearError();
    setModalOpen(true);
  };

  const openEdit = (student: StudentItem) => {
    setEditingStudent(student);
    setForm({
      fullName: student.fullName,
      phone: student.phone,
      email: student.email ?? '',
      guardianName: student.guardianName ?? '',
      guardianPhone: student.guardianPhone ?? '',
      status: student.status,
      courseId: '', discountType: 'PERCENT', discountValue: '',
    });
    setFormError(null);
    onClearError();
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingStudent(null);
    setFormError(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.fullName.trim().length < 2 || form.phone.trim().length < 7) {
      setFormError('Ism-sharif va telefon raqamini to‘g‘ri kiriting.');
      return;
    }

    if (!editingStudent && form.courseId && form.discountValue.trim() !== '' && (Number(form.discountValue) < 0 || (form.discountType === 'PERCENT' ? Number(form.discountValue) > 100 : Number(form.discountValue) > Number(courses.find((course) => course.id === form.courseId)?.price ?? 0)))) {
      setFormError(form.discountType === 'PERCENT' ? 'Chegirma 0–100% oralig‘ida bo‘lishi kerak.' : 'Chegirma kurs narxidan oshmasligi kerak.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload: CreateStudentInput = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email?.trim() ?? '',
        guardianName: form.guardianName?.trim() ?? '',
        guardianPhone: form.guardianPhone?.trim() ?? '',
      };
      if (editingStudent) {
        await onUpdateStudent(editingStudent.id, { ...payload, status: form.status });
      } else {
        if (form.courseId) {
          payload.courseId = form.courseId;
          if (form.discountValue.trim() !== '') {
            payload.discountType = form.discountType;
            payload.discountValue = Number(form.discountValue);
          }
        }
        await onCreateStudent(payload);
      }
      setModalOpen(false);
      setEditingStudent(null);
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : 'O‘quvchi ma’lumotlarini saqlab bo‘lmadi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (student: StudentItem) => {
    const confirmed = await confirmModal(`${student.fullName} o‘quvchini faol ro‘yxatdan olib tashlaysizmi?

Uning to‘lov, imtihon va davomat tarixi saqlanadi. Faol yozilishlari bekor qilinadi.`);
    if (!confirmed) return;
    try { await onDeleteStudent(student.id); }
    catch (deleteError) { setFormError(deleteError instanceof Error ? deleteError.message : 'O‘quvchini arxivlab bo‘lmadi.'); }
  };

  const selectedCourse = courses.find((course) => course.id === form.courseId);
  const discountInput = Number(form.discountValue || 0);
  const basePrice = selectedCourse ? Number(selectedCourse.price) : 0;
  const discountAmount = form.discountType === 'PERCENT' ? basePrice * Math.min(100, Math.max(0, discountInput)) / 100 : Math.min(basePrice, Math.max(0, discountInput));
  const finalMonthlyFee = Math.max(0, basePrice - discountAmount);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A8A]"><Tx text={"Ta’lim jarayoni"} /></div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950"><Tx text={"O‘quvchilar"} /></h1>
          <p className="mt-1 text-sm text-slate-500"><Tx text={"O‘quvchilar, ota-ona kontaktlari va kursga yozilish holatini boshqaring."} /></p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#172E6E]"
        >
          <Plus className="h-4 w-4" /> <Tx text={"Yangi o‘quvchi"} /> {' '}</button>
      </div>

      {error && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex items-start gap-2"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{translateStaticText(error)}</span></div>
          <button type="button" onClick={onClearError} className="rounded p-1 hover:bg-red-100" aria-label={translateStaticText("Xatolikni yopish")}><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-500"><Tx text={"Jami o‘quvchilar"} /></span><Users className="h-4 w-4 text-blue-700" /></div>
          <div className="mt-2 text-2xl font-bold text-slate-950">{students.length}</div>
          <div className="mt-1 text-[11px] text-slate-400"><Tx text={"Tashkilot bazasida"} /></div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-500"><Tx text={"Faol"} /></span><UserRoundCheck className="h-4 w-4 text-emerald-600" /></div>
          <div className="mt-2 text-2xl font-bold text-slate-950">{activeCount}</div>
          <div className="mt-1 text-[11px] text-slate-400"><Tx text={"Ta’lim olayotganlar"} /></div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-500"><Tx text={"Vaqtincha to‘xtagan"} /></span><PauseCircle className="h-4 w-4 text-amber-600" /></div>
          <div className="mt-2 text-2xl font-bold text-slate-950">{pausedCount}</div>
          <div className="mt-1 text-[11px] text-slate-400"><Tx text={"Faoliyati pauzada"} /></div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-500"><Tx text={"Bitirgan"} /></span><CheckCircle2 className="h-4 w-4 text-indigo-600" /></div>
          <div className="mt-2 text-2xl font-bold text-slate-950">{graduatedCount}</div>
          <div className="mt-1 text-[11px] text-slate-400"><Tx text={"Kursni yakunlaganlar"} /></div>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900"><Tx text={"O‘quvchilar ro‘yxati"} /></h2>
            <p className="mt-0.5 text-xs text-slate-500"><Tx text={"CRM’dan aylantirilgan va qo‘lda yaratilgan o‘quvchilar."} /></p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={translateStaticText("Ism, telefon yoki kurs...")} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-blue-400 focus:bg-white" />
            </div>
            <AppSelect value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'ALL' | StudentStatus)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-400">
              <option value="ALL">Barcha holatlar</option>
              <option value="ACTIVE">Faol</option>
              <option value="PAUSED">Vaqtincha to‘xtatilgan</option>
              <option value="GRADUATED">Bitirgan</option>
              <option value="LEFT">Ketgan</option>
            </AppSelect>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"O‘quvchilar yuklanmoqda..."} /></div>
        ) : filteredStudents.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><GraduationCap className="h-6 w-6" /></div>
            <div className="mt-3 text-sm font-bold text-slate-900">{students.length === 0 ? 'Hozircha o‘quvchilar yo‘q' : 'Qidiruv bo‘yicha natija topilmadi'}</div>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500"><Tx text={"Lidni CRM’da “To‘lov” bosqichiga o‘tkazib, uning kartasidan o‘quvchiga aylantiring yoki yangi o‘quvchi qo‘shing."} /></p>
            {students.length === 0 && <button type="button" onClick={openCreate} className="mt-4 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white"><Tx text={"O‘quvchi qo‘shish"} /></button>}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3"><Tx text={"O‘quvchi"} /></th>
                    <th className="px-4 py-3"><Tx text={"Kurs / Guruh"} /></th>
                    <th className="px-4 py-3"><Tx text={"Oylik to‘lov"} /></th>
                    <th className="px-4 py-3"><Tx text={"Qo‘shilgan sana"} /></th>
                    <th className="px-4 py-3"><Tx text={"Holat"} /></th>
                    <th className="px-4 py-3 text-right"><Tx text={"Amal"} /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => {
                    const enrollment = student.enrollments[0];
                    return (
                      <tr key={student.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xs font-bold text-blue-800">{student.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-slate-900">{student.fullName}</div>
                              <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500"><Phone className="h-3 w-3" />{student.phone}</div>
                              {student.sourceLeadId && <span className="mt-1 inline-flex rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-semibold text-blue-700"><Tx text={"CRM’dan o‘tgan"} /></span>}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-xs font-semibold text-slate-800">{enrollment?.course.name ?? 'Kurs biriktirilmagan'}</div>
                          <div className="mt-1 text-[10px] text-slate-500">{enrollment?.group?.name ?? 'Guruh biriktirilmagan'}</div>
                        </td>
                        <td className="px-4 py-4 text-xs font-semibold tabular-nums text-slate-800">
                          {enrollment ? formatMoney(enrollment.monthlyFee, enrollment.currency) : '—'}
                          {enrollment && Number(enrollment.discountAmount ?? 0) > 0 && <div className="mt-1 text-[10px] font-medium text-emerald-700"><Tx text={"Chegirma:"} /> {' '}{enrollment.discountType === 'PERCENT' ? `${Number(enrollment.discountValue ?? 0)}%` : formatMoney(enrollment.discountAmount, enrollment.currency)}</div>}
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-500">{joinedDate(student.joinedAt)}</td>
                        <td className="px-4 py-4"><span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold ${STATUS_STYLES[student.status]}`}><Tx text={STATUS_LABELS[student.status]} /></span></td>
                        <td className="px-4 py-4 text-right"><div className="flex justify-end gap-1.5"><button type="button" onClick={() => openEdit(student)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"><Pencil className="h-3 w-3" /> <Tx text={"Tahrirlash"} /></button><button type="button" onClick={() => void handleDelete(student)} title={translateStaticText("O‘quvchini o‘chirish")} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1.5 text-[10px] font-semibold text-rose-700 transition hover:bg-rose-50"><Trash2 className="h-3 w-3" /></button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredStudents.map((student) => {
                const enrollment = student.enrollments[0];
                return (
                  <div key={student.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xs font-bold text-blue-800">{student.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>
                        <div className="min-w-0"><div className="truncate text-sm font-bold text-slate-900">{student.fullName}</div><div className="mt-1 text-xs text-slate-500">{student.phone}</div></div>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-semibold ${STATUS_STYLES[student.status]}`}><Tx text={STATUS_LABELS[student.status]} /></span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-slate-50 p-2.5"><div className="text-[10px] text-slate-500"><Tx text={"Kurs"} /></div><div className="mt-1 font-semibold text-slate-800">{enrollment?.course.name ?? 'Biriktirilmagan'}</div></div>
                      <div className="rounded-lg bg-slate-50 p-2.5"><div className="text-[10px] text-slate-500"><Tx text={"Oylik to‘lov"} /></div><div className="mt-1 font-semibold text-slate-800">{enrollment ? formatMoney(enrollment.monthlyFee, enrollment.currency) : '—'}</div>{enrollment && Number(enrollment.discountAmount ?? 0) > 0 && <div className="mt-1 text-[10px] font-medium text-emerald-700">{enrollment.discountType === 'PERCENT' ? `${Number(enrollment.discountValue ?? 0)}% chegirma` : `${formatMoney(enrollment.discountAmount, enrollment.currency)} chegirma`}</div>}</div>
                    </div>
                    <div className="flex gap-2"><button type="button" onClick={() => openEdit(student)} className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"><Tx text={"Ma’lumotlarni tahrirlash"} /></button><button type="button" onClick={() => void handleDelete(student)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700"><Trash2 className="h-4 w-4" /></button></div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-[10px] text-slate-400"><span>{filteredStudents.length} <Tx text={"ta o‘quvchi ko‘rsatilmoqda"} /></span><span>{students.reduce((sum, student) => sum + student.paymentCount, 0)} <Tx text={"ta to‘lov yozuvi"} /></span></div>
          </>
        )}
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div><h3 className="text-sm font-bold text-slate-950">{editingStudent ? 'O‘quvchini tahrirlash' : 'Yangi o‘quvchi'}</h3><p className="mt-0.5 text-[11px] text-slate-500"><Tx text={"Ma’lumotlar tashkilot bazasida saqlanadi."} /></p></div>
              <button type="button" onClick={closeModal} disabled={saving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-40" aria-label={translateStaticText("Yopish")}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {formError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{formError}</div>}
              <div><label className="mb-1 block text-xs font-semibold text-slate-700"><Tx text={"Ism-sharifi *"} /></label><input required minLength={2} maxLength={120} value={form.fullName} onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400" placeholder={translateStaticText("Masalan: Jasurbek Alimov")} /></div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-xs font-semibold text-slate-700"><Tx text={"Telefon *"} /></label><input required minLength={7} maxLength={30} value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400" placeholder={translateStaticText("+998 90 123 45 67")} /></div><div><label className="mb-1 block text-xs font-semibold text-slate-700"><Tx text={"Email"} /></label><input type="email" maxLength={254} value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400" placeholder={translateStaticText("student@example.com")} /></div></div>
              {!editingStudent && <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800"><GraduationCap className="h-4 w-4 text-blue-700" /> <Tx text={"Kursga yozilish (ixtiyoriy)"} /></div>
                <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600"><Tx text={"Kurs"} /></span><AppSelect value={form.courseId} onChange={(event) => setForm((current) => ({ ...current, courseId: event.target.value, discountValue: '' }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400"><option value="">Hozircha kurs tanlanmagan</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.name} · {formatMoney(course.price, course.currency)}/oy</option>)}</AppSelect></label>
                {catalogError && <p className="text-[10px] text-rose-600">{catalogError}</p>}
                {selectedCourse && <>
                  <div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-slate-50 p-2.5"><div className="text-[10px] text-slate-500"><Tx text={"Kurs narxi"} /></div><div className="mt-1 text-xs font-bold text-slate-800">{formatMoney(basePrice, courses.find((item) => item.id === form.courseId)?.currency ?? 'UZS')}</div></div><div className="rounded-lg bg-slate-50 p-2.5"><div className="text-[10px] text-slate-500"><Tx text={"Chegirmadan keyin"} /></div><div className="mt-1 text-xs font-bold text-emerald-700">{formatMoney(finalMonthlyFee, courses.find((item) => item.id === form.courseId)?.currency ?? 'UZS')}</div></div></div>
                  <div><span className="mb-1.5 block text-xs font-semibold text-slate-600"><Tx text={"Chegirma turi"} /></span><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setForm((current) => ({ ...current, discountType: 'PERCENT' }))} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${form.discountType === 'PERCENT' ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-500'}`}><Percent className="mr-1 inline h-3.5 w-3.5" /> <Tx text={"Foiz (%)"} /></button><button type="button" onClick={() => setForm((current) => ({ ...current, discountType: 'AMOUNT' }))} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${form.discountType === 'AMOUNT' ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-500'}`}><Tag className="mr-1 inline h-3.5 w-3.5" /> <Tx text={"Summa ("} />{courses.find((item) => item.id === form.courseId)?.currency ?? getCurrentCurrency()}<Tx text={")"} /></button></div></div>
                  <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600"><Tx text={"Chegirma qiymati"} /> {' '}{form.discountType === 'PERCENT' ? '(%)' : `(${courses.find((item) => item.id === form.courseId)?.currency ?? getCurrentCurrency()})`}</span><input type="number" min="0" max={form.discountType === 'PERCENT' ? 100 : basePrice} step={form.discountType === 'PERCENT' ? '0.01' : '1'} value={form.discountValue} onChange={(event) => setForm((current) => ({ ...current, discountValue: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400" placeholder={form.discountType === 'PERCENT' ? 'Masalan: 15' : 'Masalan: 100000'} /></label>
                  <p className="text-[10px] leading-relaxed text-slate-500"><Tx text={"Chegirma faqat ushbu o‘quvchining kurs to‘loviga qo‘llanadi. Kursning umumiy narxi o‘zgarmaydi."} /></p>
                </>}
              </div>}
              <div className="border-t border-slate-100 pt-3"><div className="mb-3 text-xs font-bold text-slate-800"><Tx text={"Ota-ona / vasiy ma’lumotlari (ixtiyoriy)"} /></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-xs font-semibold text-slate-700"><Tx text={"Ota-ona ismi"} /></label><input maxLength={120} value={form.guardianName} onChange={(event) => setForm((current) => ({ ...current, guardianName: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400" placeholder={translateStaticText("Ota-ona F.I.Sh.")} /></div><div><label className="mb-1 block text-xs font-semibold text-slate-700"><Tx text={"Ota-ona telefoni"} /></label><input maxLength={30} value={form.guardianPhone} onChange={(event) => setForm((current) => ({ ...current, guardianPhone: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400" placeholder={translateStaticText("+998 90 000 00 00")} /></div></div></div>
              {editingStudent && <div><label className="mb-1 block text-xs font-semibold text-slate-700"><Tx text={"O‘quvchi holati"} /></label><AppSelect value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as StudentStatus }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400"><option value="ACTIVE">Faol</option><option value="PAUSED">Vaqtincha to‘xtatilgan</option><option value="GRADUATED">Bitirgan</option><option value="LEFT">Ketgan</option></AppSelect></div>}
              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end"><button type="button" onClick={closeModal} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 disabled:opacity-50"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60">{saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}{saving ? 'Saqlanmoqda...' : 'Saqlash'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
