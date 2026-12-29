import { Tx, translateStaticText } from '../i18n';
import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  GripVertical,
  LoaderCircle,
  Phone,
  Users,
  CircleDollarSign,
  AlertCircle,
  X,
} from 'lucide-react';
import { formatUzs, LeadItem, LeadStage } from '../data/mockData';
import { AppSelect } from '../components/AppSelect';

interface FunnelBoardProps {
  leads: LeadItem[];
  onSelectLead: (lead: LeadItem) => void;
  onUpdateStage: (leadId: string, nextStage: LeadStage) => void | Promise<void>;
  isLoading?: boolean;
  error?: string | null;
  onClearError?: () => void;
}

const ORDERED_STAGES: LeadStage[] = [
  'Yangi',
  'Aloqa',
  'Bepul dars',
  'To‘lov',
  'Guruh',
  'Yo‘qotilgan',
];

const STAGE_STYLES: Record<LeadStage, { dot: string; heading: string; drop: string }> = {
  Yangi: {
    dot: 'bg-slate-500',
    heading: 'border-t-slate-400',
    drop: 'border-slate-400 bg-slate-100',
  },
  Aloqa: {
    dot: 'bg-blue-600',
    heading: 'border-t-blue-500',
    drop: 'border-blue-400 bg-blue-50',
  },
  'Bepul dars': {
    dot: 'bg-violet-600',
    heading: 'border-t-violet-500',
    drop: 'border-violet-400 bg-violet-50',
  },
  'To‘lov': {
    dot: 'bg-emerald-600',
    heading: 'border-t-emerald-500',
    drop: 'border-emerald-400 bg-emerald-50',
  },
  Guruh: {
    dot: 'bg-teal-600',
    heading: 'border-t-teal-500',
    drop: 'border-teal-400 bg-teal-50',
  },
  'Yo‘qotilgan': {
    dot: 'bg-rose-600',
    heading: 'border-t-rose-500',
    drop: 'border-rose-400 bg-rose-50',
  },
};

