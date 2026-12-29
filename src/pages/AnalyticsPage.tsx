import { translateStaticText, Tx, getActiveIntlLocale } from '../i18n';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  GraduationCap,
  Lightbulb,
  LoaderCircle,
  Printer,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { fetchReportOverview, type ReportData, type ReportFilters } from '../services/reports';
import { StyledSelect } from '../components/StyledSelect';
import { formatMoney } from '../services/money';

export type AnalyticsView = 'analytics' | 'reports';

function toDateInput(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function initialFilters(): ReportFilters {
  const today = new Date();
  const from = new Date(today);
  from.setDate(today.getDate() - 29);
  return { from: toDateInput(from), to: toDateInput(today) };
}


function formatCount(value: number) {
  return new Intl.NumberFormat(getActiveIntlLocale()).format(value);
}

function shortDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { day: '2-digit', month: 'short' }).format(new Date(year, month - 1, day));
}

function escapeCsv(value: string | number) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

type SmartInsight = {
  tone: 'positive' | 'warning' | 'neutral';
  title: string;
  description: string;
};

function buildSmartInsights(data: ReportData): SmartInsight[] {
  const insights: SmartInsight[] = [];
  const highestDebtGroup = [...data.groups].sort((a, b) => b.outstanding - a.outstanding)[0];
  const topRevenueGroup = [...data.groups].sort((a, b) => b.revenue - a.revenue)[0];
  const highestRevenueDay = [...data.trend].sort((a, b) => b.revenue - a.revenue)[0];

  if (data.cards.unpricedEnrollments > 0) {
    insights.push({
      tone: 'warning',
      title: 'Narxi belgilanmagan yozuvlar bor',
      description: `${formatCount(data.cards.unpricedEnrollments)} ta faol yozuv uchun oylik to‘lov narxi belgilanmagan. Qarzdorlik hisoboti to‘liq chiqishi uchun ushbu yozuvlarni tekshiring.`,
    });
  }

  if (data.attendance.total > 0) {
    if (data.attendance.rate < 75) {
      insights.push({
        tone: 'warning',
        title: 'Davomat ko‘rsatkichini tekshiring',
        description: `Davomat ${data.attendance.rate}% ni tashkil qildi. Kelmaganlar soni ${formatCount(data.attendance.absent)} ta; guruhlar kesimidagi jadval orqali holatni aniqlashtiring.`,
      });
    } else if (data.attendance.rate >= 90) {
      insights.push({
        tone: 'positive',
        title: 'Davomat ko‘rsatkichi yuqori',
        description: `Tanlangan davrda davomat ${data.attendance.rate}% bo‘ldi. Natijani saqlab qolish uchun guruhlar kesimidagi ko‘rsatkichlarni kuzatib boring.`,
      });
    } else {
      insights.push({
        tone: 'neutral',
        title: 'Davomat barqaror kuzatilmoqda',
        description: `Davomat ${data.attendance.rate}% ni tashkil qildi. Kelmagan va kechikkanlar sonini guruhlar bo‘yicha solishtiring.`,
      });
    }
  } else {
    insights.push({
      tone: 'neutral',
      title: 'Davomat ma’lumoti yetarli emas',
      description: 'Tanlangan sana oralig‘ida davomat yozuvlari topilmadi.',
    });
  }

  if (data.cards.outstanding > 0) {
    insights.push({
      tone: 'warning',
      title: 'Qarzdorlik mavjud',
      description: `${formatMoney(data.cards.outstanding, data.currency)} miqdorida joriy qarzdorlik hisoblangan${highestDebtGroup && highestDebtGroup.outstanding > 0 ? `. Eng katta qarzdorlik “${highestDebtGroup.name}” guruhida` : ''}.`,
    });
  }

  if (data.cards.revenue > 0 && highestRevenueDay && highestRevenueDay.revenue > 0) {
    insights.push({
      tone: 'positive',
      title: 'Tushum bo‘yicha eng faol kun',
      description: `${shortDate(highestRevenueDay.date)} kuni ${formatMoney(highestRevenueDay.revenue, data.currency)} tushum qayd etilgan${topRevenueGroup && topRevenueGroup.revenue > 0 ? `. Guruhlar orasida “${topRevenueGroup.name}” eng yuqori tushumga ega` : ''}.`,
    });
  } else {
    insights.push({
      tone: 'neutral',
      title: 'To‘lovlar topilmadi',
      description: 'Tanlangan sana va guruh filtrlari bo‘yicha tasdiqlangan tushum qayd etilmagan.',
    });
  }

  if (data.cards.newLeads > 0 || data.cards.convertedLeads > 0) {
    insights.push({
      tone: 'neutral',
      title: 'Lidlar harakati',
      description: `Davr ichida ${formatCount(data.cards.newLeads)} ta yangi lid kelgan va ${formatCount(data.cards.convertedLeads)} ta lid o‘quvchiga aylangan. Bu sonlar davr hodisalarini ko‘rsatadi; ular bir xil lidlar to‘plami bo‘yicha konversiya foizi emas.`,
    });
  }

  return insights.slice(0, 5);
}

