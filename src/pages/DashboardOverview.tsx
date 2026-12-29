import { Tx } from '../i18n';
import React, { useEffect, useState } from 'react';
import {
  Users,
  TrendingUp,
  Bot,
  Wallet,
  ArrowUpRight,
  ChevronRight,
  Sparkles,
  Megaphone,
} from 'lucide-react';
import { AppRoute, formatUzs, LeadItem, LeadStage } from '../data/mockData';
import { fetchAiAgentOverview, type AiAgentOverview } from '../services/ai-agent';

interface DashboardOverviewProps {
  leads: LeadItem[];
  onNavigate: (route: AppRoute) => void;
  onSelectLead: (lead: LeadItem) => void;
}

export const STAGE_BADGE_STYLES: Record<LeadStage, string> = {
  Yangi: 'bg-blue-50 text-blue-700 border-blue-200',
  Aloqa: 'bg-amber-50 text-amber-700 border-amber-200',
  'Bepul dars': 'bg-purple-50 text-[#7C3AED] border-purple-200',
  'To‘lov': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Guruh: 'bg-slate-900 text-white border-slate-900',
  'Yo‘qotilgan': 'bg-rose-50 text-rose-700 border-rose-200',
};

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  leads,
  onNavigate,
  onSelectLead,
}) => {
  const [aiOverview, setAiOverview] = useState<AiAgentOverview | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAiAgentOverview()
      .then((overview) => { if (!cancelled) setAiOverview(overview); })
      .catch(() => { if (!cancelled) setAiOverview(null); });
    return () => { cancelled = true; };
  }, []);

  const totalLeads = leads.length;
  const today = new Date().toDateString();
  const todayLeadCount = leads.filter((lead) => lead.createdAtIso && new Date(lead.createdAtIso).toDateString() === today).length;
  const paidLeadCount = leads.filter((lead) => lead.stage === 'To‘lov' || lead.stage === 'Guruh').length;
  const lostLeadCount = leads.filter((lead) => lead.stage === 'Yo‘qotilgan').length;
  const conversionRate = totalLeads ? (paidLeadCount / totalLeads) * 100 : 0;
  const closedPotential = leads
    .filter((lead) => lead.stage === 'To‘lov' || lead.stage === 'Guruh')
    .reduce((sum, lead) => sum + lead.valueUzs, 0);

  const funnelStages: {
    stage: LeadStage;
    count: number;
    percent: number;
    conversionNote: string;
    barColor: string;
  }[] = [
    { stage: 'Yangi', count: leads.filter((lead) => lead.stage === 'Yangi').length, percent: 0, conversionNote: '', barColor: 'bg-[#1E3A8A]' },
    { stage: 'Aloqa', count: leads.filter((lead) => lead.stage === 'Aloqa').length, percent: 0, conversionNote: '', barColor: 'bg-[#2C4EA8]' },
    { stage: 'Bepul dars', count: leads.filter((lead) => lead.stage === 'Bepul dars').length, percent: 0, conversionNote: '', barColor: 'bg-[#5B47CE]' },
    { stage: 'To‘lov', count: leads.filter((lead) => lead.stage === 'To‘lov').length, percent: 0, conversionNote: '', barColor: 'bg-[#7C3AED]' },
    { stage: 'Guruh', count: leads.filter((lead) => lead.stage === 'Guruh').length, percent: 0, conversionNote: '', barColor: 'bg-emerald-600' },
  ].map((item) => ({
    ...item,
    percent: totalLeads ? Number(((item.count / totalLeads) * 100).toFixed(1)) : 0,
    conversionNote: totalLeads ? `${item.count} ta lid ushbu bosqichda` : 'Hozircha ma’lumot yo‘q',
  }));

  return (
    <div className="space-y-6">
      {/* Top 4 Metric Cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Bugungi lidlar',
            value: `${todayLeadCount} ta`,
            delta: 'Bugun yaratilgan murojaatlar',
            sub: `Jami bazada: ${totalLeads} ta lid`,
            icon: Users,
            iconBg: 'bg-[#1E3A8A]/10 text-[#1E3A8A]',
          },
          {
            label: 'Konversiya (Lid → To‘lov)',
            value: `${conversionRate.toFixed(1)}%`,
            delta: `${paidLeadCount} ta lid To‘lov yoki Guruh bosqichida`,
            sub: totalLeads ? 'Tashkilotingizdagi joriy lidlar asosida' : 'Ma’lumot kiritilgach hisoblanadi',
            icon: TrendingUp,
            iconBg: 'bg-emerald-50 text-emerald-700',
          },
          {
            label: 'AI javoblar soni (bugun)',
            value: aiOverview ? `${aiOverview.stats.todayReplies} ta` : '—',
            delta: aiOverview?.telegramConnected ? 'Telegram bot ulangan' : 'Telegram bot ulanmagan',
            sub: aiOverview?.openAiConfigured ? 'Haqiqiy AI javoblari bugun' : 'Mahalliy javoblar ham hisobga olinadi',
            icon: Bot,
            iconBg: 'bg-[#7C3AED]/10 text-[#7C3AED]',
          },
          {
            label: 'Yopilgan lidlar potensiali',
            value: formatUzs(closedPotential),
            delta: `${paidLeadCount} ta lid To‘lov / Guruh bosqichida`,
            sub: 'Bu haqiqiy kassa tushumi emas, lid qiymatlari yig‘indisi',
            icon: Wallet,
            iconBg: 'bg-amber-50 text-amber-700',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-card flex flex-col justify-between"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-500">{card.label}</div>
                  <div className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-950 mt-1.5">
                    {card.value}
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <div className="text-xs font-semibold text-emerald-600">{card.delta}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{card.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle Row: Education Funnel Visualization + AI Agent Activity Summary */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Education Funnel Visualization */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                <Tx text={"Ta’lim voronkasi (joriy CRM ma’lumotlari)"} /> {' '}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                <Tx text={"Yangi → Aloqa → Bepul dars → To‘lov → Guruh konversiya oqimi"} /> {' '}</p>
            </div>
            <button
              onClick={() => onNavigate('funnel')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:text-[#7C3AED] cursor-pointer"
            >
              <Tx text={"CRM doskani ochish"} /> {' '}<ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            {funnelStages.map((item, idx) => (
              <div key={item.stage} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-[11px]">
                      {idx + 1}
                    </span>
                    <span className="font-bold text-slate-900">{item.stage}</span>
                    <span className="text-slate-400 hidden sm:inline"><Tx text={"·"} /> {' '}{item.conversionNote}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-900">{item.count} <Tx text={"ta"} /></span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 w-14 text-right">
                      {item.percent}<Tx text={"%"} /> {' '}</span>
                  </div>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${item.barColor} transition-all duration-500`}
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-3 gap-3 text-center">
            <div className="p-2.5 rounded-xl bg-slate-50">
              <div className="text-[11px] text-slate-500"><Tx text={"Jami lidlar"} /></div>
              <div className="text-sm font-bold text-slate-900 mt-0.5">{totalLeads} <Tx text={"ta"} /></div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50">
              <div className="text-[11px] text-slate-500"><Tx text={"Yopilgan lidlar"} /></div>
              <div className="text-sm font-bold text-slate-900 mt-0.5">{paidLeadCount} <Tx text={"ta"} /></div>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50/70">
              <div className="text-[11px] text-rose-700"><Tx text={"Yo‘qotilgan lidlar"} /></div>
              <div className="text-sm font-bold text-rose-800 mt-0.5">{lostLeadCount} <Tx text={"ta"} /></div>
            </div>
          </div>
        </div>

        {/* AI Agent Activity Summary */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900"><Tx text={"AI Agent faoliyati"} /></h2>
                  <p className="text-xs text-slate-500"><Tx text={"Telegram bot orqali avto-qabul"} /></p>
                </div>
              </div>
              <button
                onClick={() => onNavigate('ai-agent')}
                className="text-xs font-semibold text-[#7C3AED] hover:underline cursor-pointer"
              >
                <Tx text={"Sozlash"} /> {' '}</button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="p-3 rounded-xl bg-purple-50/60 border border-purple-100">
                <div className="text-[11px] text-slate-600"><Tx text={"Bugungi AI javoblari"} /></div>
                <div className="text-xl font-extrabold text-[#7C3AED] mt-0.5">{aiOverview ? aiOverview.stats.todayReplies : '—'}</div>
                <div className="text-[10px] text-slate-500"><Tx text={"Bugun yuborilgan AI Agent javoblari"} /></div>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100">
                <div className="text-[11px] text-slate-600"><Tx text={"Avtomatik saralangan lidlar"} /></div>
                <div className="text-xl font-extrabold text-[#1E3A8A] mt-0.5">{aiOverview ? aiOverview.stats.qualified : '—'}</div>
                <div className="text-[10px] text-slate-500"><Tx text={"Saralangan AI suhbatlari"} /></div>
              </div>
            </div>
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
              <Bot className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2 text-xs font-semibold text-slate-700">{aiOverview?.settings.isEnabled ? (aiOverview.telegramConnected ? 'AI Agent faol va Telegram ulangan' : 'AI Agent yoqilgan, Telegram ulanmagan') : 'AI Agent sozlamalarini tekshiring'}</p>
              <p className="mt-1 text-xs text-slate-500">{aiOverview ? `${aiOverview.stats.conversations} ta suhbat · ${aiOverview.stats.leads} ta AI lid` : 'AI Agent statistikasi yuklanmadi.'}</p>
            </div>
          </div>

          <button
            onClick={() => onNavigate('ai-agent')}
            className="mt-4 w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Tx text={"AI bilimlar bazasi va skriptni ko‘rish"} /> {' '}</button>
        </div>
      </div>

      {/* Bottom Row: Recent Leads Table + Top Performing Ads Widget */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Recent Leads Table */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900"><Tx text={"So‘nggi kelib tushgan lidlar"} /></h2>
              <p className="text-xs text-slate-500">
                <Tx text={"Batafsil tarixni ko‘rish uchun o‘quvchi ustiga bosing"} /> {' '}</p>
            </div>
            <button
              onClick={() => onNavigate('leads')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
            >
              <Tx text={"Barcha lidlar ("} />{leads.length}<Tx text={")"} /> {' '}<ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                  <th className="py-3 px-5"><Tx text={"O‘quvchi va kurs"} /></th>
                  <th className="py-3 px-4"><Tx text={"Reklama manbasi"} /></th>
                  <th className="py-3 px-4"><Tx text={"Holati"} /></th>
                  <th className="py-3 px-5 text-right"><Tx text={"Summa"} /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {leads.length === 0 && <tr><td colSpan={4} className="py-10 text-center text-xs text-slate-500"><Tx text={"Hozircha lidlar yo‘q. Birinchi lidni qo‘shganingizda shu yerda ko‘rinadi."} /></td></tr>}
                {leads.slice(0, 5).map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => onSelectLead(lead)}
                    className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-900">{lead.name}</div>
                      <div className="text-xs text-slate-500">{lead.course}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs font-semibold text-slate-800">{lead.source}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[160px]">
                        {lead.campaign}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STAGE_BADGE_STYLES[lead.stage]}`}
                      >
                        {lead.stage}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right text-xs font-bold text-slate-900">
                      {formatUzs(lead.valueUzs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Performing Ads / Campaigns Widget */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#1E3A8A]" />
              <h2 className="text-base font-bold text-slate-900"><Tx text={"Top reklama kampaniyalari"} /></h2>
            </div>
            <button
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
            >
              <Tx text={"To‘liq analitika"} /> {' '}</button>
          </div>

          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
            <Megaphone className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2 text-xs font-semibold text-slate-700"><Tx text={"Reklama hisoblari ulanmagan"} /></p>
            <p className="mt-1 text-xs text-slate-500"><Tx text={"Meta Ads va boshqa reklama manbalari ulangandan so‘ng xarajat, lid, sotuv va ROAS ko‘rsatkichlari shu yerda haqiqiy ma’lumotlar asosida hisoblanadi."} /></p>
          </div>
        </div>
      </div>
    </div>
  );
};