export const FunnelBoardPage: React.FC<FunnelBoardProps> = ({
  leads,
  onSelectLead,
  onUpdateStage,
  isLoading = false,
  error,
  onClearError,
}) => {
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadStage | null>(null);
  const [movingLeadIds, setMovingLeadIds] = useState<string[]>([]);
  const [moveError, setMoveError] = useState<string | null>(null);

  const totalValue = leads.reduce((sum, lead) => sum + lead.valueUzs, 0);
  const activeLeads = leads.filter((lead) => lead.stage !== 'Yo‘qotilgan').length;
  const unassignedLeads = leads.filter((lead) => !lead.assigneeId).length;

  const moveLead = async (leadId: string, nextStage: LeadStage) => {
    const lead = leads.find((item) => item.id === leadId);
    if (!lead || lead.stage === nextStage || movingLeadIds.includes(leadId)) return;

    setMoveError(null);
    setMovingLeadIds((current) => [...current, leadId]);
    try {
      await onUpdateStage(leadId, nextStage);
    } catch (moveFailure) {
      setMoveError(moveFailure instanceof Error ? moveFailure.message : 'Lid bosqichini o‘zgartirib bo‘lmadi.');
    } finally {
      setMovingLeadIds((current) => current.filter((id) => id !== leadId));
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>, stage: LeadStage) => {
    event.preventDefault();
    const leadId = event.dataTransfer.getData('text/plain') || draggedLeadId;
    setDragOverStage(null);
    setDraggedLeadId(null);
    if (leadId) void moveLead(leadId, stage);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span><Tx text={"Faol lidlar"} /></span>
            <Users className="w-4 h-4 text-blue-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{activeLeads}</div>
          <div className="mt-1 text-[11px] text-slate-400"><Tx text={"Yo‘qotilganlardan tashqari"} /></div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span><Tx text={"Umumiy potensial"} /></span>
            <CircleDollarSign className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{formatUzs(totalValue)}</div>
          <div className="mt-1 text-[11px] text-slate-400"><Tx text={"Barcha bosqichlar bo‘yicha"} /></div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span><Tx text={"Menejer biriktirilmagan"} /></span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{unassignedLeads}</div>
          <div className="mt-1 text-[11px] text-slate-400"><Tx text={"Mas’ul xodim tayinlanishi kerak"} /></div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-slate-900"><Tx text={"Sotuv voronkasi"} /></h2>
          <p className="text-xs text-slate-500 mt-1"><Tx text={"Lid kartasini kerakli ustunga sudrang yoki kartadagi ro‘yxatdan bosqich tanlang."} /></p>
        </div>
        <div className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-500 bg-slate-100 rounded-lg px-3 py-2 w-fit">
          <GripVertical className="w-3.5 h-3.5" /> <Tx text={"Sudrab ko‘chirish yoqilgan"} /> {' '}</div>
      </div>

      {(error || moveError) && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{moveError || error}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setMoveError(null);
              onClearError?.();
            }}
            className="rounded-md p-1 hover:bg-rose-100"
            aria-label={translateStaticText("Xatolikni yopish")}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isLoading && (
        <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-blue-800">
          <LoaderCircle className="w-4 h-4 animate-spin" /> <Tx text={"Lidlar yuklanmoqda..."} /> {' '}</div>
      )}

      <div className="overflow-x-auto pb-3">
        <div className="grid grid-flow-col auto-cols-[minmax(265px,1fr)] gap-3 min-w-max xl:min-w-full">
          {ORDERED_STAGES.map((stage) => {
            const stageLeads = leads.filter((lead) => lead.stage === stage);
            const stageValue = stageLeads.reduce((sum, lead) => sum + lead.valueUzs, 0);
            const stageStyle = STAGE_STYLES[stage];
            const isDropTarget = dragOverStage === stage;

            return (
              <section
                key={stage}
                aria-label={`${stage} bosqichi`}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  setDragOverStage(stage);
                }}
                onDragLeave={(event) => {
                  const nextTarget = event.relatedTarget;
                  if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
                    setDragOverStage((current) => current === stage ? null : current);
                  }
                }}
                onDrop={(event) => handleDrop(event, stage)}
                className={`min-h-[360px] rounded-2xl border border-slate-200 bg-slate-50/90 border-t-4 ${stageStyle.heading} p-3 flex flex-col transition-colors ${isDropTarget ? `${stageStyle.drop} border-dashed` : ''}`}
              >
                <div className="flex items-start justify-between gap-2 px-1 pb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${stageStyle.dot}`} />
                      <h3 className="text-xs font-extrabold text-slate-900 truncate">{stage}</h3>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                        {stageLeads.length}
                      </span>
                    </div>
                    <p className="mt-1 ml-4 text-[10px] font-semibold text-slate-500">{formatUzs(stageValue)}</p>
                  </div>
                  {isDropTarget && <span className="text-[10px] font-bold text-blue-700"><Tx text={"Shu yerga tashlang"} /></span>}
                </div>

                <div className="space-y-2.5 flex-1">
                  {stageLeads.map((lead) => {
                    const isMoving = movingLeadIds.includes(lead.id);
                    const isDragging = draggedLeadId === lead.id;
                    return (
                      <article
                        key={lead.id}
                        draggable={!isMoving}
                        onDragStart={(event) => {
                          event.dataTransfer.setData('text/plain', lead.id);
                          event.dataTransfer.effectAllowed = 'move';
                          setDraggedLeadId(lead.id);
                        }}
                        onDragEnd={() => {
                          setDraggedLeadId(null);
                          setDragOverStage(null);
                        }}
                        onClick={() => onSelectLead(lead)}
                        className={`group bg-white rounded-xl border border-slate-200 p-3 shadow-card space-y-2.5 cursor-pointer transition-all hover:border-blue-300 hover:shadow-premium ${isDragging ? 'opacity-40 scale-[0.98]' : ''} ${isMoving ? 'opacity-70' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">{lead.name}</div>
                            <div className="text-[10px] font-mono text-slate-400 mt-0.5">{lead.id.slice(0, 10)}</div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {lead.aiQualified && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded">
                                <Sparkles className="w-2.5 h-2.5" /> <Tx text={"AI"} /> {' '}</span>
                            )}
                            {isMoving ? <LoaderCircle className="w-3.5 h-3.5 text-blue-700 animate-spin" /> : <GripVertical className="w-4 h-4 text-slate-300 group-hover:text-slate-500" />}
                          </div>
                        </div>

                        <div className="text-[11px] font-semibold text-slate-700 truncate">{lead.course}</div>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                          <Phone className="w-3 h-3 shrink-0" />
                          <span className="truncate">{lead.phone}</span>
                        </div>
                        <div className="rounded-lg bg-slate-50 px-2 py-1.5 text-[10px] text-slate-500 truncate">
                          {lead.source} <Tx text={"·"} /> {' '}{lead.campaign}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                          <div className="min-w-0">
                            <div className="text-[9px] text-slate-400"><Tx text={"Mas’ul menejer"} /></div>
                            <div className="text-[10px] font-semibold text-slate-700 truncate">{lead.manager}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[9px] text-slate-400"><Tx text={"Potensial"} /></div>
                            <div className="text-[11px] font-extrabold text-slate-900">{formatUzs(lead.valueUzs)}</div>
                          </div>
                        </div>

                        <div onClick={(event) => event.stopPropagation()}>
                          <label className="sr-only" htmlFor={`stage-${lead.id}`}><Tx text={"Lid bosqichini tanlang"} /></label>
                          <AppSelect
                            id={`stage-${lead.id}`}
                            value={lead.stage}
                            disabled={isMoving}
                            onChange={(event) => void moveLead(lead.id, event.target.value as LeadStage)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] font-semibold text-slate-700 outline-none focus:border-blue-400 disabled:opacity-50"
                          >
                            {ORDERED_STAGES.map((option) => <option key={option} value={option}>{option}</option>)}
                          </AppSelect>
                        </div>
                      </article>
                    );
                  })}

                  {stageLeads.length === 0 && (
                    <div className={`min-h-24 rounded-xl border border-dashed ${isDropTarget ? stageStyle.drop : 'border-slate-200 bg-white/60'} flex items-center justify-center px-4 text-center text-[10px] text-slate-400`}>
                      {isDropTarget ? 'Lidni shu yerga tashlang' : 'Bu bosqichda lid yo‘q'}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <div className="flex items-start gap-2 text-[11px] text-slate-500">
        <ArrowRight className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-700" />
        <p><Tx text={"Bosqich o‘zgarganda ma’lumot serverga yuboriladi va PostgreSQL bazasida saqlanadi. Kartani bosish orqali lid tafsilotlari va faoliyat tarixini ochishingiz mumkin."} /></p>
      </div>
    </div>
  );
};

