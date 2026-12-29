import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  Wallet,
  HandCoins,
  CreditCard,
  CalendarDays,
  Bot,
  BarChart3,
  Kanban,
  FileSpreadsheet,
  Settings,
  Search,
  Bell,
  Plus,
  Building2,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Sparkles,
  Moon,
  Sun,
  Workflow,
  ChevronDown,
  ChevronRight,
  BriefcaseBusiness,
  School,
  ChartNoAxesCombined,
  SlidersHorizontal,
  BookText,
  ShieldCheck,
  History,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { AppRoute } from '../data/mockData';
import type { OrganizationRole } from '../services/api';
import { AppSelect } from './AppSelect';
import { useLocale, Tx, translateStaticText } from '../i18n';

interface DashboardLayoutProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenNewLeadModal?: () => void;
  onLogout: () => void | Promise<void>;
  currentUser?: { fullName: string; email: string };
  organizationName?: string;
  currentRole: OrganizationRole;
  isPlatformAdmin?: boolean;
  branches?: Array<{ id: string; name: string }>;
  selectedBranchId?: string;
  onSelectedBranchChange?: (branchId: string) => void;
  canCreateLead?: boolean;
  darkMode: boolean;
  onToggleTheme: () => void;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  activeRoute,
  onNavigate,
  onOpenNewLeadModal,
  onLogout,
  currentUser,
  organizationName,
  currentRole,
  isPlatformAdmin = false,
  branches = [],
  selectedBranchId = '',
  onSelectedBranchChange,
  canCreateLead = false,
  darkMode,
  onToggleTheme,
  children,
}) => {
  const { t, locale } = useLocale();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedMenuGroup, setExpandedMenuGroup] = useState<string | null>(null);

  const navItems: {
    id: AppRoute;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: string;
  }[] = [
    { id: 'dashboard', label: t('Dashboard'), icon: LayoutDashboard },
    { id: 'leads', label: t('Lidlar'), icon: Users },
    { id: 'students', label: t('O‘quvchilar'), icon: GraduationCap },
    { id: 'catalog', label: t('Kurslar va fanlar'), icon: BookText },
    { id: 'groups', label: t('Guruhlar va jadval'), icon: BookOpen },
    { id: 'calendar', label: t('Kalendar'), icon: CalendarDays },
    { id: 'attendance', label: t('Davomat'), icon: ClipboardCheck },
    { id: 'payments', label: t('To‘lovlar va moliya'), icon: Wallet },
    { id: 'expenses', label: t('Xarajatlar va foyda'), icon: Wallet },
    { id: 'payroll', label: t('O‘qituvchilar maoshi'), icon: HandCoins },
    { id: 'ai-agent', label: t('AI Agent'), icon: Bot },
    { id: 'automations', label: t('Avtomatlashtirish'), icon: Workflow },
    { id: 'analytics', label: t('Analitika'), icon: BarChart3 },
    { id: 'funnel', label: t('CRM / Voronka'), icon: Kanban },
    { id: 'reports', label: t('Hisobotlar'), icon: FileSpreadsheet },
    { id: 'settings', label: t('Sozlamalar'), icon: Settings },
    { id: 'branches', label: t('Filiallar'), icon: Building2 },
    { id: 'subscription', label: t('Obuna va tariflar'), icon: CreditCard },
    { id: 'platform-admin', label: t('SaaS boshqaruvi'), icon: ShieldCheck },
    { id: 'audit-logs', label: t('Faoliyat tarixi'), icon: History },
  ];

  const pageTitles: Record<string, { title: string; subtitle: string }> = {
    attendance: {
      title: 'Davomat',
      subtitle: 'Guruhlar bo‘yicha davomatni belgilash, saqlash va natijalarni ko‘rish',
    },
    payments: {
      title: 'To‘lovlar va moliya',
      subtitle: 'O‘quvchilar to‘lovlari, kunlik tushum va oylik qarzdorlik',
    },
    expenses: {
      title: 'Xarajatlar va sof foyda',
      subtitle: 'Markaz xarajatlari, haqiqiy tushum va moliyaviy natija',
    },
    payroll: {
      title: 'O‘qituvchilar maoshi',
      subtitle: 'Maosh shartlari, hisob-kitoblar, tasdiqlash va to‘lovlar tarixi',
    },
    dashboard: {
      title: 'Boshqaruv paneli',
      subtitle: 'Bugungi lidlar oqimi, ta’lim voronkasi va reklama ROAS ko‘rsatkichlari',
    },
    leads: {
      title: 'Lidlar bazasi',
      subtitle: 'Barcha kanallardan kelgan o‘quvchilar va ularning reklama manbalari',
    },
    students: {
      title: 'O‘quvchilar bazasi',
      subtitle: 'Lidlar bazasidan o‘quvchiga aylantirish, o‘quvchi ma’lumotlari va ta’lim holatini boshqarish',
    },
    catalog: { title: 'Kurslar va fanlar', subtitle: 'Markaz kurslari, narxlari va kurs tarkibidagi fanlarni boshqarish' },
    groups: {
      title: 'Guruhlar va dars jadvali',
      subtitle: 'Kurslar, o‘qituvchilar, haftalik mashg‘ulotlar va guruhlarga o‘quvchilarni biriktirish',
    },
    'ai-agent': {
      title: 'AI Enrollment Agent sozlamalari',
      subtitle: 'Telegram murojaatlarini saralash va yangi lidlarni CRM’ga qabul qilish yordamchisi',
    },
    automations: {
      title: 'Avtomatlashtirish markazi',
      subtitle: 'CRM, to‘lov va davomat bo‘yicha takrorlanuvchi vazifalarni avtomatik boshqarish',
    },
    analytics: {
      title: 'Markaz analitikasi',
      subtitle: 'O‘quvchilar, guruhlar, moliya va davomat ko‘rsatkichlarini tahlil qilish',
    },
    funnel: {
      title: 'Ta’lim CRM / Voronka',
      subtitle: 'Yangi liddan to to‘lov qilgan guruh o‘quvchisigacha bosqichma-bosqich harakat',
    },
    reports: {
      title: 'Hisobotlar markazi',
      subtitle: 'Tanlangan davr bo‘yicha moliya, davomat va guruhlar hisobotlari',
    },
    settings: {
      title: 'Markaz sozlamalari',
      subtitle: 'Profil, sotuv jamoasi va tashqi integratsiyalarni boshqarish',
    },
    subscription: {
      title: 'Obuna va tariflar',
      subtitle: 'EduFlow AI tariflari, chegirmalar, obuna muddati va to‘lovlar tarixi',
    },
    'platform-admin': {
      title: 'SaaS boshqaruvi',
      subtitle: 'Barcha mijoz tashkilotlar, obunalar va EduFlow AI tushumlari',
    },
    'audit-logs': {
      title: 'Faoliyat tarixi',
      subtitle: 'Markazdagi muhim amallar, o‘zgarishlar va xavfsizlik hodisalari',
    },
    branches: {
      title: 'Filiallar boshqaruvi',
      subtitle: 'Markaz filiallari, manzillar, xodimlar va filial faoliyatini boshqarish',
    },
    calendar: {
      title: 'Kalendar',
      subtitle: 'Uchrashuvlar, sinov darslari va markaz tadbirlarini rejalashtirish',
    },
  };

  const currentHeader = pageTitles[activeRoute] || pageTitles.dashboard;
  const localizedHeader = { title: t(currentHeader.title), subtitle: t(currentHeader.subtitle) };
  const roleNav: Record<OrganizationRole, AppRoute[]> = {
    OWNER: ['dashboard', 'leads', 'students', 'catalog', 'groups', 'attendance', 'payments', 'expenses', 'payroll', 'ai-agent', 'analytics', 'funnel', 'reports', 'settings', 'subscription', 'audit-logs', 'branches', 'calendar', 'automations'],
    ADMIN: ['dashboard', 'leads', 'students', 'catalog', 'groups', 'attendance', 'payments', 'expenses', 'payroll', 'ai-agent', 'analytics', 'funnel', 'reports', 'settings', 'calendar', 'automations'],
    MANAGER: ['dashboard', 'leads', 'students', 'catalog', 'groups', 'attendance', 'payments', 'expenses', 'ai-agent', 'analytics', 'funnel', 'reports', 'calendar'],
    TEACHER: ['groups', 'attendance', 'calendar'],
    ACCOUNTANT: ['payments', 'expenses', 'payroll', 'reports'],
    BILLING_MANAGER: ['subscription'],
  };
  const allowedRoutes = isPlatformAdmin ? [...roleNav[currentRole], 'platform-admin' as AppRoute] : roleNav[currentRole];
  const menuGroups = [
    { id: 'overview', label: t('Umumiy'), icon: LayoutDashboard, routes: ['dashboard'] as AppRoute[] },
    { id: 'crm', label: t('CRM va qabul'), icon: BriefcaseBusiness, routes: ['leads', 'students', 'funnel'] as AppRoute[] },
    { id: 'education', label: t('Ta’lim boshqaruvi'), icon: School, routes: ['catalog', 'groups', 'attendance', 'calendar'] as AppRoute[] },
    { id: 'finance', label: t('Moliya'), icon: Wallet, routes: ['payments', 'expenses', 'payroll'] as AppRoute[] },
    { id: 'insights', label: t('Analitika va hisobotlar'), icon: ChartNoAxesCombined, routes: ['analytics', 'reports'] as AppRoute[] },
    { id: 'automation', label: t('AI va avtomatlashtirish'), icon: Bot, routes: ['ai-agent', 'automations'] as AppRoute[] },
    { id: 'admin', label: currentRole === 'BILLING_MANAGER' ? t('Billing') : t('Boshqaruv va sozlamalar'), icon: SlidersHorizontal, routes: ['settings', 'branches', 'subscription'] as AppRoute[] },
    { id: 'audit', label: currentRole === 'BILLING_MANAGER' ? t('Billing nazorati') : t('Nazorat va xavfsizlik'), icon: History, routes: ['audit-logs'] as AppRoute[] },
    { id: 'platform', label: t('SaaS platforma'), icon: ShieldCheck, routes: ['platform-admin'] as AppRoute[] },
  ];
  const visibleMenuGroups = useMemo(() => menuGroups.map((group) => ({
    ...group,
    items: navItems.filter((item) => group.routes.includes(item.id) && allowedRoutes.includes(item.id)),
  })).filter((group) => group.items.length > 0), [currentRole, locale, isPlatformAdmin]);

  useEffect(() => {
    const activeGroup = visibleMenuGroups.find((group) => group.items.some((item) => item.id === activeRoute));
    if (activeGroup) setExpandedMenuGroup(activeGroup.id);
  }, [activeRoute, visibleMenuGroups]);

  const renderSidebarContent = () => (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Logo */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/80">
          <BrandLogo onClick={() => onNavigate('landing')} size="sm" />
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
            <Tx text={"PRO"} /> {' '}</span>
        </div>

        {['OWNER', 'ADMIN', 'MANAGER', 'TEACHER', 'ACCOUNTANT'].includes(currentRole) && <div className="px-4 pt-4 pb-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-violet-600" />
            {currentRole === 'OWNER' ? (
              <AppSelect
                aria-label={translateStaticText("Ko‘rilayotgan filial")}
                value={selectedBranchId}
                onChange={(event) => onSelectedBranchChange?.(event.target.value)}
                className="min-w-0 w-full border-0 bg-transparent p-0 text-xs font-semibold text-slate-700 outline-none focus:ring-0"
              >
                <option value="">Barcha filiallar</option>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </AppSelect>
            ) : (
              <span className="text-xs font-semibold text-slate-600"><Tx text={"Biriktirilgan filial"} /></span>
            )}
          </div>
          {currentRole === 'OWNER' && !selectedBranchId && <p className="mt-1 px-1 text-[10px] leading-relaxed text-slate-400"><Tx text={"Barcha filiallar ko‘rsatilmoqda. Yangi yozuvlar asosiy faol filialga biriktiriladi."} /></p>}
        </div>}

        {/* Nav Items */}
        <nav aria-label={translateStaticText("Asosiy navigatsiya")} className="sidebar-nav-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 space-y-2 [scrollbar-gutter:stable]">
          {visibleMenuGroups.map((group) => {
            const GroupIcon = group.icon;
            const isExpanded = expandedMenuGroup === group.id;
            const containsActive = group.items.some((item) => item.id === activeRoute);
            return (
              <section key={group.id} className="overflow-hidden rounded-xl">
                <button type="button" aria-expanded={isExpanded} onClick={() => setExpandedMenuGroup((current) => current === group.id ? null : group.id)} className={`sidebar-group-trigger flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold transition-colors ${containsActive ? 'sidebar-group-trigger-active bg-blue-50/80 text-blue-900' : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-800'}`}>
                  <span className="flex min-w-0 items-center gap-2.5"><GroupIcon className={`h-4 w-4 shrink-0 ${containsActive ? 'text-blue-700' : 'text-slate-400'}`} /><span className="truncate">{group.label}</span><span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">{group.items.length}</span></span>
                  {isExpanded ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
                </button>
                <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                  <div className="min-h-0 overflow-hidden">
                    <div className="ml-4 mt-1 space-y-1 border-l border-slate-200 pl-2.5 pb-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeRoute === item.id;
                        return <button key={item.id} type="button" onClick={() => { onNavigate(item.id); setMobileMenuOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-all ${isActive ? 'bg-[#1E3A8A] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
                          <span className="flex min-w-0 items-center gap-2.5"><Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} /><span className="truncate">{item.label}</span></span>
                          {item.badge && <span className={`eduflow-status-label ${isActive ? 'bg-white/20 text-white' : 'eduflow-status-success'}`}>{t(item.badge)}</span>}
                        </button>;
                      })}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </nav>
      </div>

      {/* Bottom AI Status + User Profile */}
      <div className="shrink-0 p-3.5 space-y-3 border-t border-slate-200/80">
        {['OWNER', 'ADMIN', 'MANAGER'].includes(currentRole) && <div className="p-3 rounded-xl bg-gradient-to-br from-[#1E3A8A]/[0.05] to-[#7C3AED]/[0.08] border border-[#7C3AED]/20">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" />
              <Tx text={"AI Enrollment"} /> {' '}</span>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
              <Tx text={"Sozlamalar"} /> {' '}</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            <Tx text={"Telegram botdan kelgan murojaatlar va sinov suhbatlari shu yerda boshqariladi."} /> {' '}</p>
        </div>}

        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-[#1E3A8A] hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5" />
            {t('Landing sahifaga o‘tish')}
          </span>
        </button>

        <div className="flex items-center justify-between px-2 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#1E3A8A] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {(currentUser?.fullName || 'EF').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {currentUser?.fullName || 'Foydalanuvchi'}
              </div>
              <div className="text-[11px] text-slate-500 truncate"><Tx text={({ OWNER: 'Markaz egasi', ADMIN: 'Administrator', MANAGER: 'Menejer', TEACHER: 'O‘qituvchi', ACCOUNTANT: 'Hisobchi', BILLING_MANAGER: 'Billing Manager' } as const)[currentRole]} /></div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            title={t('Chiqish')}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="dashboard-shell min-h-screen bg-[#F6F8FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 h-screen min-h-0 shrink-0 bg-white border-r border-slate-200/80 fixed inset-y-0 left-0 z-30 overflow-hidden">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full min-h-0 z-10 shadow-xl overflow-hidden">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-7 py-3.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {localizedHeader.title}
                </h1>
                <p className="hidden sm:block text-xs text-slate-500 truncate">
                  {localizedHeader.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={darkMode ? t('Yorug‘ rejimga o‘tish') : t('Tungi rejimga o‘tish')}
                title={darkMode ? t('Yorug‘ rejim') : t('Tungi rejim')}
                className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              {canCreateLead && <div className="hidden md:flex items-center relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3" />
                <input
                  type="text"
                  onFocus={() => {
                    if (activeRoute !== 'leads') onNavigate('leads');
                  }}
                  placeholder={translateStaticText("O‘quvchi, telefon yoki UTM...")}
                  className="pl-9 pr-3.5 py-2 w-56 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-[#1E3A8A] focus:outline-none text-xs text-slate-800"
                />
              </div>}

              {allowedRoutes.includes('reports') && <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="relative p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                title={translateStaticText("Bildirishnomalar")}
              >
                <Bell className="w-4 h-4" />
                <span className="w-2 h-2 rounded-full bg-[#7C3AED] absolute top-1.5 right-1.5" />
              </button>}

              {onOpenNewLeadModal && canCreateLead && (
                <button
                  type="button"
                  onClick={onOpenNewLeadModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('Yangi lid')}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-7 max-w-[1440px] w-full mx-auto">
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
            <strong><Tx text={"Sinov muhiti:"} /></strong> <Tx text={"Dashboard va AI Agentning ayrim ko‘rsatkichlari hozircha namuna ma’lumotlaridan foydalanadi. Lidlar, o‘quvchilar, guruhlar, davomat, moliya va hisobotlar PostgreSQL API bilan ishlaydi."} /> {' '}</div>
          {children}
        </main>
      </div>
    </div>
  );
};
