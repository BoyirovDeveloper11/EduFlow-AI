import { Tx } from '../i18n';
import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Play,
  CheckCircle2,
  BarChart3,
  Bot,
  GitBranch,
  Send,
  Users,
  ShieldCheck,
  TrendingUp,
  MessageSquare,
  Zap,
  ChevronRight,
  X,
  Award,
  Clock,
  Layers,
  ArrowUpRight,
  Target,
  GraduationCap,
  Moon,
  Sun,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { AppRoute } from '../data/mockData';
import { calculatePlanPricing, formatUZS } from '../utils/pricing';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, darkMode, onToggleTheme }) => {
  const [annualBilling, setAnnualBilling] = useState(true);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [selectedDemoAd, setSelectedDemoAd] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    const root = document.querySelector('.marketing-site');
    if (!root) return;

    const targets = Array.from(root.querySelectorAll<HTMLElement>(
      'section:not(.marketing-hero) h2, section:not(.marketing-hero) h3, section:not(.marketing-hero) p, section:not(.marketing-hero) .grid > div, section:not(.marketing-hero) ul > li',
    ));
    targets.forEach((element, index) => {
      element.classList.add('marketing-reveal');
      element.style.setProperty('--reveal-delay', `${(index % 4) * 75}ms`);
    });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !('IntersectionObserver' in window)) {
      targets.forEach((element) => element.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const element = entry.target as HTMLElement;
          element.classList.add('is-revealed');
          observer.unobserve(element);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' });

    targets.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  // Public pricing mirrors backend/src/lib/subscription-pricing.ts and subscription-limits.ts.
  const plans = [
    {
      key: 'hobby', name: 'Hobby', monthly: 79_200,
      description: 'Kichik o‘quv markazlari va yangi boshlayotgan jamoalar uchun',
      limits: { branches: 1, students: null, staff: 2, courses: 5, groups: 10 },
      quotas: { students: 100, groups: 10 },
      features: ['Asosiy CRM va o‘quvchilar bazasi', 'Davomat va guruhlar boshqaruvi', 'Asosiy moliyaviy hisob va hisobotlar', 'AI Enrollment Agent kiritilmagan'],
    },
    {
      key: 'starter', name: 'Starter', monthly: 239_200,
      description: 'Bitta filialli o‘sayotgan ta’lim markazlari uchun',
      limits: { branches: 1, students: null, staff: 5, courses: 20, groups: 50 },
      quotas: { students: 500, groups: 50 },
      features: ['Hobby imkoniyatlari', 'Lidlar va o‘quvchilar CRM’i', 'Davomat, to‘lovlar va xarajatlar', 'Asosiy hisobotlar'],
    },
    {
      key: 'professional', name: 'Professional', monthly: 399_200,
      description: 'Bir nechta filial va faol jamoaga ega markazlar uchun',
      limits: { branches: 5, students: null, staff: 20, courses: 100, groups: 250 },
      quotas: { students: 2_000, groups: 250 },
      features: ['Starter imkoniyatlari', 'AI Enrollment Agent — Telegram', 'Kengaytirilgan analitika', 'Jamoa rollari va filiallar boshqaruvi'],
    },
    {
      key: 'business', name: 'Business', monthly: 1_192_000,
      description: 'Yirik maktablar va ko‘p filialli ta’lim tarmoqlari uchun',
      limits: { branches: 50, students: null, staff: 500, courses: 2_000, groups: 10_000 },
      quotas: { students: 50_000, groups: 10_000 },
      features: ['Professional imkoniyatlari', 'Katta filial tarmoqlari uchun boshqaruv', 'Filiallar bo‘yicha daromad va sof foyda', 'Kengaytirilgan limitlar va AI Agent'],
    },
  ] as const;

  const demoAds = [
    {
      creative: 'IELTS_7.5_Teacher_Hook.mp4',
      channel: 'Meta Ads · Instagram Reels',
      spend: '6.4 mln so‘m',
      leads: '184 ta lid',
      trials: '96 ta sinov darsi',
      paid: '41 ta to‘lov',
      revenue: '59.4 mln so‘m',
      roas: '9.3x ROAS',
    },
    {
      creative: 'IT_Bootcamp_Karyera_Post',
      channel: 'Telegram Ads · Maxsus kanallar',
      spend: '4.8 mln so‘m',
      leads: '112 ta lid',
      trials: '54 ta sinov darsi',
      paid: '22 ta to‘lov',
      revenue: '48.4 mln so‘m',
      roas: '10.1x ROAS',
    },
    {
      creative: 'SAT_1520_Natija_Intervyu',
      channel: 'Meta Ads · Feed & Stories',
      spend: '3.9 mln so‘m',
      leads: '93 ta lid',
      trials: '51 ta sinov darsi',
      paid: '19 ta to‘lov',
      revenue: '36.1 mln so‘m',
      roas: '9.2x ROAS',
    },
  ];

  const activeAd = demoAds[selectedDemoAd];

  return (
    <div className="marketing-site min-h-screen bg-[#FAFBFC] text-slate-900 selection:bg-[#1E3A8A] selection:text-white" data-theme={darkMode ? 'dark' : 'light'}>
      {/* Top Announcement Bar */}
      <div className="bg-[#0F172A] text-slate-200 text-xs py-2.5 px-4 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#7C3AED]/25 text-purple-200 border border-[#7C3AED]/40">
              <Tx text={"YANGI 2.4"} /> {' '}</span>
            <span>
              <Tx text={"Telegram AI Enrollment Agent orqali yangi murojaatlarni avtomatik qabul qiling."} /> {' '}</span>
          </div>
          <button
            onClick={() => onNavigate('dashboard')}
            className="inline-flex items-center gap-1 font-medium text-white hover:text-purple-300 transition-colors cursor-pointer"
          >
            <Tx text={"Jonli CRM demoni ko‘rish"} /> {' '}<ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-10">
            <BrandLogo onClick={() => onNavigate('landing')} />
            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
              <a href="#imkoniyatlar" className="hover:text-[#1E3A8A] transition-colors">
                <Tx text={"Imkoniyatlar"} /> {' '}</a>
              <a href="#qanday-ishlaydi" className="hover:text-[#1E3A8A] transition-colors">
                <Tx text={"Qanday ishlaydi"} /> {' '}</a>
              <a href="#mijozlar" className="hover:text-[#1E3A8A] transition-colors">
                <Tx text={"Mijozlar fikri"} /> {' '}</a>
              <a href="#narxlar" className="hover:text-[#1E3A8A] transition-colors">
                <Tx text={"Tariflar"} /> {' '}</a>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={darkMode ? 'Yorug‘ rejimga o‘tish' : 'Tungi rejimga o‘tish'}
              title={darkMode ? 'Yorug‘ rejim' : 'Tungi rejim'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/80 text-slate-700 hover:border-purple-300 hover:text-purple-600 transition-all cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => onNavigate('staff-login')}
              className="px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Tx text={"Xodimlar"} /> {' '}</button>
            <button
              onClick={() => onNavigate('owner-login')}
              className="px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-[#1E3A8A] hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <Tx text={"Rahbarlar kirishi"} /> {' '}</button>
            <button
              onClick={() => onNavigate('owner-register')}
              className="px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172E6E] shadow-sm transition-all cursor-pointer"
            >
              <Tx text={"Markaz yaratish"} /> {' '}</button>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="marketing-hero relative overflow-hidden pt-12 pb-20 lg:pt-18 lg:pb-28 bg-grid-subtle">
        <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[880px] h-[420px] bg-gradient-to-tr from-[#1E3A8A]/10 via-[#7C3AED]/10 to-transparent blur-3xl rounded-full" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Column */}
            <div className="lg:col-span-6 space-y-7">
              {/* Small Trust Badge */}
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 shadow-xs">
                <div className="flex -space-x-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#1E3A8A] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                    <Tx text={"R"} /> {' '}</span>
                  <span className="w-5 h-5 rounded-full bg-[#7C3AED] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                    <Tx text={"I"} /> {' '}</span>
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                    <Tx text={"N"} /> {' '}</span>
                </div>
                <span className="text-xs font-semibold text-slate-700">
                  <Tx text={"O‘quv markazlari uchun CRM + AI"} /> {' '}</span>
                <span className="w-1 h-1 rounded-full bg-slate-300" />
                <span className="text-xs font-medium text-[#7C3AED]">
                  <Tx text={"Bitta boshqaruv platformasi"} /> {' '}</span>
              </div>

              {/* Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-slate-950 leading-[1.09]">
                <Tx text={"Mijoz keldi. Zo‘r."} />{' '}
                <span className="bg-gradient-to-r from-[#6D28D9] via-[#8B5CF6] to-[#D6A84F] bg-clip-text text-transparent">
                  <Tx text={"Lekin qaysi reklamadan?"} /> {' '}</span>{' '}
                <Tx text={"Aniqlaymiz."} /> {' '}</h1>

              {/* Subheadline */}
              <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
                O‘quv markazlari, til maktablari va IT akademiyalar uchun maxsus AI-CRM.
                Reklama manbasi, lidlar, sinov darslari va to‘lovlar haqidagi ma’lumotlarni bir joyda kuzating. AI yordamchisi qabul jarayonidagi takroriy ishlarni avtomatlashtirish uchun mo‘ljallangan.
              </p>

              {/* Two Clear CTAs */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                <button
                  onClick={() => onNavigate('owner-register')}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl text-base font-semibold text-white bg-[#1E3A8A] hover:bg-[#172E6E] shadow-lg shadow-[#1E3A8A]/20 transition-all cursor-pointer"
                >
                  <Tx text={"Bepul sinab ko‘rish"} /> {' '}<ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setVideoModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl text-base font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 shadow-xs transition-all cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-full bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center">
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </span>
                  <Tx text={"Videoda ko‘rish (2 daqiqa)"} /> {' '}</button>
              </div>

              {/* Micro Guarantees */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80 max-w-lg">
                <div>
                  <div className="text-xl font-bold text-slate-900"><Tx text={"CRM"} /></div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    <Tx text={"Lid va o‘quvchilar bazasi"} /> {' '}</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-slate-900"><Tx text={"AI Agent"} /></div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    <Tx text={"Murojaatlarni saralash"} /> {' '}</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-slate-900"><Tx text={"Analytics"} /></div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    <Tx text={"Manba va natija tahlili"} /> {' '}</div>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Dashboard Mockup */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl bg-white border border-slate-200/90 shadow-premium overflow-hidden">
                {/* Browser Top Chrome */}
                <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    <span className="ml-2 text-[11px] font-medium text-slate-500 bg-white px-2.5 py-0.5 rounded-md border border-slate-200">
                      <Tx text={"app.eduflow.uz/attribution"} /> {' '}</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <Tx text={"Namuna ma’lumotlar"} /> {' '}</span>
                </div>

                {/* Mockup Body */}
                <div className="p-5 space-y-4">
                  {/* Top Summary Strip */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/70">
                      <div className="text-[11px] font-medium text-slate-500">
                        <Tx text={"Shu oy lidlar"} /> {' '}</div>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-lg font-bold text-slate-900"><Tx text={"623 ta"} /></span>
                        <span className="text-[11px] font-semibold text-emerald-600"><Tx text={"+24%"} /></span>
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/70">
                      <div className="text-[11px] font-medium text-slate-500">
                        <Tx text={"To‘lov konversiyasi"} /> {' '}</div>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-lg font-bold text-[#1E3A8A]"><Tx text={"19.4%"} /></span>
                        <span className="text-[11px] font-semibold text-emerald-600"><Tx text={"+6.1%"} /></span>
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#1E3A8A] text-white">
                      <div className="text-[11px] font-medium text-blue-200">
                        <Tx text={"Aniqlangan tushum"} /> {' '}</div>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-lg font-bold"><Tx text={"183.6 mln"} /></span>
                        <span className="text-[10px] font-semibold bg-white/15 px-1.5 py-0.5 rounded">
                          <Tx text={"9.4x"} /> {' '}</span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Creative Attribution Selector */}
                  <div className="rounded-xl border border-slate-200 p-4 bg-white">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          <Tx text={"Reklama kreativlari bo‘yicha tushum (demo)"} /> {' '}</div>
                        <div className="text-[11px] text-slate-500">
                          <Tx text={"Tekshirish uchun kreativ ustiga bosing"} /> {' '}</div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#7C3AED] bg-[#7C3AED]/10 px-2.5 py-1 rounded-lg">
                        {activeAd.roas}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-3.5">
                      {demoAds.map((ad, idx) => (
                        <button
                          key={ad.creative}
                          type="button"
                          onClick={() => setSelectedDemoAd(idx as 0 | 1 | 2)}
                          className={`text-left px-2.5 py-2 rounded-lg border text-[11px] transition-all cursor-pointer ${
                            selectedDemoAd === idx
                              ? 'border-[#1E3A8A] bg-[#1E3A8A]/5 text-[#1E3A8A] font-semibold'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <div className="truncate">{ad.creative}</div>
                        </button>
                      ))}
                    </div>

                    {/* Funnel Progression inside Mockup */}
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-600">{activeAd.channel}</span>
                        <span className="font-semibold text-slate-900">
                          <Tx text={"Xarajat:"} /> {' '}{activeAd.spend}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 text-center">
                        <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                          <div className="text-[10px] text-slate-500"><Tx text={"Lidlar"} /></div>
                          <div className="text-xs font-bold text-slate-900 mt-0.5">
                            {activeAd.leads}
                          </div>
                        </div>
                        <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                          <div className="text-[10px] text-slate-500"><Tx text={"Bepul dars"} /></div>
                          <div className="text-xs font-bold text-slate-900 mt-0.5">
                            {activeAd.trials}
                          </div>
                        </div>
                        <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                          <div className="text-[10px] text-slate-500"><Tx text={"To‘lov"} /></div>
                          <div className="text-xs font-bold text-emerald-700 mt-0.5">
                            {activeAd.paid}
                          </div>
                        </div>
                        <div className="bg-emerald-50/90 p-2 rounded-lg border border-emerald-200">
                          <div className="text-[10px] text-emerald-700"><Tx text={"Tushum"} /></div>
                          <div className="text-xs font-bold text-emerald-800 mt-0.5">
                            {activeAd.revenue}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Live AI Agent Enrollment Toast */}
                  <div className="rounded-xl bg-gradient-to-r from-[#1E3A8A]/[0.04] via-[#7C3AED]/[0.06] to-transparent border border-[#7C3AED]/20 p-3.5 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#7C3AED] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          <Tx text={"AI Enrollment Agent · Telegram Bot"} /> {' '}</span>
                        <span className="text-[10px] font-medium text-[#7C3AED]">
                          <Tx text={"Hozirgina · 7 soniya"} /> {' '}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        <strong className="text-slate-800"><Tx text={"Maftuna A."} /></strong> <Tx text={"(\"PLUS\" izohi) — darajasi aniqlandi va ertaga 11:00 dagi IELTS sinov darsiga avtomatik yozildi."} /> {' '}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SOCIAL PROOF LOGOS */}
      <section className="py-12 bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-slate-400 mb-7">
            <Tx text={"O‘zbekistonning yetakchi o‘quv markazlari va IT akademiyalari tanlovi"} /> {' '}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6 items-center">
            {[
              { name: 'REGISTON EDU', sub: '24 ta filial' },
              { name: 'IELTS ZONE UZ', sub: 'Til akademiyasi' },
              { name: 'NAJOT CODING', sub: 'IT Bootcamp' },
              { name: 'THOMPSON SCHOOL', sub: 'Xalqaro maktab' },
              { name: 'CAMBRIDGE PLUS', sub: 'O‘quv markazi' },
              { name: 'PROWEB LAB', sub: 'Zamonaviy kasblar' },
            ].map((logo) => (
              <div
                key={logo.name}
                className="px-4 py-3 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 text-center transition-colors"
              >
                <div className="text-sm font-extrabold tracking-tight text-slate-700">
                  {logo.name}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{logo.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* KEY FEATURES SECTION (5 CARDS) */}
      <section id="imkoniyatlar" className="py-22 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#1E3A8A]/8 text-[#1E3A8A] mb-3">
              <Layers className="w-3.5 h-3.5" />
              <Tx text={"Asosiy imkoniyatlar"} /> {' '}</span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
              <Tx text={"Oddiy CRM emas — o‘quv markazingiz tushumini o‘stiruvchi AI ekotizim"} /> {' '}</h2>
            <p className="mt-4 text-base sm:text-lg text-slate-600">
              <Tx text={"Targetolog «lid tushyapti» deydi, sotuv bo‘limi esa «lidlar sifatsiz» deydi. EduFlow AI bu bahslarga raqamlar bilan nuqta qo‘yadi."} /> {' '}</p>
          </div>

          <div className="grid md:grid-cols-6 gap-6">
            {/* Card 1: Lidlar analizi (spans 3 cols) */}
            <div className="md:col-span-3 bg-white rounded-2xl p-7 border border-slate-200/90 shadow-card hover:border-[#1E3A8A]/30 transition-all flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center mb-5">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">
                  <Tx text={"1. Lidlar analizi va aniq ROAS atributsiya"} /> {' '}</h3>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                  <Tx text={"Har bir kelgan o‘quvchi qaysi reklama kampaniyasi, qaysi Reels video va hatto qaysi kalit so‘zdan kelganini so‘mgacha ko‘rsatadi. Zararga ishlayotgan reklamalarni bir kunda o‘chirasiz."} /> {' '}</p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-xs bg-emerald-50/70 border border-emerald-200/70 px-3 py-2 rounded-xl">
                  <span className="font-medium text-slate-800">
                    <Tx text={"Reels #04: \"IELTS 7.5 sirlari\""} /> {' '}</span>
                  <span className="font-bold text-emerald-700"><Tx text={"41 to‘lov · 59.4 mln so‘m"} /></span>
                </div>
                <div className="flex items-center justify-between text-xs bg-rose-50/60 border border-rose-200/60 px-3 py-2 rounded-xl">
                  <span className="font-medium text-slate-700">
                    <Tx text={"Banner #09: \"Chegirma 20%\""} /> {' '}</span>
                  <span className="font-semibold text-rose-600"><Tx text={"62 lid · 0 ta to‘lov (To‘xtatildi)"} /></span>
                </div>
              </div>
            </div>

            {/* Card 2: AI Enrollment Agent (spans 3 cols) */}
            <div className="md:col-span-3 bg-white rounded-2xl p-7 border border-slate-200/90 shadow-card hover:border-[#7C3AED]/40 transition-all flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center mb-5">
                  <Bot className="w-5 h-5" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">
                  <Tx text={"2. AI Enrollment Agent (Telegram Bot)"} /> {' '}</h3>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                  <Tx text={"Kechasi soat 23:30 da yozilgan «Narxi qancha?» xabariga 8 soniyada tabiiy o‘zbek tilida javob beradi, o‘quvchi darajasini so‘raydi, telefon raqamini oladi va bepul sinov darsiga yozib qo‘yadi."} /> {' '}</p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 space-y-2 text-xs">
                <div className="bg-slate-100 text-slate-700 px-3 py-2 rounded-xl rounded-bl-xs max-w-[82%]">
                  <Tx text={"Assalomu alaykum, IELTS kurslari narxi qancha va soat nechida?"} /> {' '}</div>
                <div className="bg-[#1E3A8A] text-white px-3 py-2 rounded-xl rounded-br-xs ml-auto max-w-[88%]">
                  <Tx text={"Xush kelibsiz! Kursimiz oyiga 1 450 000 so‘m. Payshanba 18:30 dagi bepul sinov darsiga joy band qilaymi? Raqamingizni qoldiring."} /> {' '}</div>
              </div>
            </div>

            {/* Card 3: Ta'limga maxsus voronka (spans 2 cols) */}
            <div className="md:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-card hover:border-[#1E3A8A]/30 transition-all">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center mb-4">
                <GitBranch className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                <Tx text={"3. Ta’limga mos tayyor voronka"} /> {' '}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                <Tx text={"Hech qanday murakkab sozlashlarsiz o‘quv markazlariga tayyor bosqichlar:"} /> {' '}</p>
              <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                {['Yangi lid', 'Bepul dars', 'To‘lov', 'Guruh'].map((step, idx) => (
                  <React.Fragment key={step}>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800">
                      {step}
                    </span>
                    {idx < 3 && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Card 4: Conversion API + Telegram hisobotlar (spans 2 cols) */}
            <div className="md:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-card hover:border-[#7C3AED]/30 transition-all">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center mb-4">
                <Send className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                <Tx text={"4. Meta CAPI + Telegram hisobot"} /> {' '}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                <Tx text={"O‘quvchi to‘lov qilganda Facebook algoritmiga signal qaytaradi — natijada Meta sizga yanada to‘lovga tayyor auditoriyani topib beradi. Har kuni 21:00 da esa rahbar Telegramiga kunlik tushum hisoboti boradi."} /> {' '}</p>
            </div>

            {/* Card 5: Menejerlar bo'yicha aniq natija (spans 2 cols) */}
            <div className="md:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-card hover:border-[#1E3A8A]/30 transition-all">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                <Tx text={"5. Menejerlar KPI va intizomi"} /> {' '}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                <Tx text={"Qaysi sotuv menejeri necha daqiqada javob beryapti, kim 58% konversiya qilyapti va kim tayyor lidlarni unutib qoldiryapti — barchasi shaffof reytingda."} /> {' '}</p>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS (3 STEPS) */}
      <section id="qanday-ishlaydi" className="py-20 bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-14">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#7C3AED]">
              <Tx text={"Boshlash uchun 3 qadam"} /> {' '}</span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
              <Tx text={"Qanday ishlaydi? 3 oddiy qadam"} /> {' '}</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                num: '01',
                title: 'Kerakli kanallarni tayyorlang',
                desc: 'Telegram bot va boshqa mavjud integratsiyalarni sozlang. Har bir ulanish alohida tekshiriladi.',
                visualTitle: 'Ulangan kanallar',
                pills: ['Telegram Bot', 'AI CRM', 'CRM Analytics', 'Google Calendar'],
              },
              {
                num: '02',
                title: 'AI Agent qabul jarayonini yengillashtiradi',
                desc: 'Kurslar, narxlar, filiallar va jadval haqidagi tasdiqlangan ma’lumotlarni kiriting. AI shu bilimlar asosida murojaatlarni saralashga yordam beradi.',
                visualTitle: 'Avtomatik malakalash',
                pills: ['Darajani aniqlash', 'Filial tanlash', 'Telefon olish', 'SMS eslatma'],
              },
              {
                num: '03',
                title: 'Qaysi reklama pul keltirganini ko‘rib o‘sing',
                desc: 'Murojaat manbasi, sinov darsi va to‘lov natijalarini bog‘lab, reklama byudjeti bo‘yicha asosli qaror qabul qiling.',
                visualTitle: 'Sof foyda o‘sishi',
                pills: ['ROAS tahlili', 'CAPI integratsiyasi', 'Davriy hisobot'],
              },
            ].map((step) => (
              <div
                key={step.num}
                className="relative rounded-2xl bg-[#FAFBFC] border border-slate-200/90 p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-xs font-bold tracking-wider uppercase px-3 py-1 rounded-lg bg-[#1E3A8A] text-white">
                      <Tx text={"Qadam"} /> {' '}{step.num}
                    </span>
                    <Zap className="w-4 h-4 text-[#7C3AED]" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900">{step.title}</h3>
                  <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>

                <div className="mt-6 p-4 rounded-xl bg-white border border-slate-200/80">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                    {step.visualTitle}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {step.pills.map((pill) => (
                      <span
                        key={pill}
                        className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-50 text-slate-700 border border-slate-200/80"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        {pill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRODUCT VALUE SECTION — no fabricated testimonials or customer claims */}
      <section id="mijozlar" className="py-22">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-14">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#1E3A8A]">
              <Tx text={"Bitta tizimda"} /> {' '}</span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
              <Tx text={"O‘quv markazidagi jarayonlar bir-biri bilan bog‘langan bo‘lsin"} /> {' '}</h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              <Tx text={"EduFlow AI reklama murojaatidan boshlab o‘quvchi, guruh va to‘lovlargacha bo‘lgan jarayonni yagona ish oqimiga birlashtirish uchun yaratilmoqda."} /> {' '}</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                title: 'Murojaat manbasi aniq bo‘lsin',
                text: 'Lid qaysi reklama, kampaniya yoki kanaldan kelganini saqlang. Keyin sinov darsi va to‘lov natijalarini shu manba bilan taqqoslang.',
                icon: 'target',
              },
              {
                title: 'Qabul jarayoni nazoratda bo‘lsin',
                text: 'Menejerlar, vazifalar, sinov darslari va voronka bosqichlarini bir joyda boshqaring. Javobsiz qolgan murojaatlarni kuzating.',
                icon: 'users',
              },
              {
                title: 'O‘quvchi bilan ish davom etsin',
                text: 'Kurs, guruh, davomat, to‘lov va qarzdorlik tarixini bitta o‘quvchi kartasida saqlang.',
                icon: 'graduation-cap',
              },
            ].map((item) => (
              <div key={item.title} className="bg-white rounded-2xl p-7 border border-slate-200/90 shadow-card">
                <div className="w-11 h-11 rounded-xl bg-[#1E3A8A]/8 text-[#1E3A8A] flex items-center justify-center mb-5">
                  {item.icon === 'target' ? <Target className="w-5 h-5" /> : item.icon === 'users' ? <Users className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
                </div>
                <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING SECTION */}
      <section id="narxlar" className="marketing-pricing py-22 bg-white border-t border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-10">
            <span className="inline-flex px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold mb-3"><Tx text={"Shaffof va qulay tariflar"} /></span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
              <Tx text={"Markazingiz ehtiyojiga mos tarifni tanlang"} /> {' '}</h2>
            <p className="mt-3 text-base text-slate-600">
              <Tx text={"10% chegirma faqat birinchi oylik xaridga qo‘llanadi. Yillik obuna 20% chegirma bilan hisoblanadi. Oylik kvotalar yillik tarifda ham har oy teng beriladi va foydalanilmagan qismi yig‘iladi."} /> {' '}</p>

            {/* Billing Toggle */}
            <div className="mt-6 inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setAnnualBilling(false)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  !annualBilling ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Tx text={"Oylik to‘lov"} /> {' '}</button>
              <button
                type="button"
                onClick={() => setAnnualBilling(true)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  annualBilling ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Tx text={"Yillik to‘lov · 20% chegirma"} /> {' '}</button>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4 items-stretch">
            {plans.map((plan) => {
              const monthlyPrice = calculatePlanPricing(plan.monthly, 'monthly');
              const firstMonthlyPrice = calculatePlanPricing(plan.monthly, 'monthly', true);
              const yearlyPrice = calculatePlanPricing(plan.monthly, 'yearly');
              const activeLimitRows = [
                { label: 'Filial', value: plan.limits.branches, unit: 'ta' },
                { label: 'Xodim', value: plan.limits.staff, unit: 'nafar' },
                { label: 'Kurs', value: plan.limits.courses, unit: 'ta' },
                { label: 'Faol guruh', value: plan.limits.groups, unit: 'ta' },
              ];
              const highlighted = plan.key === 'professional';
              return (
                <article key={plan.key} className={`relative flex flex-col rounded-2xl p-5 sm:p-6 ${highlighted ? 'border-2 border-[#1E3A8A] bg-white shadow-premium' : 'border border-slate-200 bg-[#FAFBFC]'}`}>
                  {highlighted && <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#1E3A8A] to-[#7C3AED] px-3 py-1 text-[10px] font-bold text-white">Tavsiya etiladi</span>}
                  <div>
                    <div className="text-sm font-extrabold text-slate-950">{plan.name}</div>
                    <p className="mt-1 min-h-10 text-[11px] leading-relaxed text-slate-500"><Tx text={plan.description} /></p>
                    <div className="mt-4 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                      <span className="text-3xl font-black tracking-tight text-slate-950">{formatUZS(Math.round(annualBilling ? yearlyPrice.monthlyEquivalent : monthlyPrice.monthlyEquivalent))}</span>
                      <span className="text-[11px] font-medium text-slate-500">so‘m / oy{annualBilling ? ' ekvivalent' : ''}</span>
                    </div>
                    {annualBilling ? (
                      <div className="mt-2 space-y-1">
                        <p className="text-xs font-bold text-emerald-700">Yiliga jami {formatUZS(yearlyPrice.payableAmount)} so‘m · −20%</p>
                        <p className="text-[10px] text-slate-500">Tejaladi: {formatUZS(yearlyPrice.discountAmount)} so‘m</p>
                        <p className="text-[10px] text-slate-400 line-through">Oddiy narx: {formatUZS(plan.monthly * 12)} so‘m / yil</p>
                      </div>
                    ) : (
                      <div className="mt-2 space-y-1">
                        <p className="text-[10px] font-semibold text-emerald-700">Birinchi oylik xarid: {formatUZS(firstMonthlyPrice.payableAmount)} so‘m · −10%</p>
                        <p className="text-[10px] text-slate-500">Keyingi oylar: {formatUZS(plan.monthly)} so‘m / oy</p>
                      </div>
                    )}
                    <ul className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-[11px] leading-relaxed text-slate-700">
                      {plan.features.map((feature) => <li key={feature} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E3A8A]" /><span><Tx text={feature} /></span></li>)}
                    </ul>
                    <div className="mt-4 rounded-xl border border-slate-200 bg-white/85 p-3">
                      <div className="mb-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-700"><Tx text={"Faol resurs limitlari"} /></div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                        {activeLimitRows.map((row) => <div key={row.label} className="flex items-center justify-between gap-1 text-[9px]"><span className="text-slate-500"><Tx text={row.label} /></span><strong className="whitespace-nowrap text-slate-800">{row.value.toLocaleString('uz-UZ')} {row.unit}</strong></div>)}
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                        <div><div className="text-[9px] text-slate-500"><Tx text={"Yangi o‘quvchi / oy"} /></div><div className="text-sm font-black text-violet-700">{plan.quotas.students.toLocaleString('uz-UZ')} ta</div></div>
                        <div><div className="text-[9px] text-slate-500"><Tx text={"Yangi guruh / oy"} /></div><div className="text-sm font-black text-violet-700">{plan.quotas.groups.toLocaleString('uz-UZ')} ta</div></div>
                      </div>
                    </div>
                  </div>
                  <button onClick={() => onNavigate('owner-register')} className={`mt-5 w-full rounded-xl px-4 py-3 text-xs font-bold transition-colors ${highlighted ? 'bg-[#1E3A8A] text-white hover:bg-[#172E6E]' : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'}`}>
                    <Tx text={`${plan.name} bilan boshlash`} />
                  </button>
                </article>
              );
            })}
          </div>
          <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-500"><Tx text={"Obunasiz foydalanish Free limitlari bilan boshlanadi: 1 filial, 50 faol o‘quvchi, 2 xodim, 5 kurs va 5 guruh. Yangi o‘quvchi va guruh kvotalari obuna boshlangan sana-vaqtning har oylik yubileyida qo‘shiladi. Ishlatilmagan kvota keyingi oylarga yig‘iladi. Yillik obunada ham har oy oylik tarif bilan teng kvota beriladi. Filial, xodim, kurs va faol resurs limitlari bir vaqtdagi sig‘imni bildiradi."} /></p>
        </div>
      </section>

      {/* FINAL STRONG CTA SECTION */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto rounded-3xl bg-gradient-to-br from-[#1E3A8A] via-[#192F73] to-[#3B1D8F] p-10 sm:p-16 text-white relative overflow-hidden shadow-premium">
          <div className="pointer-events-none absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-[#7C3AED]/35 blur-3xl" />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-purple-200 mb-5">
              <ShieldCheck className="w-4 h-4" />
              <Tx text={"Demo versiya · Funksiyalar bosqichma-bosqich ishga tushadi"} /> {' '}</span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              <Tx text={"Keyingi reklama byudjetingizni yoqishdan oldin EduFlow AI ni o‘rnating."} /> {' '}</h2>
            <p className="mt-4 text-base text-blue-100/90 leading-relaxed">
              <Tx text={"Qaysi reklama sizga real to‘lovchi o‘quvchi olib kelayotganini bugunoq ko‘ring va har bir yangi murojaatni sinov darsiga aylantiring."} /> {' '}</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={() => onNavigate('owner-register')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white text-[#1E3A8A] font-bold text-sm hover:bg-blue-50 transition-colors cursor-pointer"
              >
                <Tx text={"Bepul sinab ko‘rish"} /> {' '}<ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <Tx text={"Tayyor Dashboardni ko‘rish"} /> {' '}<ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200/90 pt-14 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8 pb-12 border-b border-slate-200/70">
            <div className="col-span-2 space-y-4 pr-6">
              <BrandLogo onClick={() => onNavigate('landing')} />
              <p className="text-sm text-slate-500 max-w-sm leading-relaxed">
                <Tx text={"O‘zbekistondagi o‘quv markazlari, til maktablari va IT akademiyalari uchun sun’iy intellektga asoslangan sotuv va reklama analitikasi platformasi."} /> {' '}</p>
              <div className="text-xs text-slate-400">
                <Tx text={"Toshkent sh., Mirzo Ulug‘bek tumani, IT Park rezidenti"} /> {' '}</div>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3.5">
                <Tx text={"Platforma"} /> {' '}</div>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li>
                  <button onClick={() => onNavigate('dashboard')} className="hover:text-[#1E3A8A] cursor-pointer">
                    <Tx text={"Jonli Dashboard"} /> {' '}</button>
                </li>
                <li>
                  <button onClick={() => onNavigate('leads')} className="hover:text-[#1E3A8A] cursor-pointer">
                    <Tx text={"Lidlar bazasi"} /> {' '}</button>
                </li>
                <li>
                  <button onClick={() => onNavigate('ai-agent')} className="hover:text-[#1E3A8A] cursor-pointer">
                    <Tx text={"AI Enrollment Agent"} /> {' '}</button>
                </li>
                <li>
                  <button onClick={() => onNavigate('analytics')} className="hover:text-[#1E3A8A] cursor-pointer">
                    <Tx text={"Reklama Analitikasi"} /> {' '}</button>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3.5">
                <Tx text={"Yo‘nalishlar"} /> {' '}</div>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li><Tx text={"IELTS va til markazlari"} /></li>
                <li><Tx text={"IT akademiya va Bootcamp"} /></li>
                <li><Tx text={"Xususiy maktablar"} /></li>
                <li><Tx text={"Onlayn infobiznes va kurslar"} /></li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3.5">
                <Tx text={"Bog‘lanish"} /> {' '}</div>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li><Tx text={"+998 78 113 84 90"} /></li>
                <li><Tx text={"@eduflow_uz (Telegram)"} /></li>
                <li><Tx text={"info@eduflow.uz"} /></li>
                <li><Tx text={"Maxfiylik siyosati"} /></li>
              </ul>
            </div>
          </div>

          <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div><Tx text={"© 2025 EduFlow AI MChJ. Barcha huquqlar himoyalangan."} /></div>
            <div className="flex items-center gap-5">
              <button onClick={() => onNavigate('staff-login')} className="hover:text-slate-900 cursor-pointer">
                <Tx text={"Xodimlar kirishi"} /> {' '}</button>
              <button onClick={() => onNavigate('owner-login')} className="hover:text-slate-900 cursor-pointer">
                <Tx text={"Rahbarlar kirishi"} /> {' '}</button>
              <button onClick={() => onNavigate('owner-register')} className="hover:text-slate-900 cursor-pointer">
                <Tx text={"Markaz yaratish"} /> {' '}</button>
            </div>
          </div>
        </div>
      </footer>

      {/* Video Tour Modal */}
      {videoModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center">
                  <Play className="w-3.5 h-3.5 fill-current" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    <Tx text={"EduFlow AI — 2 daqiqalik mahsulot sharhi"} /> {' '}</h3>
                  <p className="text-xs text-slate-500">
                    <Tx text={"Reklamadan to guruh to‘lovigacha bo‘lgan to‘liq zanjir"} /> {' '}</p>
                </div>
              </div>
              <button
                onClick={() => setVideoModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 bg-slate-950 text-white space-y-5">
              <div className="rounded-xl border border-white/10 bg-gradient-to-br from-[#1E3A8A]/60 to-[#7C3AED]/40 p-6 space-y-4">
                <div className="flex items-center justify-between text-xs text-blue-200">
                  <span><Tx text={"00:42 / 02:15 · Jonli ko‘rsatuv"} /></span>
                  <span className="px-2 py-0.5 rounded bg-white/15 text-white font-semibold">
                    <Tx text={"HD 1080p"} /> {' '}</span>
                </div>
                <h4 className="text-xl font-bold">
                  <Tx text={"Qanday qilib IELTS Zone reklama byudjetini oshirmasdan +41 ta yangi o‘quvchi qo‘shdi?"} /> {' '}</h4>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-white/10 border border-white/10">
                    <Clock className="w-4 h-4 text-purple-300 mb-1.5" />
                    <div className="font-semibold"><Tx text={"1. UTM + Meta CAPI"} /></div>
                    <div className="text-blue-100/80 mt-0.5"><Tx text={"Har bir kreativ aniq kuzatiladi"} /></div>
                  </div>
                  <div className="p-3 rounded-lg bg-white/10 border border-white/10">
                    <MessageSquare className="w-4 h-4 text-purple-300 mb-1.5" />
                    <div className="font-semibold"><Tx text={"2. AI Telegram Bot"} /></div>
                    <div className="text-blue-100/80 mt-0.5"><Tx text={"Murojaatni saralash va yo‘naltirish"} /></div>
                  </div>
                  <div className="p-3 rounded-lg bg-white/10 border border-white/10">
                    <Award className="w-4 h-4 text-purple-300 mb-1.5" />
                    <div className="font-semibold"><Tx text={"3. Aniq ROAS hisobot"} /></div>
                    <div className="text-blue-100/80 mt-0.5"><Tx text={"Qaysi reklama foyda keltirdi?"} /></div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  <Tx text={"Video o‘rniga tizimni o‘z qo‘lingiz bilan ichkaridan ko‘rishni xohlaysizmi?"} /> {' '}</span>
                <button
                  onClick={() => {
                    setVideoModalOpen(false);
                    onNavigate('dashboard');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
                >
                  <Tx text={"Interaktiv Dashboardga kirish"} /> {' '}<ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
