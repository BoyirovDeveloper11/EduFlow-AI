import { Tx, translateStaticText } from '../i18n';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  FileCheck2,
  LoaderCircle,
  RefreshCw,
  Save,
  Users,
} from 'lucide-react';
import { AppSelect } from '../components/AppSelect';
import {
  fetchAttendanceGroups,
  fetchAttendanceSession,
  fetchAttendanceSummary,
  saveAttendanceSession,
  type AttendanceGroupOption,
  type AttendancePeriodSummary,
  type AttendanceStatus,
  type AttendanceStudentItem,
} from '../services/attendance';

const STATUS_OPTIONS: Array<{
  value: AttendanceStatus;
  label: string;
  activeClass: string;
}> = [
  { value: 'PRESENT', label: 'Keldi', activeClass: 'border-emerald-600 bg-emerald-600 text-white' },
  { value: 'ABSENT', label: 'Kelmadi', activeClass: 'border-rose-600 bg-rose-600 text-white' },
  { value: 'LATE', label: 'Kechikdi', activeClass: 'border-amber-500 bg-amber-500 text-white' },
  { value: 'EXCUSED', label: 'Sababli', activeClass: 'border-blue-700 bg-blue-700 text-white' },
];

function todayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function periodPercent(period: AttendancePeriodSummary) {
  if (!period.total) return 0;
  return Math.round((period.present / period.total) * 100);
}

