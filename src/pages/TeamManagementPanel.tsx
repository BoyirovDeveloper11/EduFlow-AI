import { Tx, translateStaticText, getActiveIntlLocale } from '../i18n';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  Plus,
  ShieldCheck,
  UserRound,
  UserRoundX,
  Users,
  X,
  KeyRound,
  Copy,
} from 'lucide-react';
import type { OrganizationRole } from '../services/api';
import { fetchBranches, type BranchItem } from '../services/branches';
import { AppSelect } from '../components/AppSelect';
import { confirmModal } from '../components/AppModalProvider';
import {
  createTeamMember,
  fetchManagedTeamMembers,
  updateTeamMember,
  resetTeamMemberPassword,
  type CreateTeamMemberInput,
  type ManagedTeamMember,
  type ManagedTeamRole,
} from '../services/team';

interface TeamManagementPanelProps {
  currentUserId: string;
  currentRole: OrganizationRole;
}

const ROLE_LABELS: Record<OrganizationRole, string> = {
  OWNER: 'Markaz egasi',
  ADMIN: 'Administrator',
  MANAGER: 'Menejer',
  TEACHER: 'O‘qituvchi',
  ACCOUNTANT: 'Hisobchi',
  BILLING_MANAGER: 'Billing Manager',
};

const EMPTY_FORM: CreateTeamMemberInput = {
  fullName: '',
  email: '',
  password: '',
  role: 'TEACHER',
  branchId: '',
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(getActiveIntlLocale(), { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export const TeamManagementPanel: React.FC<TeamManagementPanelProps> = ({ currentUserId, currentRole }) => {
  const [members, setMembers] = useState<ManagedTeamMember[]>([]);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [branchDrafts, setBranchDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CreateTeamMemberInput>(EMPTY_FORM);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, ManagedTeamRole>>({});
  const [credentialReveal, setCredentialReveal] = useState<{ fullName: string; email: string; password: string; message: string } | null>(null);

  const canAssignAdmin = currentRole === 'OWNER';
  const availableRoles = useMemo<ManagedTeamRole[]>(
    () => canAssignAdmin ? ['ADMIN', 'MANAGER', 'TEACHER', 'ACCOUNTANT', 'BILLING_MANAGER'] : ['MANAGER', 'TEACHER', 'ACCOUNTANT'],
    [canAssignAdmin],
  );

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [latest, branchList] = await Promise.all([fetchManagedTeamMembers(), fetchBranches()]);
      setMembers(latest);
      setBranches(branchList.filter((branch) => branch.isActive));
      if (branchList.length) setForm((current) => current.branchId ? current : ({ ...current, branchId: branchList.find((branch) => branch.isActive)?.id ?? '' }));
      const nextRoleDrafts: Record<string, ManagedTeamRole> = {};
      const nextBranchDrafts: Record<string, string> = {};
      for (const member of latest) {
        if (member.role !== 'OWNER') nextRoleDrafts[member.id] = member.role;
        if (member.branchId) nextBranchDrafts[member.id] = member.branchId;
      }
      setRoleDrafts(nextRoleDrafts);
      setBranchDrafts(nextBranchDrafts);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Xodimlar ro‘yxatini yuklab bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadMembers(); }, [loadMembers]);

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const created = await createTeamMember({
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role: form.role,
        ...(form.role === 'BILLING_MANAGER' ? {} : { branchId: form.branchId }),
      });
      setMembers((current) => [...current, created].sort((a, b) => a.fullName.localeCompare(b.fullName, 'uz')));
      setRoleDrafts((current) => ({ ...current, [created.id]: created.role as ManagedTeamRole }));
      setBranchDrafts((current) => ({ ...current, [created.id]: created.branchId ?? '' }));
      setForm({ ...EMPTY_FORM, branchId: branches[0]?.id ?? '' });
      setFormOpen(false);
      setSuccess(`${created.fullName} xodim sifatida qo‘shildi.`);
      setCredentialReveal({ fullName: created.fullName, email: created.email, password: form.password, message: 'Xodim yaratildi. Ushbu boshlang‘ich parolni xavfsiz joyda saqlang.' });
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Xodimni qo‘shib bo‘lmadi.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRole = async (member: ManagedTeamMember) => {
    const role = roleDrafts[member.id];
    if (!role || role === member.role) return;
    setUpdatingId(member.id);
    setError(null);
    setSuccess(null);
    try {
      const fallbackBranchId = branches.find((branch) => branch.isActive)?.id;
      const selectedBranchId = member.branchId ?? branchDrafts[member.id] ?? fallbackBranchId;
      if (role !== 'BILLING_MANAGER' && !selectedBranchId) {
        throw new Error('Ushbu rol uchun avval faol filial yarating.');
      }
      const updated = await updateTeamMember(member.id, {
        role,
        ...(role !== 'BILLING_MANAGER' && !member.branchId && selectedBranchId ? { branchId: selectedBranchId } : {}),
      });
      setMembers((current) => current.map((item) => item.id === member.id ? updated : item));
      setBranchDrafts((current) => ({ ...current, [member.id]: updated.branchId ?? '' }));
      setSuccess(`${member.fullName} roli yangilandi.`);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Xodim rolini yangilab bo‘lmadi.');
      setRoleDrafts((current) => ({ ...current, [member.id]: member.role as ManagedTeamRole }));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveBranch = async (member: ManagedTeamMember) => {
    const branchId = branchDrafts[member.id];
    if (!branchId || branchId === member.branchId) return;
    setUpdatingId(member.id); setError(null); setSuccess(null);
    try {
      const updated = await updateTeamMember(member.id, { branchId });
      setMembers((current) => current.map((item) => item.id === member.id ? updated : item));
      setSuccess(`${member.fullName} boshqa filialga biriktirildi.`);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Xodim filialini o‘zgartirib bo‘lmadi.');
      setBranchDrafts((current) => ({ ...current, [member.id]: member.branchId ?? '' }));
    } finally { setUpdatingId(null); }
  };

  const handleToggleActive = async (member: ManagedTeamMember) => {
    const nextActive = !member.isActive;
    const actionText = nextActive ? 'qayta faollashtirmoqchimisiz?' : 'vaqtincha faolsizlantirmoqchimisiz?';
    if (!await confirmModal(`${member.fullName} hisobini ${actionText}\n\n${nextActive ? 'Xodim tizimga qayta kira oladi.' : 'Xodimning ushbu markazga kirish huquqi darhol to‘xtatiladi.'}`)) return;

    setUpdatingId(member.id);
    setError(null);
    setSuccess(null);
    try {
      const updated = await updateTeamMember(member.id, { isActive: nextActive });
      setMembers((current) => current.map((item) => item.id === member.id ? updated : item));
      setSuccess(`${member.fullName} hisobi ${nextActive ? 'faollashtirildi' : 'faolsizlantirildi'}.`);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Xodim holatini o‘zgartirib bo‘lmadi.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleResetPassword = async (member: ManagedTeamMember) => {
    if (!await confirmModal(`${member.fullName} uchun yangi vaqtinchalik parol yaratilsinmi? Eski sessiyalari yopiladi.`)) return;
    setUpdatingId(member.id); setError(null); setSuccess(null);
    try {
      const credentials = await resetTeamMemberPassword(member.id);
      setCredentialReveal({ fullName: credentials.fullName, email: credentials.email, password: credentials.temporaryPassword, message: 'Yangi vaqtinchalik parol yaratildi. Eski faol sessiyalar bekor qilindi.' });
      setSuccess(`${member.fullName} paroli yangilandi.`);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'Parolni yangilab bo‘lmadi.');
    } finally { setUpdatingId(null); }
  };

  const copyCredential = async (value: string) => {
    try { await navigator.clipboard.writeText(value); setSuccess('Ma’lumot nusxalandi.'); }
    catch { setError('Nusxalash ishlamadi. Ma’lumotni qo‘lda belgilang.'); }
  };

  const activeCount = members.filter((member) => member.isActive).length;
  const canManageMember = (member: ManagedTeamMember) => (
    member.role !== 'OWNER'
    && member.id !== currentUserId
    && !(currentRole === 'ADMIN' && (member.role === 'ADMIN' || member.role === 'BILLING_MANAGER'))
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm"><ShieldCheck className="h-5 w-5" /></span>
          <div>
            <h3 className="text-sm font-bold text-slate-900"><Tx text={"Xodimlar va ruxsatlar"} /></h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600"><Tx text={"Har bir xodim o‘z roliga mos bo‘limlarni ko‘radi. Hisobni faolsizlantirish xodimning shu markazga kirishini to‘xtatadi; tarixiy ma’lumotlar o‘chirilmaydi."} /></p>
          </div>
        </div>
        <button type="button" onClick={() => { setError(null); setFormOpen(true); }} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#172E6E]">
          <Plus className="h-4 w-4" /> <Tx text={"Xodim qo‘shish"} /> {' '}</button>
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(error)}</div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(success)}</div>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-[11px] font-semibold text-slate-500"><Tx text={"Jami xodimlar"} /></div><div className="mt-1 text-2xl font-extrabold text-slate-950">{members.length}</div></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-[11px] font-semibold text-slate-500"><Tx text={"Faol hisoblar"} /></div><div className="mt-1 text-2xl font-extrabold text-emerald-700">{activeCount}</div></div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:col-span-1"><div className="text-[11px] font-semibold text-slate-500"><Tx text={"Faolsiz hisoblar"} /></div><div className="mt-1 text-2xl font-extrabold text-slate-600">{members.length - activeCount}</div></div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5"><div className="flex items-center gap-2"><Users className="h-4 w-4 text-slate-400" /><h4 className="text-sm font-bold text-slate-900"><Tx text={"Markaz jamoasi"} /></h4></div><button type="button" onClick={() => void loadMembers()} disabled={loading} className="text-xs font-semibold text-blue-700 disabled:opacity-50"><Tx text={"Yangilash"} /></button></div>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-xs text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin" /> <Tx text={"Xodimlar yuklanmoqda..."} /></div>
        ) : members.length === 0 ? (
          <div className="py-14 text-center"><UserRound className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-700"><Tx text={"Hozircha xodimlar yo‘q"} /></p><p className="mt-1 text-xs text-slate-400"><Tx text={"Birinchi xodimni qo‘shish uchun yuqoridagi tugmadan foydalaning."} /></p></div>
        ) : (
          <div className="divide-y divide-slate-100">
            {members.map((member) => {
              const isSelf = member.id === currentUserId;
              const canManage = canManageMember(member);
              const roleChanged = member.role !== 'OWNER' && roleDrafts[member.id] !== member.role;
              const selectedRole = roleDrafts[member.id] ?? member.role;
              const branchChanged = member.role !== 'OWNER' && member.role !== 'BILLING_MANAGER' && selectedRole !== 'BILLING_MANAGER' && branchDrafts[member.id] !== member.branchId;
              const isUpdating = updatingId === member.id;
              return (
                <div key={member.id} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">{member.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>
                    <div className="min-w-0"><div className="truncate text-sm font-bold text-slate-900">{member.fullName}{isSelf && <span className="ml-2 text-[10px] font-semibold text-blue-700"><Tx text={"Siz"} /></span>}</div><div className="truncate text-xs text-slate-500">{member.email}</div><div className="mt-0.5 text-[10px] font-semibold text-violet-700">{member.role === 'BILLING_MANAGER' ? <Tx text={"Butun tashkilot bo‘yicha"} /> : member.branchName}</div><div className="mt-0.5 text-[10px] text-slate-400"><Tx text={"Qo‘shilgan:"} /> {' '}{formatDate(member.createdAt)}</div></div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    {member.role === 'OWNER' ? (
                      <span className="rounded-lg bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700">{ROLE_LABELS.OWNER}</span>
                    ) : (
                      <>
                        <AppSelect aria-label={`${member.fullName} roli`} value={roleDrafts[member.id] ?? member.role} disabled={!canManage || isUpdating} onChange={(event) => setRoleDrafts((current) => ({ ...current, [member.id]: event.target.value as ManagedTeamRole }))} menuMaxHeight={144} className="min-w-36 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:bg-slate-50 disabled:text-slate-400">
                          {availableRoles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                          {member.role === 'ADMIN' && !canAssignAdmin && <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>}
                          {member.role === 'BILLING_MANAGER' && !canAssignAdmin && <option value="BILLING_MANAGER">{ROLE_LABELS.BILLING_MANAGER}</option>}
                        </AppSelect>
                        {canManage && roleChanged && <button type="button" onClick={() => void handleSaveRole(member)} disabled={isUpdating} className="rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{isUpdating ? '...' : 'Rolni saqlash'}</button>}
                        {selectedRole === 'BILLING_MANAGER' || member.role === 'BILLING_MANAGER' ? (
                          <span className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-[11px] font-semibold text-violet-700"><Tx text={"Butun tashkilot bo‘yicha"} /> · Billing</span>
                        ) : (
                          <>
                            <AppSelect aria-label={`${member.fullName} filiali`} value={branchDrafts[member.id] ?? member.branchId ?? ''} disabled={!canManage || isUpdating || branches.length === 0} onChange={(event) => setBranchDrafts((current) => ({ ...current, [member.id]: event.target.value }))} className="min-w-36 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:bg-slate-50 disabled:text-slate-400">
                              <option value="">Filial tanlang</option>
                              {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                            </AppSelect>
                            {canManage && branchChanged && branchDrafts[member.id] && <button type="button" onClick={() => void handleSaveBranch(member)} disabled={isUpdating} className="rounded-xl bg-violet-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><Tx text={"Filialni saqlash"} /></button>}
                          </>
                        )}
                      </>
                    )}
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${member.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{member.isActive ? 'Faol' : 'Faolsiz'}</span>
                    {canManage && <button type="button" onClick={() => void handleToggleActive(member)} disabled={isUpdating} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${member.isActive ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}>{isUpdating ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : member.isActive ? <UserRoundX className="h-3.5 w-3.5" /> : <UserRound className="h-3.5 w-3.5" />}{member.isActive ? 'Faolsizlantirish' : 'Faollashtirish'}</button>}
                    {canManage && <button type="button" onClick={() => void handleResetPassword(member)} disabled={isUpdating} title={translateStaticText("Yangi vaqtinchalik parol yaratish")} className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-50"><KeyRound className="h-3.5 w-3.5" /> <Tx text={"Parolni tiklash"} /></button>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {credentialReveal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-bold text-slate-900"><Tx text={"Xodim kirish ma’lumotlari"} /></h3><p className="mt-1 text-[11px] text-slate-500">{credentialReveal.fullName}</p></div><button type="button" onClick={() => setCredentialReveal(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label={translateStaticText("Yopish")}><X className="h-4 w-4" /></button></div>
            <div className="space-y-3 p-5">
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-800">{credentialReveal.message} <Tx text={"Parol keyin qayta ko‘rsatilmaydi; unutilsa, yangi vaqtinchalik parol yarating."} /></p>
              <div className="rounded-xl border border-slate-200 p-3"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400"><Tx text={"Email"} /></div><div className="mt-1 flex items-center justify-between gap-2"><code className="break-all text-sm font-semibold text-slate-800">{credentialReveal.email}</code><button type="button" onClick={() => void copyCredential(credentialReveal.email)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50" title={translateStaticText("Emailni nusxalash")}><Copy className="h-3.5 w-3.5" /></button></div></div>
              <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-3"><div className="text-[10px] font-semibold uppercase tracking-wide text-violet-600"><Tx text={"Vaqtinchalik parol"} /></div><div className="mt-1 flex items-center justify-between gap-2"><code className="break-all text-sm font-bold text-slate-900">{credentialReveal.password}</code><button type="button" onClick={() => void copyCredential(credentialReveal.password)} className="rounded-lg border border-violet-200 bg-white p-2 text-violet-700 hover:bg-violet-50" title={translateStaticText("Parolni nusxalash")}><Copy className="h-3.5 w-3.5" /></button></div></div>
              <button type="button" onClick={() => setCredentialReveal(null)} className="w-full rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#172E6E]"><Tx text={"Yopish"} /></button>
            </div>
          </div>
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-lg overflow-visible rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-bold text-slate-950"><Tx text={"Yangi xodim qo‘shish"} /></h3><p className="mt-1 text-[11px] text-slate-400"><Tx text={"Xodim tizimga email va vaqtinchalik parol bilan kiradi."} /></p></div><button type="button" onClick={() => setFormOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label={translateStaticText("Yopish")}><X className="h-4 w-4" /></button></div>
            <form onSubmit={handleCreate} className="space-y-4 p-5">
              <div><label className="mb-1.5 block text-xs font-semibold text-slate-600"><Tx text={"Ism-familiya"} /></label><input required minLength={2} maxLength={100} value={form.fullName} onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500" placeholder={translateStaticText("Masalan: Ali Valiyev")} /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-slate-600"><Tx text={"Email"} /></label><input required type="email" maxLength={254} value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500" placeholder={translateStaticText("xodim@example.com")} /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-slate-600"><Tx text={"Boshlang‘ich parol"} /></label><input required type="password" minLength={10} maxLength={72} value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500" placeholder={translateStaticText("Kamida 10 ta belgi")} /><p className="mt-1 text-[10px] text-slate-400"><Tx text={"Parolni xodimga xavfsiz, shaxsiy kanal orqali yetkazing. Bir xil parolni bir nechta xodimga bermang."} /></p></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-slate-600"><Tx text={"Lavozim / rol"} /></label><AppSelect value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value as ManagedTeamRole }))} menuMaxHeight={144} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500">{availableRoles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}</AppSelect></div>
              {form.role === 'BILLING_MANAGER' ? (
                <div className="flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2.5 text-[11px] leading-relaxed text-violet-800"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /><span>Billing Manager filialga biriktirilmaydi. U faqat shu tashkilotning obuna va tariflar bo‘limiga kira oladi.</span></div>
              ) : (
                <>
                  <div><label className="mb-1.5 block text-xs font-semibold text-slate-600"><Tx text={"Biriktiriladigan filial"} /></label><AppSelect required value={form.branchId} onChange={(event) => setForm((current) => ({ ...current, branchId: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500"><option value="">Filial tanlang</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</AppSelect>{branches.length === 0 && <p className="mt-1 text-[10px] text-rose-600"><Tx text={"Avval kamida bitta faol filial yarating."} /></p>}</div>
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-800"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /><Tx text={"Xodim faqat tanlangan filial ma’lumotlarini ko‘radi. Boshqa filial ma’lumotlari server tomonidan ham himoyalanadi."} /></div>
                </>
              )}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving || !form.fullName.trim() || !form.email.trim() || form.password.length < 10 || (form.role !== 'BILLING_MANAGER' && (!form.branchId || branches.length === 0))} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{saving && <LoaderCircle className="h-4 w-4 animate-spin" />}<Tx text={"Xodimni saqlash"} /></button></div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
