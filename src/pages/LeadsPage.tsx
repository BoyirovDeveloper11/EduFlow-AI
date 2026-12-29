import { Tx, translateStaticText } from '../i18n';
import React, { useEffect, useState } from 'react';
import {
  Search,
  Filter,
  Sparkles,
  Phone,
  Calendar,
  Tag,
  X,
  CheckCircle2,
  Send,
  UserCheck,
  Trash2,
  LoaderCircle,
  AlertCircle,
  Pencil,
  Save,
  GraduationCap,
} from 'lucide-react';
import { formatUzs, LeadItem, LeadStage } from '../data/mockData';
import { STAGE_BADGE_STYLES } from './DashboardOverview';
import type { TeamMember } from '../services/leads';
import { AppSelect } from '../components/AppSelect';

interface LeadsPageProps {
  leads: LeadItem[];
  selectedLead: LeadItem | null;
  onSelectLead: (lead: LeadItem | null) => void;
  onUpdateStage: (leadId: string, newStage: LeadStage) => void;
  onAddNote: (leadId: string, note: string) => void | Promise<void>;
  onDeleteLead: (leadId: string) => void;
  onUpdateLead: (leadId: string, input: { name: string; phone: string; courseName: string }) => Promise<void>;
  onAssignLead: (leadId: string, assignedToId: string | null) => Promise<void>;
  onConvertLead: (leadId: string) => Promise<void>;
  convertedLeadIds: string[];
  convertingLeadId: string | null;
  canConvertLeads: boolean;
  teamMembers: TeamMember[];
  teamLoading: boolean;
  canAssignLeads: boolean;
  isLoading: boolean;
  error: string | null;
  onClearError: () => void;
}

const STAGES: ('Barchasi' | LeadStage)[] = [
  'Barchasi',
  'Yangi',
  'Aloqa',
  'Bepul dars',
  'To‘lov',
  'Guruh',
  'Yo‘qotilgan',
];

const SOURCES = [
  'Barcha manbalar',
  'Meta Ads',
  'Telegram Ads',
  'Google Search',
  'Organik DM',
  'Website',
  'Tavsiya',
  'Ofisga tashrif',
  'Qo‘lda kiritildi',
  'Boshqa',
];