function SummaryCard({
  title,
  period,
  icon,
}: {
  title: string;
  period: AttendancePeriodSummary;
  icon: React.ReactNode;
}) {
  const percent = periodPercent(period);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500">{title}</span>
        <span className="text-slate-400">{icon}</span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div>
          <div className="text-2xl font-bold tabular-nums text-slate-900">{percent}<Tx text={"%"} /></div>
          <div className="mt-0.5 text-[11px] text-slate-500">{period.present}<Tx text={"/"} />{period.total} <Tx text={"kelgan"} /></div>
        </div>
        <div className="text-right text-[10px] leading-5 text-slate-400">
          <div>{period.absent} <Tx text={"kelmadi"} /></div>
          <div>{period.late} <Tx text={"kechikdi ·"} /> {' '}{period.excused} <Tx text={"sababli"} /></div>
          <div>{period.sessions} <Tx text={"ta dars kuni"} /></div>
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export const AttendancePage: React.FC = () => {
  const [groups, setGroups] = useState<AttendanceGroupOption[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayLocalDate);
  const [students, setStudents] = useState<AttendanceStudentItem[]>([]);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus | ''>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<{
    daily: AttendancePeriodSummary;
    weekly: AttendancePeriodSummary;
    monthly: AttendancePeriodSummary;
  } | null>(null);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setGroupsLoading(true);
    fetchAttendanceGroups()
      .then((items) => {
        if (!cancelled) {
          setGroups(items);
          setSelectedGroupId((current) => current || items[0]?.id || '');
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Guruhlarni yuklab bo‘lmadi.');
      })
      .finally(() => {
        if (!cancelled) setGroupsLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!selectedGroupId) {
      setStudents([]);
      setStatuses({});
      setNotes({});
      setSummary(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccess(null);
    Promise.all([
      fetchAttendanceSession(selectedGroupId, selectedDate),
      fetchAttendanceSummary(selectedGroupId, selectedDate),
    ])
      .then(([session, latestSummary]) => {
        if (cancelled) return;
        setStudents(session.students);
        const nextStatuses: Record<string, AttendanceStatus | ''> = {};
        const nextNotes: Record<string, string> = {};
        for (const student of session.students) {
          nextStatuses[student.id] = student.attendance?.status ?? '';
          nextNotes[student.id] = student.attendance?.note ?? '';
        }
        setStatuses(nextStatuses);
        setNotes(nextNotes);
        setSummary(latestSummary);
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Davomat ma’lumotlarini yuklab bo‘lmadi.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [selectedGroupId, selectedDate, refreshKey]);

  const selectedGroup = groups.find((group) => group.id === selectedGroupId) ?? null;
  const markedCount = useMemo(
    () => students.filter((student) => Boolean(statuses[student.id])).length,
    [students, statuses],
  );
  const allMarked = students.length > 0 && markedCount === students.length;

  const handleMarkAllPresent = () => {
    setStatuses((current) => {
      const next = { ...current };
      for (const student of students) next[student.id] = 'PRESENT';
      return next;
    });
  };

  const handleSave = async () => {
    if (!selectedGroupId || !students.length) return;
    if (!allMarked) {
      setError('Saqlashdan oldin har bir o‘quvchining davomat holatini belgilang.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const records = students.map((student) => ({
        studentId: student.id,
        status: statuses[student.id] as AttendanceStatus,
        ...(notes[student.id]?.trim() ? { note: notes[student.id].trim() } : {}),
      }));
      const result = await saveAttendanceSession({
        groupId: selectedGroupId,
        date: selectedDate,
        records,
      });
      const latestSummary = await fetchAttendanceSummary(selectedGroupId, selectedDate);
      setSummary(latestSummary);
      setSuccess(`${result.savedCount} nafar o‘quvchining davomati saqlandi.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Davomatni saqlab bo‘lmadi.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A8A]"><Tx text={"Ta’lim jarayoni"} /></div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950"><Tx text={"Davomat"} /></h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500"><Tx text={"Guruhlar bo‘yicha o‘quvchilar davomatini belgilang, saqlang va oldingi kunlar natijalarini ko‘ring."} /></p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
          <CalendarCheck className="h-4 w-4 text-blue-700" /> <Tx text={"PostgreSQL bilan sinxron"} /> {' '}</div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">{translateStaticText(error)}</span>
          <button type="button" onClick={() => setError(null)} className="text-xs font-semibold"><Tx text={"Yopish"} /></button>
        </div>
      )}
      {success && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {translateStaticText(success)}
        </div>
      )}

      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="space-y-1.5">
          <span className="text-xs font-semibold text-slate-700"><Tx text={"Guruhni tanlang"} /></span>
          <AppSelect
            value={selectedGroupId}
            onChange={(event) => setSelectedGroupId(event.target.value)}
            disabled={groupsLoading || groups.length === 0}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 disabled:bg-slate-50"
          >
            {groups.length === 0 && <option value="">Guruhlar mavjud emas</option>}
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name} · {group.course.name}{group.isActive ? '' : ' · Nofaol'}
              </option>
            ))}
          </AppSelect>
          {selectedGroup && <span className="block text-[11px] text-slate-400"><Tx text={"Faol yozilishlar:"} /> {' '}{selectedGroup.studentCount} <Tx text={"nafar"} /></span>}
        </label>
        <label className="space-y-1.5">
          <span className="text-xs font-semibold text-slate-700"><Tx text={"Dars sanasi"} /></span>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              max={todayLocalDate()}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </label>
      </section>

      {summary && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <SummaryCard title={translateStaticText("Tanlangan kun")} period={summary.daily} icon={<CalendarDays className="h-4 w-4" />} />
          <SummaryCard title={translateStaticText("Haftalik")} period={summary.weekly} icon={<Clock3 className="h-4 w-4" />} />
          <SummaryCard title={translateStaticText("Oylik")} period={summary.monthly} icon={<FileCheck2 className="h-4 w-4" />} />
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900"><Tx text={"O‘quvchilar davomati"} /></h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedGroup ? `${selectedGroup.name} · ${selectedDate}` : 'Avval guruhni tanlang'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-slate-100 px-2.5 py-2 text-[11px] font-semibold text-slate-600">
              {markedCount}<Tx text={"/"} />{students.length} <Tx text={"belgilangan"} /> {' '}</span>
            <button
              type="button"
              onClick={handleMarkAllPresent}
              disabled={isLoading || students.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" /> <Tx text={"Barchasi keldi"} /> {' '}</button>
            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
              disabled={isLoading || !selectedGroupId}
              title={translateStaticText("Qayta yuklash")}
              className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {groupsLoading || isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"Davomat yuklanmoqda..."} /> {' '}</div>
        ) : !selectedGroupId ? (
          <div className="px-6 py-16 text-center">
            <Users className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700"><Tx text={"Davomat uchun guruh topilmadi"} /></p>
            <p className="mt-1 text-xs text-slate-500"><Tx text={"Avval guruh yarating va unga o‘quvchilarni biriktiring."} /></p>
          </div>
        ) : students.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Users className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700"><Tx text={"Bu sana uchun o‘quvchilar topilmadi"} /></p>
            <p className="mt-1 text-xs text-slate-500"><Tx text={"Guruhga biriktirilgan o‘quvchilar mavjudligini tekshiring."} /></p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {students.map((student, index) => (
              <div key={student.id} className="space-y-3 px-4 py-4 sm:px-5">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex min-w-0 items-center gap-3 xl:w-64">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xs font-bold text-blue-800">
                      {index + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900">{student.fullName}</div>
                      <div className="text-[11px] text-slate-400">{student.phone}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:flex xl:flex-1 xl:justify-end">
                    {STATUS_OPTIONS.map((option) => {
                      const active = statuses[student.id] === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setStatuses((current) => ({ ...current, [student.id]: option.value }))}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${active ? option.activeClass : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
                        >
                          <Tx text={option.label} />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="pl-0 sm:pl-12">
                  <input
                    type="text"
                    maxLength={500}
                    value={notes[student.id] ?? ''}
                    onChange={(event) => setNotes((current) => ({ ...current, [student.id]: event.target.value }))}
                    placeholder={translateStaticText("Izoh (ixtiyoriy): masalan, sababli yoki kechikish sababi")}
                    className="w-full rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-[11px] text-slate-500"><Tx text={"Oldingi sanani tanlab, avval saqlangan davomatni ko‘rishingiz va tahrirlashingiz mumkin."} /></p>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving || isLoading || !students.length || !allMarked}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isSaving ? 'Saqlanmoqda...' : 'Davomatni saqlash'}
          </button>
        </div>
      </section>
    </div>
  );
};
