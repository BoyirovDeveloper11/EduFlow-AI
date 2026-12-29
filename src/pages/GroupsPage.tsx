import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  GraduationCap,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  Search,
  Users,
  UserRound,
  UserRoundPlus,
  Trash2,
  X,
} from 'lucide-react';
import { AppSelect } from '../components/AppSelect';
import { confirmModal } from '../components/AppModalProvider';
import { formatMoney } from '../services/money';
import { getCurrentCurrency } from '../services/preferences';
import {
  addStudentToGroup,
  archiveGroup,
  createGroup,
  fetchAvailableGroupStudents,
  fetchGroupOptions,
  fetchGroups,
  removeStudentFromGroup,
  updateGroup,
  type AvailableGroupStudent,
  type GroupInput,
  type GroupOptions,
  type StudyGroupItem,
} from '../services/groups';

interface GroupsPageProps {
  canManage: boolean;
  onChanged?: () => Promise<unknown> | void;
}

const WEEKDAYS = [
  { value: 1, label: 'Dushanba', short: 'Du' },
  { value: 2, label: 'Seshanba', short: 'Se' },
  { value: 3, label: 'Chorshanba', short: 'Ch' },
  { value: 4, label: 'Payshanba', short: 'Pa' },
  { value: 5, label: 'Juma', short: 'Ju' },
  { value: 6, label: 'Shanba', short: 'Sh' },
  { value: 7, label: 'Yakshanba', short: 'Ya' },
];

const EMPTY_FORM: GroupInput = {
  name: '',
  courseId: '',
  branchId: null,
  teacherId: null,
  capacity: 15,
  startsOn: null,
  endsOn: null,
  schedule: [],
  coursePrice: 0,
};