function downloadCsv(data: ReportData) {
  const rows: Array<Array<string | number>> = [
    ['EduFlow AI — Hisobot'],
    ['Boshlanish sanasi', data.from],
    ['Tugash sanasi', data.to],
    [],
    ['Umumiy ko‘rsatkich', 'Qiymat'],
    ['Faol o‘quvchilar', data.cards.activeStudents],
    ['Yangi o‘quvchilar', data.cards.newStudents],
    ['Faol guruhlar', data.cards.activeGroups],
    ['Faol guruh yozuvlari', data.cards.activeEnrollments],
    ['Yangi lidlar', data.cards.newLeads],
    ['Guruhga aylangan lidlar', data.cards.convertedLeads],
    ['Tushum', data.cards.revenue],
    ['To‘lovlar soni', data.cards.paymentCount],
    ['Jami hisoblangan to‘lov', data.cards.cumulativeExpected],
    ['Jami qarzdorlik', data.cards.outstanding],
    ['Narxi belgilanmagan yozuvlar', data.cards.unpricedEnrollments],
    ['Davomat foizi', `${data.attendance.rate}%`],
    ['Kelgan', data.attendance.present],
    ['Kechikkan', data.attendance.late],
    ['Kelmagan', data.attendance.absent],
    ['Sababli', data.attendance.excused],
    [],
    ['Guruh', 'Kurs', 'O‘qituvchi', 'Faol o‘quvchilar', 'Tushum', 'Qarzdorlik', 'Davomat', 'Davomat yozuvlari'],
    ...data.groups.map((group) => [
      group.name,
      group.courseName,
      group.teacherName,
      group.activeStudents,
      group.revenue,
      group.outstanding,
      `${group.attendanceRate}%`,
      group.attendanceCount,
    ]),
    [],
    ['Sana', 'Tushum', 'To‘lovlar soni', 'Davomat yozuvlari', 'Kelgan / kechikkan'],
    ...data.trend.map((item) => [item.date, item.revenue, item.paymentCount, item.attendanceCount, item.attendedCount]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(';')).join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `eduflow-hisobot-${data.from}-${data.to}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  accent = 'blue',
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'green' | 'amber' | 'rose' | 'violet' | 'slate';
}) {
  const accents = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    violet: 'bg-violet-50 text-violet-700',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500"><Tx text={label} /></span>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accents[accent]}`}>{icon}</span>
      </div>
      <div className="mt-3 break-words text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">{value}</div>
      <div className="mt-1 text-[11px] text-slate-400">{detail}</div>
    </div>
  );
}

