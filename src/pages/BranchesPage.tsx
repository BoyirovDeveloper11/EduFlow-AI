import { Tx, translateStaticText } from '../i18n';
import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Building2, CheckCircle2, MapPin, Phone, Plus, RefreshCw, Users, GraduationCap, BookOpen, Pencil, Power, X } from 'lucide-react';
import { createBranch, fetchBranches, updateBranch, type BranchInput, type BranchItem } from '../services/branches';
import { confirmModal } from '../components/AppModalProvider';

const EMPTY_FORM: BranchInput = { name: '', address: '', phone: '' };

interface BranchesPageProps {
  onBranchesChanged?: () => void;
}

export const BranchesPage: React.FC<BranchesPageProps> = ({ onBranchesChanged }) => {
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BranchItem | null>(null);
  const [form, setForm] = useState<BranchInput>(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setBranches(await fetchBranches()); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : 'Filiallarni yuklab bo‘lmadi.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm(EMPTY_FORM); setError(null); setModalOpen(true); };
  const openEdit = (branch: BranchItem) => {
    setEditing(branch);
    setForm({ name: branch.name, address: branch.address ?? '', phone: branch.phone ?? '' });
    setError(null); setModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError(null); setSuccess(null);
    try {
      const payload = { name: form.name.trim(), address: form.address?.trim() || null, phone: form.phone?.trim() || null };
      if (editing) {
        const updated = await updateBranch(editing.id, payload);
        setBranches((current) => current.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
        setSuccess(`${updated.name} ma’lumotlari yangilandi.`);
      } else {
        const created = await createBranch(payload);
        setBranches((current) => [...current, created]);
        setSuccess(`${created.name} yaratildi.`);
      }
      setModalOpen(false); setForm(EMPTY_FORM); setEditing(null);
      onBranchesChanged?.();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Filialni saqlab bo‘lmadi.'); }
    finally { setSaving(false); }
  };

  const toggleActive = async (branch: BranchItem) => {
    const next = !branch.isActive;
    const prompt = next ? 'faollashtirmoqchimisiz?' : 'faolsizlantirmoqchimisiz?';
    if (!await confirmModal(`${branch.name} filialini ${prompt}\n\n${next ? 'Xodimlar yana tizimga kira oladi.' : 'Ushbu filialga biriktirilgan xodimlarning kirishi to‘xtaydi.'}`)) return;
    setError(null); setSuccess(null);
    try {
      const updated = await updateBranch(branch.id, { isActive: next });
      setBranches((current) => current.map((item) => item.id === branch.id ? { ...item, ...updated } : item));
      setSuccess(`${branch.name} ${next ? 'faollashtirildi' : 'faolsizlantirildi'}.`);
      onBranchesChanged?.();
    } catch (toggleError) { setError(toggleError instanceof Error ? toggleError.message : 'Filial holatini o‘zgartirib bo‘lmadi.'); }
  };

  const activeCount = branches.filter((branch) => branch.isActive).length;
  return (
    <section className="branch-page space-y-5">
      <div className="branch-hero flex flex-col gap-3 rounded-2xl border border-violet-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-violet-700 shadow-sm"><Building2 className="h-5 w-5" /></span>
          <div><h2 className="text-sm font-bold text-slate-900"><Tx text={"Filiallar boshqaruvi"} /></h2><p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600"><Tx text={"Markaz filiallarini yarating, manzil va aloqa ma’lumotlarini yuriting. Har bir xodimni faqat bitta faol filialga biriktiring."} /></p></div>
        </div>
        <button onClick={openCreate} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#172E6E]"><Plus className="h-4 w-4" /> <Tx text={"Yangi filial"} /></button>
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(error)}</div>}
      {success && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{translateStaticText(success)}</div>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-[11px] font-semibold text-slate-500"><Tx text={"Jami filiallar"} /></p><p className="mt-1 text-2xl font-extrabold text-slate-950">{branches.length}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-[11px] font-semibold text-slate-500"><Tx text={"Faol filiallar"} /></p><p className="mt-1 text-2xl font-extrabold text-emerald-700">{activeCount}</p></div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:col-span-1"><p className="text-[11px] font-semibold text-slate-500"><Tx text={"Faolsiz filiallar"} /></p><p className="mt-1 text-2xl font-extrabold text-slate-600">{branches.length - activeCount}</p></div>
      </div>

      <div className="flex items-center justify-between"><h3 className="text-sm font-bold text-slate-900"><Tx text={"Markaz filiallari"} /></h3><button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> <Tx text={"Yangilash"} /></button></div>
      {loading ? <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center text-xs text-slate-400"><Tx text={"Filiallar yuklanmoqda..."} /></div> : branches.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center"><Building2 className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-700"><Tx text={"Filiallar topilmadi"} /></p></div> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {branches.map((branch) => (
            <article key={branch.id} className={`rounded-2xl border bg-white p-5 shadow-sm ${branch.isActive ? 'border-slate-200' : 'border-slate-200 opacity-75'}`}>
              <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Building2 className="h-5 w-5" /></span><div className="min-w-0"><h4 className="truncate text-sm font-bold text-slate-900">{branch.name}</h4><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${branch.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{branch.isActive ? 'Faol' : 'Faolsiz'}</span></div></div></div>
              <div className="mt-4 space-y-2 text-xs text-slate-600"><p className="flex items-start gap-2"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />{branch.address || 'Manzil kiritilmagan'}</p><p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />{branch.phone || 'Telefon kiritilmagan'}</p></div>
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500"><span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{branch.counts?.memberships ?? 0} <Tx text={"xodim"} /></span><span className="flex items-center gap-1.5"><GraduationCap className="h-3.5 w-3.5" />{branch.counts?.students ?? 0} <Tx text={"o‘quvchi"} /></span><span className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" />{branch.counts?.groups ?? 0} <Tx text={"guruh"} /></span><span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{branch.counts?.leads ?? 0} <Tx text={"lid"} /></span></div>
              <div className="mt-4 flex gap-2"><button onClick={() => openEdit(branch)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Pencil className="h-3.5 w-3.5" /> <Tx text={"Tahrirlash"} /></button><button onClick={() => void toggleActive(branch)} className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${branch.isActive ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}><Power className="h-3.5 w-3.5" />{branch.isActive ? 'O‘chirish' : 'Yoqish'}</button></div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"><div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-bold text-slate-950">{editing ? 'Filialni tahrirlash' : 'Yangi filial yaratish'}</h3><p className="mt-1 text-[11px] text-slate-400"><Tx text={"Filial ma’lumotlari markaz hisobida saqlanadi."} /></p></div><button onClick={() => setModalOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label={translateStaticText("Yopish")}><X className="h-4 w-4" /></button></div><form onSubmit={handleSave} className="space-y-4 p-5"><div><label className="mb-1.5 block text-xs font-semibold text-slate-600"><Tx text={"Filial nomi"} /></label><input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500" placeholder={translateStaticText("Masalan: Chilonzor filiali")} /></div><div><label className="mb-1.5 block text-xs font-semibold text-slate-600"><Tx text={"Manzil"} /></label><input maxLength={240} value={form.address ?? ''} onChange={(e) => setForm((current) => ({ ...current, address: e.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500" placeholder={translateStaticText("Shahar, tuman, ko‘cha")} /></div><div><label className="mb-1.5 block text-xs font-semibold text-slate-600"><Tx text={"Telefon"} /></label><input maxLength={30} value={form.phone ?? ''} onChange={(e) => setForm((current) => ({ ...current, phone: e.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500" placeholder={translateStaticText("+998 90 123 45 67")} /></div><div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"><Tx text={"Bekor qilish"} /></button><button type="submit" disabled={saving || form.name.trim().length < 2} className="rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'Saqlanmoqda...' : 'Saqlash'}</button></div></form></div></div>}
    </section>
  );
};