function formatDate(value: string | null) {
  if (!value) return 'Belgilanmagan';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Belgilanmagan';
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

function scheduleLabel(group: StudyGroupItem) {
  if (!group.schedule?.length) return 'Jadval belgilanmagan';
  return group.schedule
    .map((slot) => `${WEEKDAYS.find((day) => day.value === slot.day)?.short ?? slot.day} ${slot.startTime}–${slot.endTime}`)
    .join(' · ');
}

export const GroupsPage: React.FC<GroupsPageProps> = ({ canManage, onChanged }) => {
  const [groups, setGroups] = useState<StudyGroupItem[]>([]);
  const [options, setOptions] = useState<GroupOptions>({ courses: [], branches: [], teachers: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [formOpen, setFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<StudyGroupItem | null>(null);
  const [form, setForm] = useState<GroupInput>(EMPTY_FORM);
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:30');
  const [saving, setSaving] = useState(false);
  const [managingGroup, setManagingGroup] = useState<StudyGroupItem | null>(null);
  const [availableStudents, setAvailableStudents] = useState<AvailableGroupStudent[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const latestGroups = await fetchGroups();
      setGroups(latestGroups);
      if (canManage) {
        const latestOptions = await fetchGroupOptions();
        setOptions(latestOptions);
      } else {
        setOptions({ courses: [], branches: [], teachers: [] });
      }
      setManagingGroup((current) => current ? latestGroups.find((group) => group.id === current.id) ?? null : null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Guruhlarni yuklashda xatolik yuz berdi.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!managingGroup) {
      setAvailableStudents([]);
      setSelectedStudentId('');
      return;
    }
    setStudentsLoading(true);
    fetchAvailableGroupStudents(managingGroup.id)
      .then((students) => {
        if (!cancelled) {
          setAvailableStudents(students);
          setSelectedStudentId(students[0]?.id ?? '');
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'O‘quvchilar ro‘yxatini yuklab bo‘lmadi.');
      })
      .finally(() => {
        if (!cancelled) setStudentsLoading(false);
      });
    return () => { cancelled = true; };
  }, [managingGroup?.id]);

  const filteredGroups = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return groups.filter((group) => {
      const matchesStatus = activeFilter === 'ALL' || (activeFilter === 'ACTIVE' ? group.isActive : !group.isActive);
      const searchable = `${group.name} ${group.course.name} ${group.teacher?.fullName ?? ''} ${group.branch?.name ?? ''}`.toLocaleLowerCase();
      return matchesStatus && (!normalized || searchable.includes(normalized));
    });
  }, [groups, query, activeFilter]);

  const activeGroups = groups.filter((group) => group.isActive);
  const totalStudents = activeGroups.reduce((sum, group) => sum + group.studentCount, 0);
  const totalSeats = activeGroups.reduce((sum, group) => sum + group.capacity, 0);

  const openCreate = () => {
    setEditingGroup(null);
    const firstCourse = options.courses[0];
    setForm({ ...EMPTY_FORM, courseId: firstCourse?.id ?? '', coursePrice: Number(firstCourse?.price ?? 0) });
    setSelectedDays([]);
    setStartTime('18:00');
    setEndTime('19:30');
    setFormOpen(true);
  };

  const openEdit = (group: StudyGroupItem) => {
    setEditingGroup(group);
    setForm({
      name: group.name,
      courseId: group.courseId,
      branchId: group.branchId,
      teacherId: group.teacherId,
      capacity: group.capacity,
      startsOn: group.startsOn ? group.startsOn.slice(0, 10) : null,
      endsOn: group.endsOn ? group.endsOn.slice(0, 10) : null,
      schedule: group.schedule ?? [],
      coursePrice: Number(group.course.price ?? 0),
    });
    setSelectedDays(group.schedule?.map((slot) => slot.day) ?? []);
    setStartTime(group.schedule?.[0]?.startTime ?? '18:00');
    setEndTime(group.schedule?.[0]?.endTime ?? '19:30');
    setFormOpen(true);
  };

  const toggleDay = (day: number) => {
    setSelectedDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort((a, b) => a - b));
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim() || !form.courseId) {
      setError('Guruh nomi va kursni tanlash majburiy.');
      return;
    }
    if (selectedDays.length && endTime <= startTime) {
      setError('Dars tugash vaqti boshlanish vaqtidan keyin bo‘lishi kerak.');
      return;
    }
    const payload: GroupInput = {
      ...form,
      name: form.name.trim(),
      capacity: Number(form.capacity),
      schedule: selectedDays.map((day) => ({ day, startTime, endTime })),
      coursePrice: Number(form.coursePrice),
    };
    setSaving(true);
    setError(null);
    try {
      if (editingGroup) await updateGroup(editingGroup.id, payload);
      else await createGroup(payload);
      setFormOpen(false);
      await load();
      await onChanged?.();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Guruhni saqlashda xatolik yuz berdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (group: StudyGroupItem) => {
    const nextActive = !group.isActive;
    if (!nextActive && group.studentCount > 0) {
      const confirmed = await confirmModal('Guruhni nofaol qilmoqchimisiz? Undagi o‘quvchilar ro‘yxatda saqlanadi, ammo yangi o‘quvchi biriktirib bo‘lmaydi.');
      if (!confirmed) return;
    }
    setError(null);
    try {
      await updateGroup(group.id, { isActive: nextActive });
      await load();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Guruh holatini o‘zgartirib bo‘lmadi.');
    }
  };

  const handleDeleteGroup = async (group: StudyGroupItem) => {
    const confirmed = await confirmModal(`${group.name} guruhini o‘chirasizmi?

Guruh faol ro‘yxatdan arxivlanadi. O‘quvchilarning kurs yozilishlari saqlanadi va guruhdan ajratiladi; imtihon hamda davomat tarixi o‘chmaydi.`);
    if (!confirmed) return;
    try {
      await archiveGroup(group.id);
      setGroups((current) => current.filter((item) => item.id !== group.id));
      if (managingGroup?.id === group.id) setManagingGroup(null);
      await onChanged?.();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Guruhni arxivlab bo‘lmadi.');
    }
  };

  const handleAddStudent = async () => {
    if (!managingGroup || !selectedStudentId) return;
    setAssigning(true);
    setError(null);
    try {
      await addStudentToGroup(managingGroup.id, selectedStudentId);
      await load();
      const fresh = await fetchAvailableGroupStudents(managingGroup.id);
      setAvailableStudents(fresh);
      setSelectedStudentId(fresh[0]?.id ?? '');
      await onChanged?.();
    } catch (assignError) {
      setError(assignError instanceof Error ? assignError.message : 'O‘quvchini guruhga biriktirib bo‘lmadi.');
    } finally {
      setAssigning(false);
    }
  };

  const handleRemoveStudent = async (studentId: string, fullName: string) => {
    if (!managingGroup) return;
    if (!await confirmModal(`${fullName} o‘quvchisini guruhdan chiqarasizmi? Kursga yozilish saqlanadi.`)) return;
    setError(null);
    try {
      await removeStudentFromGroup(managingGroup.id, studentId);
      await load();
      const fresh = await fetchAvailableGroupStudents(managingGroup.id);
      setAvailableStudents(fresh);
      setSelectedStudentId(fresh[0]?.id ?? '');
      await onChanged?.();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'O‘quvchini guruhdan chiqarib bo‘lmadi.');
    }
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700"><Tx text={"Ta’lim jarayoni"} /></div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900"><Tx text={"Guruhlar va dars jadvali"} /></h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500"><Tx text={"Kurslar, o‘qituvchilar, haftalik mashg‘ulot va guruhdagi o‘quvchilarni boshqaring."} /></p>
        </div>
        {canManage && (
          <button type="button" onClick={openCreate} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900">
            <Plus className="h-4 w-4" /> <Tx text={"Yangi guruh"} /> {' '}</button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">{translateStaticText(error)}</span>
          <button type="button" onClick={() => setError(null)} aria-label={translateStaticText("Xabarni yopish")}><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500"><span><Tx text={"Faol guruhlar"} /></span><Users className="h-4 w-4 text-blue-700" /></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{activeGroups.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500"><span><Tx text={"Guruhlardagi o‘quvchilar"} /></span><GraduationCap className="h-4 w-4 text-emerald-700" /></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{totalStudents}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500"><span><Tx text={"Bo‘sh joylar"} /></span><UserRoundPlus className="h-4 w-4 text-violet-700" /></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{Math.max(0, totalSeats - totalStudents)}</div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="relative min-w-0 sm:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={translateStaticText("Guruh, kurs yoki o‘qituvchi...")} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-blue-400 focus:bg-white" />
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {([['ACTIVE', 'Faol'], ['ALL', 'Barchasi'], ['INACTIVE', 'Nofaol']] as const).map(([value, label]) => (
            <button key={value} type="button" onClick={() => setActiveFilter(value)} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${activeFilter === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}><Tx text={label} /></button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"Guruhlar yuklanmoqda..."} /></div>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><Users className="h-6 w-6" /></div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">{groups.length ? 'Mos guruh topilmadi' : 'Hozircha guruhlar yo‘q'}</h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500"><Tx text={"Avval kurs va o‘qituvchilarni sozlang, keyin yangi guruh yarating va unga o‘quvchilarni biriktiring."} /></p>
          {canManage && groups.length === 0 && <button type="button" onClick={openCreate} className="mt-4 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white"><Tx text={"Birinchi guruhni yaratish"} /></button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredGroups.map((group) => {
            const fill = Math.min(100, Math.round((group.studentCount / Math.max(1, group.capacity)) * 100));
            return (
              <article key={group.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-base font-bold text-slate-900">{group.name}</h3>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${group.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{group.isActive ? 'Faol' : 'Nofaol'}</span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-blue-800">{group.course.name}</p>
                      <p className="mt-1 text-[11px] font-semibold text-slate-600"><Tx text={"Oylik to‘lov:"} /> {' '}{formatMoney(group.course.price, group.course.currency)}</p>
                    </div>
                    {canManage && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button type="button" onClick={() => openEdit(group)} title={translateStaticText("Tahrirlash")} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"><Pencil className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => void handleToggleActive(group)} title={group.isActive ? 'Nofaol qilish' : 'Faollashtirish'} className="rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-50">{group.isActive ? 'To‘xtatish' : 'Faollashtirish'}</button>
                        <button type="button" onClick={() => void handleDeleteGroup(group)} title={translateStaticText("Guruhni o‘chirish")} className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5"><UserRound className="h-4 w-4 shrink-0 text-slate-400" /><div className="min-w-0"><div className="text-[10px] text-slate-400"><Tx text={"O‘qituvchi"} /></div><div className="truncate text-xs font-semibold text-slate-700">{group.teacher?.fullName ?? 'Biriktirilmagan'}</div></div></div>
                    <div className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5"><MapPin className="h-4 w-4 shrink-0 text-slate-400" /><div className="min-w-0"><div className="text-[10px] text-slate-400"><Tx text={"Filial"} /></div><div className="truncate text-xs font-semibold text-slate-700">{group.branch?.name ?? 'Filial tanlanmagan'}</div></div></div>
                    <div className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 sm:col-span-2"><CalendarDays className="h-4 w-4 shrink-0 text-slate-400" /><div className="min-w-0"><div className="text-[10px] text-slate-400"><Tx text={"Haftalik jadval"} /></div><div className="text-xs font-semibold text-slate-700">{scheduleLabel(group)}</div></div></div>
                  </div>
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]"><span className="font-semibold text-slate-600"><Tx text={"Guruh to‘liqligi"} /></span><span className="font-bold tabular-nums text-slate-800">{group.studentCount}<Tx text={"/"} />{group.capacity}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-700 transition-all" style={{ width: `${fill}%` }} /></div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400"><span><Tx text={"Boshlanish:"} /> {' '}{formatDate(group.startsOn)}</span><span><Tx text={"Tugash:"} /> {' '}{formatDate(group.endsOn)}</span></div>
                  </div>
                </div>
                <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs font-bold text-slate-800"><Tx text={"O‘quvchilar ("} />{group.studentCount}<Tx text={")"} /></div>
                    {canManage && group.isActive && <button type="button" onClick={() => setManagingGroup(group)} className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-blue-800 hover:bg-blue-50"><UserRoundPlus className="h-3.5 w-3.5" /> <Tx text={"O‘quvchi biriktirish"} /></button>}
                  </div>
                  {group.enrollments.length ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {group.enrollments.slice(0, 5).map((enrollment) => <span key={enrollment.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-medium text-slate-600"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" /><span className="truncate">{enrollment.student.fullName}</span></span>)}
                      {group.enrollments.length > 5 && <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[10px] font-semibold text-slate-600"><Tx text={"+"} />{group.enrollments.length - 5}</span>}
                    </div>
                  ) : <p className="mt-2 text-[10px] text-slate-400"><Tx text={"Hozircha o‘quvchi biriktirilmagan."} /></p>}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-base font-bold text-slate-900">{editingGroup ? 'Guruhni tahrirlash' : 'Yangi guruh yaratish'}</h3><p className="mt-0.5 text-xs text-slate-500"><Tx text={"Guruh ma’lumotlari va dars jadvalini kiriting."} /></p></div><button type="button" onClick={closeForm} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div>
            <form onSubmit={(event) => void handleSave(event)} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1.5 sm:col-span-2"><span className="text-xs font-semibold text-slate-700"><Tx text={"Guruh nomi *"} /></span><input required value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder={translateStaticText("Masalan: IELTS Evening A1")} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label>
                <label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Kurs *"} /></span><AppSelect required value={form.courseId} onChange={(event) => { const courseId = event.target.value; const course = options.courses.find((item) => item.id === courseId); setForm((current) => ({ ...current, courseId, coursePrice: Number(course?.price ?? 0) })); }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"><option value="">Kursni tanlang</option>{options.courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</AppSelect></label>
                <label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Kursning oylik to‘lovi ("} />{getCurrentCurrency()}<Tx text={") *"} /></span><input required type="number" min={0} max={999999999999.99} step="1000" value={form.coursePrice} onChange={(event) => setForm((current) => ({ ...current, coursePrice: Number(event.target.value) }))} placeholder={translateStaticText("Masalan: 500000")} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /><span className="block text-[10px] text-slate-400"><Tx text={"0"} /> {' '}{getCurrentCurrency()} <Tx text={"bo‘lsa, to‘lovlar bloklanadi. Narx shu kursga bog‘langan barcha guruhlar uchun umumiy."} /></span></label>
                <label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"O‘qituvchi"} /></span><AppSelect value={form.teacherId ?? ''} onChange={(event) => setForm((current) => ({ ...current, teacherId: event.target.value || null }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"><option value="">O‘qituvchini tanlang</option>{options.teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.fullName}</option>)}</AppSelect></label>
                <label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Filial"} /></span><AppSelect value={form.branchId ?? ''} onChange={(event) => setForm((current) => ({ ...current, branchId: event.target.value || null }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"><option value="">Filial tanlanmagan</option>{options.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</AppSelect></label>
                <label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Sig‘im (o‘quvchi soni)"} /></span><input type="number" min={1} max={100} value={form.capacity} onChange={(event) => setForm((current) => ({ ...current, capacity: Number(event.target.value) }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label>
                <label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Boshlanish sanasi"} /></span><input type="date" value={form.startsOn ?? ''} onChange={(event) => setForm((current) => ({ ...current, startsOn: event.target.value || null }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label>
                <label className="space-y-1.5"><span className="text-xs font-semibold text-slate-700"><Tx text={"Tugash sanasi"} /></span><input type="date" value={form.endsOn ?? ''} min={form.startsOn ?? undefined} onChange={(event) => setForm((current) => ({ ...current, endsOn: event.target.value || null }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label>
              </div>
              <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-3 text-[11px] leading-relaxed text-blue-900"><Tx text={"Kurs narxi yangilanganda, shu kurs bo‘yicha oylik to‘lovi 0 so‘m bo‘lgan faol o‘quv yozuvlariga ham yangi narx qo‘llanadi. Alohida narxi mavjud o‘quvchilarning to‘lovi saqlanadi."} /></div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800"><CalendarDays className="h-4 w-4 text-blue-700" /> <Tx text={"Haftalik dars kunlari"} /></div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {WEEKDAYS.map((day) => <button key={day.value} type="button" onClick={() => toggleDay(day.value)} className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${selectedDays.includes(day.value) ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>{day.short}</button>)}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="space-y-1"><span className="text-[11px] font-medium text-slate-500"><Tx text={"Boshlanish vaqti"} /></span><div className="relative"><Clock3 className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-2 text-xs outline-none focus:border-blue-500" /></div></label>
                  <label className="space-y-1"><span className="text-[11px] font-medium text-slate-500"><Tx text={"Tugash vaqti"} /></span><div className="relative"><Clock3 className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-2 text-xs outline-none focus:border-blue-500" /></div></label>
                </div>
                <p className="mt-2 text-[10px] text-slate-400"><Tx text={"Tanlangan kunlarning barchasiga bir xil vaqt qo‘llanadi."} /></p>
              </div>
              <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-4 sm:flex-row"><button type="button" onClick={closeForm} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving || !options.courses.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}{editingGroup ? 'O‘zgarishlarni saqlash' : 'Guruh yaratish'}</button></div>
            </form>
          </div>
        </div>
      )}

      {managingGroup && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setManagingGroup(null); }}>
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-base font-bold text-slate-900">{managingGroup.name}</h3><p className="mt-0.5 text-xs text-slate-500">{managingGroup.course.name} <Tx text={"· o‘quvchilarni boshqarish"} /></p></div><button type="button" onClick={() => setManagingGroup(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></div>
            <div className="space-y-4 p-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 text-xs font-bold text-slate-800"><Tx text={"O‘quvchi biriktirish"} /></div>
                {studentsLoading ? <div className="flex items-center gap-2 py-3 text-xs text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"O‘quvchilar yuklanmoqda..."} /></div> : availableStudents.length ? (
                  <div className="flex flex-col gap-2 sm:flex-row"><AppSelect value={selectedStudentId} onChange={(event) => setSelectedStudentId(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs outline-none focus:border-blue-500">{availableStudents.map((student) => <option key={student.id} value={student.id}>{student.fullName} · {student.phone}{student.hasCourseEnrollment ? '' : ' · yangi kurs yozilishi'}</option>)}</AppSelect><button type="button" onClick={() => void handleAddStudent()} disabled={assigning || !selectedStudentId || managingGroup.studentCount >= managingGroup.capacity} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{assigning ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} <Tx text={"Biriktirish"} /></button></div>
                ) : <p className="py-2 text-xs leading-relaxed text-slate-500"><Tx text={"Hozircha ushbu kursga biriktirish mumkin bo‘lgan faol o‘quvchi yo‘q. Avval O‘quvchilar sahifasida o‘quvchi yarating yoki boshqa guruhdan ajrating."} /></p>}
                <p className="mt-2 text-[10px] text-slate-400"><Tx text={"Kursga yozilishi bo‘lmagan o‘quvchiga ushbu kurs bo‘yicha faol yozilish avtomatik yaratiladi."} /></p>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between"><h4 className="text-xs font-bold text-slate-800"><Tx text={"Guruhdagi o‘quvchilar"} /></h4><span className="text-[10px] text-slate-400">{managingGroup.studentCount}<Tx text={"/"} />{managingGroup.capacity}</span></div>
                {managingGroup.enrollments.length ? <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">{managingGroup.enrollments.map((enrollment) => <div key={enrollment.id} className="flex items-center justify-between gap-3 px-3 py-3"><div className="flex min-w-0 items-center gap-2.5"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[10px] font-bold text-blue-800">{enrollment.student.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div><div className="min-w-0"><div className="truncate text-xs font-semibold text-slate-800">{enrollment.student.fullName}</div><div className="text-[10px] text-slate-400">{enrollment.student.phone}</div></div></div><button type="button" onClick={() => void handleRemoveStudent(enrollment.student.id, enrollment.student.fullName)} className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"><Tx text={"Guruhdan chiqarish"} /></button></div>)}</div> : <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400"><Tx text={"Bu guruhga hali o‘quvchi biriktirilmagan."} /></div>}
              </div>
              <div className="flex justify-end border-t border-slate-100 pt-3"><button type="button" onClick={() => setManagingGroup(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"><Tx text={"Yopish"} /></button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
