import { Tx, translateStaticText } from './i18n';
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { fetchPreferences } from './services/preferences';
import { X, Plus } from 'lucide-react';
import { AppRoute, LeadItem, LeadStage } from './data/mockData';
const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const AuthPages = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.AuthPages })));
const DashboardLayout = lazy(() => import('./components/DashboardLayout').then((m) => ({ default: m.DashboardLayout })));
const DashboardOverview = lazy(() => import('./pages/DashboardOverview').then((m) => ({ default: m.DashboardOverview })));
const LeadsPage = lazy(() => import('./pages/LeadsPage').then((m) => ({ default: m.LeadsPage })));
const AiAgentPage = lazy(() => import('./pages/AiAgentPage').then((m) => ({ default: m.AiAgentPage })));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const FunnelBoardPage = lazy(() => import('./pages/FunnelAndReportsPages').then((m) => ({ default: m.FunnelBoardPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const StudentsPage = lazy(() => import('./pages/StudentsPage').then((m) => ({ default: m.StudentsPage })));
const GroupsPage = lazy(() => import('./pages/GroupsPage').then((m) => ({ default: m.GroupsPage })));
const CatalogPage = lazy(() => import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const AttendancePage = lazy(() => import('./pages/AttendancePage').then((m) => ({ default: m.AttendancePage })));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage').then((m) => ({ default: m.ExpensesPage })));
const PayrollPage = lazy(() => import('./pages/PayrollPage').then((m) => ({ default: m.PayrollPage })));
const SubscriptionPage = lazy(() => import('./pages/SubscriptionPage').then((m) => ({ default: m.SubscriptionPage })));
const PlatformAdminPage = lazy(() => import('./pages/PlatformAdminPage').then((m) => ({ default: m.PlatformAdminPage })));
const BranchesPage = lazy(() => import('./pages/BranchesPage').then((m) => ({ default: m.BranchesPage })));
const CalendarPage = lazy(() => import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const AutomationsPage = lazy(() => import('./pages/AutomationsPage').then((m) => ({ default: m.AutomationsPage })));
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })));
import { fetchBranches, type BranchItem } from './services/branches';
import { apiRequest, CurrentSession, restoreSession, type OrganizationRole } from './services/api';
import { addLeadNote, createLead, deleteLead, fetchLeads, fetchTeamMembers, updateLeadAssignee, updateLeadDetails, updateLeadStage, type TeamMember } from './services/leads';
import { archiveStudent, convertLeadToStudent, createStudent, fetchStudents, updateStudent, type CreateStudentInput, type StudentItem, type UpdateStudentInput } from './services/students';
import { fetchCatalogCourses, type CatalogCourse } from './services/catalog';
import { AppSelect } from './components/AppSelect';
import { confirmModal } from './components/AppModalProvider';
import { useLocale } from './i18n';
import { fetchPlatformAdminAccess } from './services/platform-admin';

const ROUTE_PATHS: Record<AppRoute, string> = {
  landing: '/',
  'staff-login': '/login/staff',
  'owner-login': '/login/owner',
  'owner-register': '/register/owner',
  dashboard: '/app/dashboard',
  leads: '/app/leads',
  students: '/app/students',
  catalog: '/app/catalog',
  groups: '/app/groups',
  attendance: '/app/attendance',
  payments: '/app/payments',
  expenses: '/app/expenses',
  payroll: '/app/payroll',
  'ai-agent': '/app/ai-agent',
  analytics: '/app/analytics',
  funnel: '/app/funnel',
  reports: '/app/reports',
  settings: '/app/settings',
  subscription: '/app/subscription',
  'audit-logs': '/app/audit-logs',
  'platform-admin': '/app/platform-admin',
  branches: '/app/branches',
  calendar: '/app/calendar',
  automations: '/app/automations',
};

const PATH_ROUTES = new Map(Object.entries(ROUTE_PATHS).map(([route, path]) => [path, route as AppRoute]));

function routeFromLocation(): AppRoute {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_ROUTES.get(pathname) ?? 'landing';
}

const ROLE_ROUTES: Record<OrganizationRole, AppRoute[]> = {
  OWNER: ['dashboard', 'leads', 'students', 'catalog', 'groups', 'attendance', 'payments', 'expenses', 'payroll', 'ai-agent', 'analytics', 'funnel', 'reports', 'settings', 'subscription', 'audit-logs', 'branches', 'calendar', 'automations'],
  ADMIN: ['dashboard', 'leads', 'students', 'catalog', 'groups', 'attendance', 'payments', 'expenses', 'payroll', 'ai-agent', 'analytics', 'funnel', 'reports', 'settings', 'calendar', 'automations'],
  MANAGER: ['dashboard', 'leads', 'students', 'catalog', 'groups', 'attendance', 'payments', 'expenses', 'ai-agent', 'analytics', 'funnel', 'reports', 'calendar'],
  TEACHER: ['groups', 'attendance', 'calendar'],
  ACCOUNTANT: ['payments', 'expenses', 'payroll', 'reports'],
  BILLING_MANAGER: ['subscription'],
};

function defaultRouteForRole(role: OrganizationRole): AppRoute {
  if (role === 'TEACHER') return 'attendance';
  if (role === 'ACCOUNTANT') return 'payments';
  if (role === 'BILLING_MANAGER') return 'subscription';
  if (role === 'MANAGER') return 'leads';
  return 'dashboard';
}

function roleCanAccess(role: OrganizationRole, route: AppRoute) {
  return ROLE_ROUTES[role].includes(route);
}

function isPublicRoute(route: AppRoute) {
  return ['landing', 'staff-login', 'owner-login', 'owner-register'].includes(route);
}

export default function App() {
  const { setLocale } = useLocale();
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    const savedTheme = window.localStorage.getItem('eduflow-theme')
      ?? window.localStorage.getItem('eduflow-marketing-theme');
    return savedTheme === 'dark';
  });
  const toggleTheme = () => setDarkMode((current) => !current);

  useEffect(() => {
    const theme = darkMode ? 'dark' : 'light';
    document.documentElement.setAttribute('data-eduflow-theme', theme);
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem('eduflow-theme', theme);
    window.localStorage.setItem('eduflow-marketing-theme', theme);
  }, [darkMode]);

  const [route, setRoute] = useState<AppRoute>(() => routeFromLocation());
  const routeRef = useRef(route);
  const initialHistorySync = useRef(true);
  const skipNextHistoryPush = useRef(false);
  const [currentSession, setCurrentSession] = useState<CurrentSession | null>(null);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [ownerBranches, setOwnerBranches] = useState<BranchItem[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => { routeRef.current = route; }, [route]);

  useEffect(() => {
    if (initialHistorySync.current) {
      initialHistorySync.current = false;
      window.history.replaceState({ route }, '', `${ROUTE_PATHS[route]}${window.location.search}${window.location.hash}`);
      return;
    }
    if (skipNextHistoryPush.current) {
      skipNextHistoryPush.current = false;
      return;
    }
    if (window.location.pathname !== ROUTE_PATHS[route]) {
      window.history.pushState({ route }, '', ROUTE_PATHS[route]);
    }
  }, [route]);

  useEffect(() => {
    const onPopState = () => {
      const requestedRoute = routeFromLocation();
      if (requestedRoute === routeRef.current) return;
      let safeRoute = requestedRoute;
      const isPrivate = !isPublicRoute(requestedRoute);
      if (isPrivate && !currentSession && !authChecking) safeRoute = 'staff-login';
      else if (isPrivate && currentSession && !roleCanAccess(currentSession.membership.role, requestedRoute)
        && !(requestedRoute === 'platform-admin' && isPlatformAdmin)) {
        safeRoute = defaultRouteForRole(currentSession.membership.role);
      }
      if (safeRoute !== requestedRoute) window.history.replaceState({ route: safeRoute }, '', ROUTE_PATHS[safeRoute]);
      skipNextHistoryPush.current = true;
      setRoute(safeRoute);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [authChecking, currentSession, isPlatformAdmin]);

  useEffect(() => {
    const onSessionExpired = () => {
      setCurrentSession(null);
      setIsPlatformAdmin(false);
      setSelectedLead(null);
      setLeads([]);
      setStudents([]);
      setTeamMembers([]);
      setOwnerBranches([]);
      setSelectedBranchId('');
      window.localStorage.removeItem('eduflow-active-branch-id');
      setRoute('staff-login');
    };
    window.addEventListener('eduflow:session-expired', onSessionExpired);
    return () => window.removeEventListener('eduflow:session-expired', onSessionExpired);
  }, []);
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null);
  const [teamLoading, setTeamLoading] = useState(false);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [leadsError, setLeadsError] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<LeadItem | null>(null);
  const [newLeadModalOpen, setNewLeadModalOpen] = useState(false);
  const [isCreatingLead, setIsCreatingLead] = useState(false);
  const [leadCourseOptions, setLeadCourseOptions] = useState<CatalogCourse[]>([]);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('+998 90 ');
  const [newCourse, setNewCourse] = useState('IELTS Intensive 7.0+');
  const [newSource, setNewSource] = useState<LeadItem['source']>('Meta Ads');

  const syncBranchContext = async (session: CurrentSession) => {
    if (session.membership.role !== 'OWNER') {
      window.localStorage.removeItem('eduflow-active-branch-id');
      setOwnerBranches([]);
      setSelectedBranchId('');
      return;
    }
    try {
      const activeBranches = (await fetchBranches()).filter((branch) => branch.isActive);
      setOwnerBranches(activeBranches);
      const savedId = window.localStorage.getItem('eduflow-active-branch-id') ?? '';
      const validSavedId = activeBranches.some((branch) => branch.id === savedId) ? savedId : '';
      if (validSavedId) window.localStorage.setItem('eduflow-active-branch-id', validSavedId);
      else window.localStorage.removeItem('eduflow-active-branch-id');
      setSelectedBranchId(validSavedId);
    } catch {
      // Keep the owner session usable in all-branches mode if branch options cannot load.
      window.localStorage.removeItem('eduflow-active-branch-id');
      setOwnerBranches([]);
      setSelectedBranchId('');
    }
  };

  const handleSelectedBranchChange = (branchId: string) => {
    if (branchId) window.localStorage.setItem('eduflow-active-branch-id', branchId);
    else window.localStorage.removeItem('eduflow-active-branch-id');
    setSelectedBranchId(branchId);
    setSelectedLead(null);
  };

  useEffect(() => {
    let cancelled = false;
    let restoredSession: CurrentSession | null = null;

    restoreSession()
      .then(async (session) => {
        await syncBranchContext(session);
        const platformAdminEnabled = session.membership.role !== 'BILLING_MANAGER' && await fetchPlatformAdminAccess().catch(() => false);
        const preferences = await fetchPreferences().catch(() => null);
        if (preferences) window.localStorage.setItem('eduflow-currency', preferences.currency);
        restoredSession = session;
        if (!cancelled) {
          setCurrentSession(session);
          setIsPlatformAdmin(platformAdminEnabled);
          setLocale(session.user.locale || 'uz');
          setRoute((current) => {
            const integrationReturn = new URLSearchParams(window.location.search).has('integration');
            if (integrationReturn && ['OWNER', 'ADMIN'].includes(session.membership.role)) return 'settings';
            if (isPublicRoute(current)) return defaultRouteForRole(session.membership.role);
            return roleCanAccess(session.membership.role, current) || (current === 'platform-admin' && platformAdminEnabled) ? current : defaultRouteForRole(session.membership.role);
          });
        }
      })
      .catch(() => {
        if (!cancelled) setCurrentSession(null);
      })
      .finally(() => {
        if (!cancelled) {
          setAuthChecking(false);
          setRoute((current) => {
            const isPrivateRoute = !isPublicRoute(current);
            return isPrivateRoute && !restoredSession ? 'staff-login' : current;
          });
        }
      });

    return () => { cancelled = true; };
  }, []);

  const refreshLeads = async () => {
    const latest = await fetchLeads();
    setLeads(latest);
    setSelectedLead((current) => current ? latest.find((lead) => lead.id === current.id) ?? null : null);
    return latest;
  };

  const refreshStudents = async () => {
    const latest = await fetchStudents();
    setStudents(latest);
    return latest;
  };

  useEffect(() => {
    let cancelled = false;
    if (!currentSession || !['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role)) {
      setLeads([]);
      setSelectedLead(null);
      setLeadsLoading(false);
      setLeadsError(null);
      return;
    }

    setLeadsLoading(true);
    setLeadsError(null);
    fetchLeads()
      .then((items) => {
        if (!cancelled) setLeads(items);
      })
      .catch((error) => {
        if (!cancelled) {
          setLeadsError(error instanceof Error ? error.message : 'Lidlarni yuklashda xatolik yuz berdi.');
        }
      })
      .finally(() => {
        if (!cancelled) setLeadsLoading(false);
      });

    return () => { cancelled = true; };
  }, [currentSession?.organization.id, selectedBranchId]);

  useEffect(() => {
    let cancelled = false;
    if (!currentSession || !['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role)) {
      setTeamMembers([]);
      setTeamLoading(false);
      return;
    }

    setTeamLoading(true);
    fetchTeamMembers()
      .then((members) => {
        if (!cancelled) setTeamMembers(members);
      })
      .catch((error) => {
        if (!cancelled) {
          setLeadsError(error instanceof Error ? error.message : 'Menejerlar ro‘yxatini yuklashda xatolik yuz berdi.');
        }
      })
      .finally(() => {
        if (!cancelled) setTeamLoading(false);
      });

    return () => { cancelled = true; };
  }, [currentSession?.organization.id, selectedBranchId]);

  useEffect(() => {
    let cancelled = false;
    if (!currentSession || !['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role)) {
      setStudents([]);
      setStudentsLoading(false);
      setStudentsError(null);
      return;
    }

    setStudentsLoading(true);
    setStudentsError(null);
    fetchStudents()
      .then((items) => {
        if (!cancelled) setStudents(items);
      })
      .catch((error) => {
        if (!cancelled) {
          setStudentsError(error instanceof Error ? error.message : 'O‘quvchilarni yuklashda xatolik yuz berdi.');
        }
      })
      .finally(() => {
        if (!cancelled) setStudentsLoading(false);
      });

    return () => { cancelled = true; };
  }, [currentSession?.organization.id, selectedBranchId]);

  const handleAuthenticated = async () => {
    const response = await apiRequest<{ data: CurrentSession }>('/api/auth/me');
    await syncBranchContext(response.data);
    const preferences = await fetchPreferences().catch(() => null);
    if (preferences) window.localStorage.setItem('eduflow-currency', preferences.currency);
    const platformAdminEnabled = response.data.membership.role !== 'BILLING_MANAGER' && await fetchPlatformAdminAccess().catch(() => false);
    setCurrentSession(response.data);
    setIsPlatformAdmin(platformAdminEnabled);
    setLocale(response.data.user.locale || 'uz');
    setRoute(defaultRouteForRole(response.data.membership.role));
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear the local session even if the API is temporarily unavailable.
    } finally {
      setCurrentSession(null);
      setIsPlatformAdmin(false);
      window.localStorage.removeItem('eduflow-active-branch-id');
      setOwnerBranches([]);
      setSelectedBranchId('');
      setSelectedLead(null);
      setLeads([]);
      setRoute('landing');
    }
  };

  const handleNavigate = (nextRoute: AppRoute) => {
    const isPrivateRoute = !isPublicRoute(nextRoute);
    if (isPrivateRoute && !currentSession && !authChecking) {
      setRoute('staff-login');
      return;
    }
    if (isPrivateRoute && currentSession && !roleCanAccess(currentSession.membership.role, nextRoute) && !(nextRoute === 'platform-admin' && isPlatformAdmin)) {
      setRoute(defaultRouteForRole(currentSession.membership.role));
      return;
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectLeadFromAnywhere = (lead: LeadItem) => {
    setSelectedLead(lead);
    if (route !== 'leads') setRoute('leads');
  };

  const handleUpdateStage = async (leadId: string, newStage: LeadStage) => {
    setLeadsError(null);
    try {
      await updateLeadStage(leadId, newStage);
      await refreshLeads();
    } catch (error) {
      setLeadsError(error instanceof Error ? error.message : 'Lid bosqichini yangilash amalga oshmadi.');
    }
  };

  const handleUpdateLead = async (leadId: string, input: { name: string; phone: string; courseName: string }) => {
    setLeadsError(null);
    try {
      await updateLeadDetails(leadId, input);
      await refreshLeads();
    } catch (error) {
      setLeadsError(error instanceof Error ? error.message : 'Lid ma’lumotlarini yangilashda xatolik yuz berdi.');
      throw error;
    }
  };

  const handleAssignLead = async (leadId: string, assignedToId: string | null) => {
    setLeadsError(null);
    try {
      await updateLeadAssignee(leadId, assignedToId);
      await refreshLeads();
    } catch (error) {
      setLeadsError(error instanceof Error ? error.message : 'Menejerni biriktirishda xatolik yuz berdi.');
      throw error;
    }
  };

  const handleAddNote = async (leadId: string, note: string) => {
    setLeadsError(null);
    try {
      await addLeadNote(leadId, note);
      await refreshLeads();
    } catch (error) {
      setLeadsError(error instanceof Error ? error.message : 'Izohni saqlashda xatolik yuz berdi.');
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    const confirmed = await confirmModal('Ushbu lid va uning faoliyat tarixini butunlay o‘chirmoqchimisiz?');
    if (!confirmed) return;
    setLeadsError(null);
    try {
      await deleteLead(leadId);
      setSelectedLead(null);
      await refreshLeads();
    } catch (error) {
      setLeadsError(error instanceof Error ? error.message : 'Lidni o‘chirishda xatolik yuz berdi.');
    }
  };

  const handleConvertLead = async (leadId: string) => {
    setLeadsError(null);
    setConvertingLeadId(leadId);
    try {
      await convertLeadToStudent(leadId);
      await Promise.all([refreshLeads(), refreshStudents()]);
      setSelectedLead(null);
      setRoute('students');
    } catch (error) {
      setLeadsError(error instanceof Error ? error.message : 'Lidni o‘quvchiga aylantirishda xatolik yuz berdi.');
    } finally {
      setConvertingLeadId(null);
    }
  };

  const handleCreateStudent = async (input: CreateStudentInput) => {
    setStudentsError(null);
    try {
      await createStudent(input);
      await refreshStudents();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'O‘quvchini yaratib bo‘lmadi.';
      setStudentsError(message);
      throw error;
    }
  };

  const handleUpdateStudent = async (studentId: string, input: UpdateStudentInput) => {
    setStudentsError(null);
    try {
      const updated = await updateStudent(studentId, input);
      setStudents((current) => current.map((student) => student.id === studentId ? updated : student));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'O‘quvchi ma’lumotlarini yangilab bo‘lmadi.';
      setStudentsError(message);
      throw error;
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    setStudentsError(null);
    try {
      await archiveStudent(studentId);
      setStudents((current) => current.filter((student) => student.id !== studentId));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'O‘quvchini arxivlab bo‘lmadi.';
      setStudentsError(message);
      throw error;
    }
  };

  const openNewLeadModal = async () => {
    setNewLeadModalOpen(true);
    try {
      const activeCourses = (await fetchCatalogCourses()).filter((course) => course.isActive);
      setLeadCourseOptions(activeCourses);
      if (activeCourses.length) {
        setNewCourse((current) => activeCourses.some((course) => course.name === current) ? current : activeCourses[0].name);
      }
    } catch {
      // Keep the quick lead form usable with its free-text course fallback.
      setLeadCourseOptions([]);
    }
  };

  const handleCreateLead = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newName.trim() || newPhone.trim().length < 7) return;

    setIsCreatingLead(true);
    setLeadsError(null);
    try {
      const created = await createLead({
        name: newName.trim(),
        phone: newPhone.trim(),
        courseName: newCourse,
        source: newSource,
      });
      const latest = await refreshLeads();
      const selected = latest.find((lead) => lead.id === created.id) ?? null;
      setNewName('');
      setNewPhone('+998 90 ');
      setNewLeadModalOpen(false);
      setSelectedLead(selected);
      setRoute('leads');
    } catch (error) {
      setLeadsError(error instanceof Error ? error.message : 'Yangi lidni saqlashda xatolik yuz berdi.');
    } finally {
      setIsCreatingLead(false);
    }
  };

  return (
    <Suspense fallback={<div role="status" className="min-h-screen flex items-center justify-center bg-[#F6F8FA] text-sm text-slate-500">Sahifa yuklanmoqda...</div>}>
    <>
      {route === 'landing' && <LandingPage onNavigate={handleNavigate} darkMode={darkMode} onToggleTheme={toggleTheme} />}

      {(route === 'staff-login' || route === 'owner-login' || route === 'owner-register') && (
        <AuthPages mode={route} onNavigate={handleNavigate} onAuthenticated={handleAuthenticated} darkMode={darkMode} onToggleTheme={toggleTheme} />
      )}

      {!isPublicRoute(route) && authChecking && (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FA] text-sm text-slate-500"><Tx text={"Sessiya tekshirilmoqda..."} /></div>
      )}

      {!isPublicRoute(route) && !authChecking && currentSession && (
        <DashboardLayout
          key={`${currentSession.organization.id}:${selectedBranchId || 'all-branches'}`}
          activeRoute={route}
          onNavigate={handleNavigate}
          onOpenNewLeadModal={() => { void openNewLeadModal(); }}
          onLogout={handleLogout}
          currentUser={currentSession.user}
          organizationName={currentSession.organization.name}
          currentRole={currentSession.membership.role}
          isPlatformAdmin={isPlatformAdmin}
          branches={ownerBranches}
          selectedBranchId={selectedBranchId}
          onSelectedBranchChange={handleSelectedBranchChange}
          canCreateLead={['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role)}
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
        >
          {route === 'dashboard' && ['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role) && (
            <DashboardOverview leads={leads} onNavigate={handleNavigate} onSelectLead={handleSelectLeadFromAnywhere} />
          )}
          {route === 'leads' && ['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role) && (
            <LeadsPage
              leads={leads}
              selectedLead={selectedLead}
              onSelectLead={setSelectedLead}
              onUpdateStage={handleUpdateStage}
              onAddNote={handleAddNote}
              onDeleteLead={handleDeleteLead}
              onUpdateLead={handleUpdateLead}
              onAssignLead={handleAssignLead}
              onConvertLead={handleConvertLead}
              convertedLeadIds={students.flatMap((student) => student.sourceLeadId ? [student.sourceLeadId] : [])}
              convertingLeadId={convertingLeadId}
              canConvertLeads={['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role)}
              teamMembers={teamMembers}
              teamLoading={teamLoading}
              canAssignLeads={['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role)}
              isLoading={leadsLoading}
              error={leadsError}
              onClearError={() => setLeadsError(null)}
            />
          )}
          {route === 'students' && ['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role) && (
            <StudentsPage
              students={students}
              isLoading={studentsLoading}
              error={studentsError}
              onClearError={() => setStudentsError(null)}
              onCreateStudent={handleCreateStudent}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
            />
          )}
          {route === 'catalog' && ['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role) && <CatalogPage />}
          {route === 'groups' && ['OWNER', 'ADMIN', 'MANAGER', 'TEACHER'].includes(currentSession.membership.role) && (
            <GroupsPage
              canManage={['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role)}
              onChanged={refreshStudents}
            />
          )}
          {route === 'attendance' && ['OWNER', 'ADMIN', 'MANAGER', 'TEACHER'].includes(currentSession.membership.role) && <AttendancePage />}
          {route === 'payments' && ['OWNER', 'ADMIN', 'MANAGER', 'ACCOUNTANT'].includes(currentSession.membership.role) && <PaymentsPage />}
          {route === 'expenses' && ['OWNER', 'ADMIN', 'MANAGER', 'ACCOUNTANT'].includes(currentSession.membership.role) && <ExpensesPage />}
          {route === 'payroll' && ['OWNER', 'ADMIN', 'ACCOUNTANT'].includes(currentSession.membership.role) && <PayrollPage canManage={['OWNER', 'ADMIN'].includes(currentSession.membership.role)} />}
          {route === 'ai-agent' && ['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role) && <AiAgentPage />}
          {route === 'analytics' && ['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role) && <AnalyticsPage />}
          {route === 'funnel' && ['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role) && (
            <FunnelBoardPage
              leads={leads}
              onSelectLead={handleSelectLeadFromAnywhere}
              onUpdateStage={handleUpdateStage}
              isLoading={leadsLoading}
              error={leadsError}
              onClearError={() => setLeadsError(null)}
            />
          )}
          {route === 'reports' && ['OWNER', 'ADMIN', 'MANAGER', 'ACCOUNTANT'].includes(currentSession.membership.role) && <ReportsPage />}
          {route === 'settings' && ['OWNER', 'ADMIN'].includes(currentSession.membership.role) && <SettingsPage currentUserId={currentSession.user.id} currentRole={currentSession.membership.role} />}
          {route === 'subscription' && ['OWNER', 'BILLING_MANAGER'].includes(currentSession.membership.role) && <SubscriptionPage />}
          {route === 'audit-logs' && currentSession.membership.role === 'OWNER' && <AuditLogsPage role={currentSession.membership.role} branches={ownerBranches} />}
          {route === 'platform-admin' && isPlatformAdmin && <PlatformAdminPage />}
          {route === 'branches' && currentSession.membership.role === 'OWNER' && <BranchesPage onBranchesChanged={() => { void syncBranchContext(currentSession); }} />}
          {route === 'calendar' && ['OWNER', 'ADMIN', 'MANAGER', 'TEACHER'].includes(currentSession.membership.role) && <CalendarPage canManage={['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role)} />}
          {route === 'automations' && ['OWNER', 'ADMIN'].includes(currentSession.membership.role) && <AutomationsPage canManage />}
        </DashboardLayout>
      )}

      {!isPublicRoute(route) && !authChecking && !currentSession && (
        <AuthPages mode="staff-login" onNavigate={handleNavigate} onAuthenticated={handleAuthenticated} darkMode={darkMode} onToggleTheme={toggleTheme} />
      )}

      {newLeadModalOpen && currentSession && ['OWNER', 'ADMIN', 'MANAGER'].includes(currentSession.membership.role) && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900"><Tx text={"Yangi lid qo‘shish"} /></h3>
              <button onClick={() => setNewLeadModalOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer" aria-label={translateStaticText("Yopish")}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateLead} className="p-6 space-y-4">
              {leadsError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{leadsError}</div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1"><Tx text={"O‘quvchi ism-sharifi"} /></label>
                <input type="text" required minLength={2} maxLength={120} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={translateStaticText("Masalan: Jasurbek Alimov")} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E3A8A]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1"><Tx text={"Telefon raqami"} /></label>
                <input type="tel" required minLength={7} maxLength={30} value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder={translateStaticText("+998 90 123 45 67")} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E3A8A]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1"><Tx text={"Kurs"} /></label>
                  {leadCourseOptions.length > 0 ? (
                    <AppSelect value={newCourse} onChange={(e) => setNewCourse(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-medium">
                      {leadCourseOptions.map((course) => <option key={course.id} value={course.name}>{course.name}</option>)}
                    </AppSelect>
                  ) : (
                    <input value={newCourse} onChange={(e) => setNewCourse(e.target.value)} required minLength={2} maxLength={120} placeholder={translateStaticText("Kurs nomini kiriting")} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-medium" />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1"><Tx text={"Manba"} /></label>
                  <AppSelect value={newSource} onChange={(e) => setNewSource(e.target.value as LeadItem['source'])} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-medium">
                    <option>Meta Ads</option>
                    <option>Telegram Ads</option>
                    <option>Google Search</option>
                    <option>Organik DM</option>
                    <option>Website</option>
                    <option>Tavsiya</option>
                    <option>Ofisga tashrif</option>
                    <option>Qo‘lda kiritildi</option>
                    <option>Boshqa</option>
                  </AppSelect>
                </div>
              </div>
              <button type="submit" disabled={isCreatingLead} className="w-full py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                <Plus className="w-4 h-4" />
                {isCreatingLead ? 'Saqlanmoqda...' : 'CRM bazasiga saqlash'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
    </Suspense>
  );
}