export const LeadsPage: React.FC<LeadsPageProps> = ({
  leads,
  selectedLead,
  onSelectLead,
  onUpdateStage,
  onAddNote,
  onDeleteLead,
  onUpdateLead,
  onAssignLead,
  onConvertLead,
  convertedLeadIds,
  convertingLeadId,
  canConvertLeads,
  teamMembers,
  teamLoading,
  canAssignLeads,
  isLoading,
  error,
  onClearError,
}) => {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'Barchasi' | LeadStage>('Barchasi');
  const [sourceFilter, setSourceFilter] = useState('Barcha manbalar');
  const [noteInput, setNoteInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCourse, setEditCourse] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isAssigningLead, setIsAssigningLead] = useState(false);

  useEffect(() => {
    setIsEditing(false);
    setEditName(selectedLead?.name ?? '');
    setEditPhone(selectedLead?.phone ?? '');
    setEditCourse(selectedLead?.course ?? '');
  }, [selectedLead?.id, selectedLead?.name, selectedLead?.phone, selectedLead?.course]);

  const filteredLeads = leads.filter((lead) => {
    const matchesQuery =
      lead.name.toLowerCase().includes(query.toLowerCase()) ||
      lead.phone.toLowerCase().includes(query.toLowerCase()) ||
      lead.campaign.toLowerCase().includes(query.toLowerCase()) ||
      lead.course.toLowerCase().includes(query.toLowerCase());

    const matchesStage = stageFilter === 'Barchasi' || lead.stage === stageFilter;
    const matchesSource =
      sourceFilter === 'Barcha manbalar' || lead.source === sourceFilter;

    return matchesQuery && matchesStage && matchesSource;
  });

  const handleSendNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !noteInput.trim()) return;
    onAddNote(selectedLead.id, noteInput.trim());
    setNoteInput('');
  };

  const handleSaveLead = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedLead || !editName.trim() || editPhone.trim().length < 7 || !editCourse.trim()) return;
    setIsSavingEdit(true);
    try {
      await onUpdateLead(selectedLead.id, {
        name: editName.trim(),
        phone: editPhone.trim(),
        courseName: editCourse.trim(),
      });
      setIsEditing(false);
    } catch {
      // The parent displays the API error; keep the edit form open for correction.
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <span className="inline-flex items-start gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{translateStaticText(error)}</span>
          <button type="button" onClick={onClearError} className="font-semibold underline"><Tx text={"Yopish"} /></button>
        </div>
      )}
      {/* Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-card space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={translateStaticText("Ism, telefon raqam, kurs yoki UTM kreativ bo‘yicha qidirish...")}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-[#1E3A8A] focus:outline-none text-xs text-slate-900"
            />
          </div>

          {/* Source Dropdown */}
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <AppSelect
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="pl-8 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#1E3A8A] cursor-pointer"
              >
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </AppSelect>
            </div>
            <div className="text-xs font-semibold text-slate-500 px-2">
              <Tx text={"Topildi:"} /> {' '}<strong className="text-slate-900">{filteredLeads.length} <Tx text={"ta"} /></strong>
            </div>
          </div>
        </div>

        {/* Stage Pill Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {STAGES.map((st) => {
            const count =
              st === 'Barchasi'
                ? leads.length
                : leads.filter((l) => l.stage === st).length;
            const active = stageFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <span>{st}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Leads Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3.5 px-5"><Tx text={"O‘quvchi"} /></th>
                <th className="py-3.5 px-4"><Tx text={"Yo‘nalish / Kurs"} /></th>
                <th className="py-3.5 px-4"><Tx text={"Reklama manbasi & Kreativ"} /></th>
                <th className="py-3.5 px-4"><Tx text={"Bosqich"} /></th>
                <th className="py-3.5 px-4"><Tx text={"Mas’ul menejer"} /></th>
                <th className="py-3.5 px-5 text-right"><Tx text={"Shartnoma qiymati"} /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading && (
                <tr><td colSpan={6} className="py-12 text-center text-sm text-slate-500"><span className="inline-flex items-center gap-2"><LoaderCircle className="w-4 h-4 animate-spin" /><Tx text={"Lidlar yuklanmoqda..."} /></span></td></tr>
              )}
              {!isLoading && filteredLeads.length === 0 && (
                <tr><td colSpan={6} className="py-12 text-center"><div className="text-sm font-semibold text-slate-700">{leads.length === 0 ? 'Hozircha lidlar mavjud emas' : 'Qidiruv bo‘yicha natija topilmadi'}</div><p className="mt-1 text-xs text-slate-500">{leads.length === 0 ? 'Birinchi lidni qo‘shing. U tashkilotingiz PostgreSQL bazasida saqlanadi.' : 'Qidiruv yoki filtrlarni o‘zgartirib ko‘ring.'}</p></td></tr>
              )}
              {!isLoading && filteredLeads.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={() => onSelectLead(lead)}
                  className={`hover:bg-blue-50/40 transition-colors cursor-pointer ${
                    selectedLead?.id === lead.id ? 'bg-blue-50/60' : ''
                  }`}
                >
                  <td className="py-4 px-5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#1E3A8A]/10 text-[#1E3A8A] text-xs font-bold flex items-center justify-center shrink-0">
                        {lead.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          {lead.name}
                          {lead.aiQualified && (
                            <span
                              title={translateStaticText("AI Agent tomonidan saralangan")}
                              className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#7C3AED]/10 text-[#7C3AED]"
                            >
                              <Sparkles className="w-2.5 h-2.5" /> <Tx text={"AI"} /> {' '}</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{lead.phone}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div className="text-xs font-semibold text-slate-800">{lead.course}</div>
                    <div className="text-[11px] text-slate-400">{lead.createdAt}</div>
                  </td>
                  <td className="py-4 px-4">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800">
                      <Tag className="w-3 h-3 text-[#1E3A8A]" />
                      {lead.source}
                    </span>
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                      {lead.campaign}
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${STAGE_BADGE_STYLES[lead.stage]}`}
                    >
                      {lead.stage}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-xs font-medium text-slate-700">
                    {lead.manager}
                  </td>
                  <td className="py-4 px-5 text-right font-bold text-xs text-slate-900">
                    {formatUzs(lead.valueUzs)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-Over Detail Drawer */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => onSelectLead(null)}
          />
          <div className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col justify-between overflow-y-auto">
            <div>
              {/* Drawer Header */}
              <div className="sticky top-0 bg-white/95 backdrop-blur-md px-6 py-4 border-b border-slate-200 flex items-center justify-between z-10">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-semibold text-slate-400">
                      {selectedLead.id}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${STAGE_BADGE_STYLES[selectedLead.stage]}`}
                    >
                      {selectedLead.stage}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-950 mt-0.5">
                    {selectedLead.name}
                  </h3>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIsEditing((current) => !current)}
                    title={translateStaticText("Lid ma’lumotlarini tahrirlash")}
                    className="p-2 rounded-xl text-slate-400 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLead(selectedLead.id)}
                    title={translateStaticText("Lidni o‘chirish")}
                    className="p-2 rounded-xl text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectLead(null)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                    aria-label={translateStaticText("Yopish")}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {isEditing && (
                  <form onSubmit={handleSaveLead} className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                    <h4 className="text-xs font-bold text-slate-800"><Tx text={"Lid ma’lumotlarini tahrirlash"} /></h4>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600"><Tx text={"Ism-sharifi"} /></label>
                      <input value={editName} onChange={(event) => setEditName(event.target.value)} minLength={2} maxLength={120} required className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500" />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600"><Tx text={"Telefon"} /></label>
                      <input value={editPhone} onChange={(event) => setEditPhone(event.target.value)} minLength={7} maxLength={30} required className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500" />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600"><Tx text={"Kurs"} /></label>
                      <input value={editCourse} onChange={(event) => setEditCourse(event.target.value)} minLength={2} maxLength={120} required className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500" />
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setIsEditing(false)} className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600"><Tx text={"Bekor qilish"} /></button>
                      <button type="submit" disabled={isSavingEdit} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">
                        <Save className="h-3.5 w-3.5" />{isSavingEdit ? 'Saqlanmoqda...' : 'Saqlash'}
                      </button>
                    </div>
                  </form>
                )}
                {/* Lead owner / manager assignment */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="lead-assignee" className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                      <UserCheck className="h-4 w-4 text-[#1E3A8A]" /> <Tx text={"Mas’ul menejer"} /> {' '}</label>
                    {isAssigningLead && <span className="text-[10px] text-slate-400"><Tx text={"Saqlanmoqda..."} /></span>}
                  </div>
                  {canAssignLeads ? (
                    <AppSelect
                      id="lead-assignee"
                      value={selectedLead.assigneeId ?? ''}
                      disabled={teamLoading || isAssigningLead}
                      onChange={async (event) => {
                        setIsAssigningLead(true);
                        try {
                          await onAssignLead(selectedLead.id, event.target.value || null);
                        } catch {
                          // The parent displays the API error.
                        } finally {
                          setIsAssigningLead(false);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#1E3A8A] disabled:opacity-60"
                    >
                      <option value="">Tayinlanmagan</option>
                      {selectedLead.assigneeId && !teamMembers.some((member) => member.id === selectedLead.assigneeId) && (
                        <option value={selectedLead.assigneeId}>{selectedLead.manager} (faol ro‘yxatda yo‘q)</option>
                      )}
                      {teamMembers.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.fullName}{member.role === 'OWNER' ? ' · Egasi' : member.role === 'ADMIN' ? ' · Admin' : ' · Menejer'}
                        </option>
                      ))}
                    </AppSelect>
                  ) : (
                    <div className="text-xs font-semibold text-slate-700">{selectedLead.manager}</div>
                  )}
                  <p className="text-[10px] leading-relaxed text-slate-500">
                    {teamLoading ? 'Tashkilot a’zolari yuklanmoqda...' : 'Biriktirish faqat shu tashkilotdagi faol egasi, admini yoki menejeriga mumkin.'}
                  </p>
                </div>

                {/* Quick Contact & Course Info */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Phone className="w-3 h-3" /> <Tx text={"Telefon raqam"} /> {' '}</div>
                    <div className="text-xs font-bold text-slate-900 mt-1">
                      {selectedLead.phone}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> <Tx text={"Sinov darsi vaqti"} /> {' '}</div>
                    <div className="text-xs font-bold text-slate-900 mt-1">
                      {selectedLead.trialDate || 'Belgilanmagan'}
                    </div>
                  </div>
                </div>

                {/* Stage Switcher */}
                <div>
                  <div className="text-xs font-bold text-slate-700 mb-2">
                    <Tx text={"Voronka bosqichini o‘zgartirish"} /> {' '}</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Yangi', 'Aloqa', 'Bepul dars', 'To‘lov', 'Guruh', 'Yo‘qotilgan'] as LeadStage[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onUpdateStage(selectedLead.id, st)}
                          className={`py-2 px-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                            selectedLead.stage === st
                              ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {canConvertLeads && (['To‘lov', 'Guruh'] as LeadStage[]).includes(selectedLead.stage) && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <div className="flex items-start gap-2">
                      <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-emerald-900"><Tx text={"O‘quvchilar bazasiga o‘tkazish"} /></div>
                        <p className="mt-1 text-[11px] leading-relaxed text-emerald-800"><Tx text={"Lid ma’lumotlari o‘quvchi profiliga ko‘chiriladi. Kursi mavjud bo‘lsa, faol yozilish ham yaratiladi."} /></p>
                      </div>
                    </div>
                    {convertedLeadIds.includes(selectedLead.id) ? (
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> <Tx text={"O‘quvchiga aylantirilgan"} /></div>
                    ) : (
                      <button
                        type="button"
                        disabled={convertingLeadId === selectedLead.id}
                        onClick={() => onConvertLead(selectedLead.id)}
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {convertingLeadId === selectedLead.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <GraduationCap className="h-4 w-4" />}
                        {convertingLeadId === selectedLead.id ? 'O‘tkazilmoqda...' : 'O‘quvchiga aylantirish'}
                      </button>
                    )}
                  </div>
                )}

                {/* Attribution Card */}
                <div className="rounded-xl bg-[#1E3A8A]/[0.04] border border-[#1E3A8A]/20 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1E3A8A]">
                      <Tx text={"Aniq reklama atributsiyasi"} /> {' '}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200">
                      {selectedLead.source}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700">
                    <span className="text-slate-500"><Tx text={"Kampaniya:"} /></span>{' '}
                    <strong className="font-mono">{selectedLead.campaign}</strong>
                  </div>
                  <div className="text-xs text-slate-700">
                    <span className="text-slate-500"><Tx text={"UTM Creative:"} /></span>{' '}
                    <span className="font-mono text-[#7C3AED]">{selectedLead.utmContent}</span>
                  </div>
                </div>

                {/* AI Enrollment Summary */}
                <div className="rounded-xl bg-purple-50/60 border border-purple-200/80 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#7C3AED] mb-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <Tx text={"AI Enrollment Agent xulosasi"} /> {' '}</div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {selectedLead.aiSummary}
                  </p>
                </div>

                {/* Activity Timeline */}
                <div>
                  <div className="text-xs font-bold text-slate-900 mb-3">
                    <Tx text={"Muloqot va harakatlar tarixi"} /> {' '}</div>
                  <div className="space-y-3">
                    {selectedLead.timeline.map((ev, index) => (
                      <div
                        key={index}
                        className="relative pl-5 border-l-2 border-slate-200 pb-2"
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-[#1E3A8A] absolute -left-[6px] top-1" />
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="font-semibold text-slate-600">{ev.actor}</span>
                          <span>{ev.time}</span>
                        </div>
                        <div className="text-xs font-bold text-slate-900 mt-0.5">{ev.title}</div>
                        <p className="text-xs text-slate-600 mt-0.5">{ev.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Add Manager Note Form */}
            <form
              onSubmit={handleSendNote}
              className="sticky bottom-0 bg-white border-t border-slate-200 p-4 flex items-center gap-2"
            >
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder={translateStaticText("Menejer izohi yoki eslatma yozing...")}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#1E3A8A]"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <Tx text={"Saqlash"} /> {' '}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