export const AnalyticsPage: React.FC<{ view?: AnalyticsView }> = ({ view = 'analytics' }) => {
  const [filters, setFilters] = useState<ReportFilters>(initialFilters);
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchReportOverview(filters, controller.signal)
      .then(setData)
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : 'Hisobot ma’lumotlarini yuklab bo‘lmadi.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, refreshKey]);

  const maxRevenue = useMemo(() => Math.max(1, ...(data?.trend.map((item) => item.revenue) ?? [1])), [data]);
  const totalAttended = (data?.attendance.present ?? 0) + (data?.attendance.late ?? 0);
  const smartInsights = useMemo(() => data ? buildSmartInsights(data) : [], [data]);
  const attendanceSlices = data ? [
    { label: 'Kelgan', value: data.attendance.present, color: 'bg-emerald-500' },
    { label: 'Kechikkan', value: data.attendance.late, color: 'bg-amber-400' },
    { label: 'Kelmagan', value: data.attendance.absent, color: 'bg-rose-500' },
    { label: 'Sababli', value: data.attendance.excused, color: 'bg-slate-300' },
  ] : [];

  const updateFilters = (updates: Partial<ReportFilters>) => {
    setFilters((current) => ({ ...current, ...updates }));
  };

  const clearFilters = () => setFilters((current) => ({ from: current.from, to: current.to }));
  const isReports = view === 'reports';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-950">{isReports ? 'Hisobotlar markazi' : 'Markaz analitikasi'}</h2>
          <p className="mt-1 text-xs text-slate-500">
            {isReports
              ? 'Tanlangan davr bo‘yicha moliya, davomat va guruhlar kesimidagi hisobotlar'
              : 'O‘quvchilar, guruhlar, tushum va davomat bo‘yicha real vaqtga yaqin ko‘rsatkichlar'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button type="button" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> <Tx text={"Yangilash"} /> {' '}</button>
          <button type="button" onClick={() => data && downloadCsv(data)} disabled={!data || loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            <Download className="h-4 w-4" /> <Tx text={"Excel uchun CSV"} /> {' '}</button>
          <button type="button" onClick={() => window.print()} disabled={!data || loading} className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
            <Printer className="h-4 w-4" /> <Tx text={"PDF / Chop etish"} /> {' '}</button>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 no-print">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-700">
          <CalendarDays className="h-4 w-4 text-slate-400" /> <Tx text={"Hisobot filtrlari"} /> {' '}</div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text={"Boshlanish sanasi"} /></span>
            <input type="date" value={filters.from} max={filters.to} onChange={(event) => { if (event.target.value) updateFilters({ from: event.target.value }); }} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-blue-400 focus:bg-white" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text={"Tugash sanasi"} /></span>
            <input type="date" value={filters.to} min={filters.from} onChange={(event) => { if (event.target.value) updateFilters({ to: event.target.value }); }} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-blue-400 focus:bg-white" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text={"Guruh"} /></span>
            <StyledSelect
              ariaLabel="Guruh filtri"
              value={filters.groupId ?? ''}
              onChange={(value) => updateFilters({ groupId: value || undefined })}
              className="h-10"
              options={[
                { value: '', label: 'Barcha guruhlar' },
                ...(data?.filters.groups.filter((group) => (!filters.courseId || group.courseId === filters.courseId) && (!filters.teacherId || group.teacherId === filters.teacherId)).map((group) => ({ value: group.id, label: group.name })) ?? []),
              ]}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text={"Kurs"} /></span>
            <StyledSelect
              ariaLabel="Kurs filtri"
              value={filters.courseId ?? ''}
              onChange={(value) => updateFilters({ courseId: value || undefined, groupId: undefined })}
              className="h-10"
              options={[{ value: '', label: 'Barcha kurslar' }, ...(data?.filters.courses.map((course) => ({ value: course.id, label: course.name })) ?? [])]}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-500"><Tx text={"O‘qituvchi"} /></span>
            <StyledSelect
              ariaLabel="O‘qituvchi filtri"
              value={filters.teacherId ?? ''}
              onChange={(value) => updateFilters({ teacherId: value || undefined, groupId: undefined })}
              className="h-10"
              options={[{ value: '', label: 'Barcha o‘qituvchilar' }, ...(data?.filters.teachers.map((teacher) => ({ value: teacher.id, label: teacher.fullName })) ?? [])]}
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[7, 30, 90].map((days) => {
              const to = toDateInput(new Date());
              const fromDate = new Date();
              fromDate.setDate(fromDate.getDate() - (days - 1));
              const from = toDateInput(fromDate);
              const active = filters.from === from && filters.to === to;
              return <button key={days} type="button" onClick={() => updateFilters({ from, to })} className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${active ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}><Tx text={"So‘nggi"} /> {' '}{days} <Tx text={"kun"} /></button>;
            })}
          </div>
          <button type="button" onClick={clearFilters} className="text-[11px] font-semibold text-slate-500 hover:text-slate-900"><Tx text={"Filtrlarni tozalash"} /></button>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{translateStaticText(error)}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="flex min-h-64 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-xs text-slate-500">
          <LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"Haqiqiy hisobot ma’lumotlari yuklanmoqda..."} /> {' '}</div>
      ) : data ? (
        <div className="report-print-area space-y-5">
          <div className="hidden text-center print:block">
            <h1 className="text-xl font-bold"><Tx text={"EduFlow AI —"} /> {' '}{isReports ? 'Hisobotlar' : 'Analitika'}</h1>
            <p className="mt-1 text-xs text-slate-500">{data.from} <Tx text={"—"} /> {' '}{data.to}</p>
          </div>

          {loading && <div className="text-right text-[11px] text-slate-400"><Tx text={"Ma’lumotlar yangilanmoqda..."} /></div>}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Faol o‘quvchilar" value={formatCount(data.cards.activeStudents)} detail={`Tanlangan davrda +${formatCount(data.cards.newStudents)} yangi`} icon={<GraduationCap className="h-4 w-4" />} accent="blue" />
            <MetricCard label="Faol guruhlar" value={formatCount(data.cards.activeGroups)} detail={`${formatCount(data.cards.activeEnrollments)} ta faol yozuv`} icon={<BookOpen className="h-4 w-4" />} accent="violet" />
            <MetricCard label="Davr tushumi" value={formatMoney(data.cards.revenue, data.currency)} detail={`${formatCount(data.cards.paymentCount)} ta qabul qilingan to‘lov`} icon={<Wallet className="h-4 w-4" />} accent="green" />
            <MetricCard label="Jami qarzdorlik" value={formatMoney(data.cards.outstanding, data.currency)} detail={`${formatCount(data.cards.unpricedEnrollments)} ta yozuvda narx yo‘q`} icon={<Clock3 className="h-4 w-4" />} accent="rose" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Yangi lidlar" value={formatCount(data.cards.newLeads)} detail="Tanlangan davrda kelgan lidlar" icon={<Users className="h-4 w-4" />} accent="slate" />
            <MetricCard label="Guruhga aylangan lidlar" value={formatCount(data.cards.convertedLeads)} detail="Davr ichida o‘quvchiga aylanganlar" icon={<CheckCircle2 className="h-4 w-4" />} accent="green" />
            <MetricCard label="Davomat foizi" value={`${data.attendance.rate}%`} detail={`${formatCount(data.attendance.total)} ta davomat yozuvi`} icon={<Activity className="h-4 w-4" />} accent="amber" />
            <MetricCard label="Kelgan / kechikkan" value={formatCount(totalAttended)} detail={`${formatCount(data.attendance.absent)} ta kelmagan · ${formatCount(data.attendance.excused)} ta sababli`} icon={<TrendingUp className="h-4 w-4" />} accent="blue" />
          </div>

          <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/80 to-white p-4 shadow-sm sm:p-5" aria-labelledby="smart-insights-title">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><Lightbulb className="h-4 w-4" /></span>
                <div>
                  <h3 id="smart-insights-title" className="text-sm font-bold text-slate-900"><Tx text={"Aqlli xulosalar"} /></h3>
                  <p className="mt-1 text-[11px] text-slate-500"><Tx text={"Tanlangan hisobot ma’lumotlari asosidagi mahalliy tahlil. OpenAI API chaqirilmaydi."} /></p>
                </div>
              </div>
              <span className="rounded-full border border-blue-100 bg-white px-2.5 py-1 text-[10px] font-semibold text-blue-700"><Tx text={"API ishlatilmaydi"} /></span>
            </div>
            {smartInsights.length ? (
              <div className="mt-4 grid gap-2 md:grid-cols-2">
                {smartInsights.map((insight, index) => {
                  const toneClass = insight.tone === 'warning'
                    ? 'border-amber-200 bg-amber-50/70'
                    : insight.tone === 'positive'
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-slate-200 bg-white/80';
                  const dotClass = insight.tone === 'warning'
                    ? 'bg-amber-500'
                    : insight.tone === 'positive'
                      ? 'bg-emerald-500'
                      : 'bg-blue-500';
                  return (
                    <div key={`${insight.title}-${index}`} className={`rounded-xl border p-3 ${toneClass}`}>
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-800"><span className={`h-2 w-2 rounded-full ${dotClass}`} />{insight.title}</div>
                      <p className="mt-1.5 pl-4 text-[11px] leading-relaxed text-slate-600">{insight.description}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-slate-200 bg-white/80 p-3 text-xs text-slate-500"><Tx text={"Xulosa chiqarish uchun yetarli ma’lumot topilmadi."} /></p>
            )}
          </section>

          <div className="grid gap-5 xl:grid-cols-12">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900"><Tx text={"Kunlik tushum dinamikasi"} /></h3>
                  <p className="mt-1 text-[11px] text-slate-400"><Tx text={"Faqat PAID va PARTIALLY_PAID holatidagi real to‘lovlar"} /></p>
                </div>
                <BarChart3 className="h-5 w-5 text-blue-700" />
              </div>
              {data.trend.some((item) => item.revenue > 0) ? (
                <>
                  <div className="mt-6 flex h-48 items-end gap-1 border-b border-slate-100 pb-2">
                    {data.trend.map((item) => (
                      <div key={item.date} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
                        <div title={`${shortDate(item.date)} · ${formatMoney(item.revenue, data.currency)} · ${item.paymentCount} to‘lov`} className="w-full max-w-7 rounded-t-md bg-gradient-to-t from-blue-800 to-blue-500 transition-opacity group-hover:opacity-80" style={{ height: `${Math.max(item.revenue > 0 ? 3 : 0, (item.revenue / maxRevenue) * 100)}%` }} />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400"><span>{shortDate(data.trend[0].date)}</span><span>{shortDate(data.trend[data.trend.length - 1].date)}</span></div>
                  <div className="mt-3 text-xs font-semibold text-slate-700"><Tx text={"Jami:"} /> {' '}{formatMoney(data.cards.revenue, data.currency)}</div>
                </>
              ) : (
                <div className="flex h-48 items-center justify-center text-xs text-slate-400"><Tx text={"Tanlangan davrda to‘lov topilmadi."} /></div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:col-span-4">
              <h3 className="text-sm font-bold text-slate-900"><Tx text={"Davomat tarkibi"} /></h3>
              <p className="mt-1 text-[11px] text-slate-400"><Tx text={"Kelgan va kechikkanlar davomat foiziga kiritiladi"} /></p>
              <div className="mt-5 space-y-4">
                {attendanceSlices.map((slice) => {
                  const percentage = data.attendance.total ? (slice.value / data.attendance.total) * 100 : 0;
                  return (
                    <div key={slice.label}>
                      <div className="mb-1.5 flex items-center justify-between text-xs"><span className="text-slate-600">{slice.label}</span><strong className="tabular-nums text-slate-900">{formatCount(slice.value)} <Tx text={"·"} /> {' '}{percentage.toFixed(1)}<Tx text={"%"} /></strong></div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${slice.color}`} style={{ width: `${percentage}%` }} /></div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600"><Tx text={"Umumiy davomat:"} /> {' '}<strong className="text-slate-900">{data.attendance.rate}<Tx text={"%"} /></strong></div>
            </section>
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-4 sm:px-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900"><Tx text={"Guruhlar kesimida natijalar"} /></h3>
                <p className="mt-1 text-[11px] text-slate-400"><Tx text={"Guruh, kurs, o‘qituvchi, to‘lov va davomat ko‘rsatkichlari"} /></p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500">{formatCount(data.groups.length)} <Tx text={"ta guruh"} /></span>
            </div>
            {data.groups.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-slate-400"><Tx text={"Tanlangan filtr bo‘yicha guruh topilmadi."} /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-bold"><Tx text={"Guruh"} /></th>
                      <th className="px-4 py-3 font-bold"><Tx text={"Kurs / o‘qituvchi"} /></th>
                      <th className="px-4 py-3 text-right font-bold"><Tx text={"O‘quvchilar"} /></th>
                      <th className="px-4 py-3 text-right font-bold"><Tx text={"Tushum"} /></th>
                      <th className="px-4 py-3 text-right font-bold"><Tx text={"Qarz"} /></th>
                      <th className="px-4 py-3 text-right font-bold"><Tx text={"Davomat"} /></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.groups.map((group) => (
                      <tr key={group.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3"><div className="font-semibold text-slate-800">{group.name}</div><div className={`mt-1 text-[10px] ${group.isActive ? 'text-emerald-600' : 'text-slate-400'}`}>{group.isActive ? 'Faol' : 'Nofaol'}</div></td>
                        <td className="px-4 py-3"><div className="font-medium text-slate-700">{group.courseName}</div><div className="mt-1 text-[10px] text-slate-400">{group.teacherName}</div></td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">{formatCount(group.activeStudents)}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">{formatMoney(group.revenue, data.currency)}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-600">{formatMoney(group.outstanding, data.currency)}</td>
                        <td className="px-4 py-3 text-right"><span className="font-bold text-slate-800">{group.attendanceRate}<Tx text={"%"} /></span><div className="mt-1 text-[10px] text-slate-400">{formatCount(group.attendanceCount)} <Tx text={"yozuv"} /></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {isReports && (
            <section className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-emerald-600" /><h3 className="text-sm font-bold text-slate-900"><Tx text={"Moliyaviy xulosa"} /></h3></div>
                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex justify-between gap-3"><span className="text-slate-500"><Tx text={"Tanlangan davr tushumi"} /></span><strong>{formatMoney(data.cards.revenue, data.currency)}</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-500"><Tx text={"Jami hisoblangan to‘lov"} /></span><strong>{formatMoney(data.cards.cumulativeExpected, data.currency)}</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-500"><Tx text={"Hozirgi jami qarzdorlik"} /></span><strong className="text-rose-600">{formatMoney(data.cards.outstanding, data.currency)}</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-500"><Tx text={"To‘lovlar soni"} /></span><strong>{formatCount(data.cards.paymentCount)}</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-500"><Tx text={"Narxi belgilanmagan yozuvlar"} /></span><strong>{formatCount(data.cards.unpricedEnrollments)}</strong></div>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2"><Activity className="h-4 w-4 text-blue-600" /><h3 className="text-sm font-bold text-slate-900"><Tx text={"Davomat xulosasi"} /></h3></div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {attendanceSlices.map((slice) => <div key={slice.label} className="rounded-xl bg-slate-50 p-3"><div className="text-[11px] text-slate-500">{slice.label}</div><div className="mt-1 text-lg font-bold text-slate-900">{formatCount(slice.value)}</div></div>)}
                </div>
                <div className="mt-3 text-xs text-slate-500"><Tx text={"Davomat ko‘rsatkichi:"} /> {' '}<strong className="text-slate-900">{data.attendance.rate}<Tx text={"%"} /></strong></div>
              </div>
            </section>
          )}

          <div className="hidden print:block pt-4 text-center text-[10px] text-slate-400"><Tx text={"EduFlow AI · Hisobot tizimi ·"} /> {' '}{new Date().toLocaleString(getActiveIntlLocale())}</div>
        </div>
      ) : null}

      {!loading && !error && data && data.cards.unpricedEnrollments > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {formatCount(data.cards.unpricedEnrollments)} <Tx text={"ta faol o‘quv yozuvida oylik to‘lov belgilanmagan. Ular qarzdorlik summasiga qo‘shilmagan."} /> {' '}</div>
      )}
      <div className="flex items-center gap-2 text-[10px] text-slate-400"><ArrowDownToLine className="h-3.5 w-3.5" /> <Tx text={"CSV fayl Excel’da ochiladi. PDF uchun “PDF / Chop etish” tugmasini bosib, brauzerda “Save as PDF”ni tanlang."} /></div>
    </div>
  );
};
