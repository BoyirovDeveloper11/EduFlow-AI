import React, { useEffect, useState } from 'react';
import { Building2, Users, Plug, Languages, Save, CheckCircle2, Loader2, Info } from 'lucide-react';
import type { OrganizationRole } from '../services/api';
import { TeamManagementPanel } from './TeamManagementPanel';
import { IntegrationsPanel } from './IntegrationsPanel';
import { AppSelect } from '../components/AppSelect';
import { translateStaticText, useLocale, type AppLocale } from '../i18n';
import { fetchPreferences, savePreferences, type AppCurrency } from '../services/preferences';
import { confirmModal } from '../components/AppModalProvider';

interface SettingsPageProps { currentUserId: string; currentRole: OrganizationRole; }
type SettingsTab = 'preferences' | 'profile' | 'team' | 'integrations';

const languageOptions = [
  { value: 'uz', label: '🇺🇿 O‘zbekcha' },
  { value: 'en', label: '🇬🇧 English' },
  { value: 'ru', label: '🇷🇺 Русский' },
];
const currencyOptions = [
  { value: 'UZS', label: '🇺🇿 UZS — O‘zbek so‘mi' },
  { value: 'USD', label: '🇺🇸 USD — AQSH dollari' },
  { value: 'RUB', label: '🇷🇺 RUB — Rossiya rubli' },
];

export const SettingsPage: React.FC<SettingsPageProps> = ({ currentUserId, currentRole }) => {
  const { locale, setLocale, t } = useLocale();
  const [activeTab, setActiveTab] = useState<SettingsTab>('preferences');
  const [selectedLocale, setSelectedLocale] = useState<AppLocale>(locale);
  const [currency, setCurrency] = useState<AppCurrency>('UZS');
  const [originalCurrency, setOriginalCurrency] = useState<AppCurrency>('UZS');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const canChangeCurrency = currentRole === 'OWNER' || currentRole === 'ADMIN';

  useEffect(() => {
    let alive = true;
    fetchPreferences()
      .then((preferences) => {
        if (!alive) return;
        setSelectedLocale(preferences.locale);
        setLocale(preferences.locale);
        setCurrency(preferences.currency);
        setOriginalCurrency(preferences.currency);
        window.localStorage.setItem('eduflow-currency', preferences.currency);
      })
      .catch((reason) => { if (alive) setError(reason instanceof Error ? reason.message : 'Sozlamalarni yuklab bo‘lmadi.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [setLocale]);

  const handleSave = async () => {
    setSaving(true); setError(null); setSaved(false);
    try {
      if (currency !== originalCurrency) {
        const accepted = await confirmModal({
          title: t('Valyutani o‘zgartirish'),
          message: t('Yangi tanlangan valyuta yangi kurs narxlari va yangi moliyaviy yozuvlar uchun ishlatiladi. Oldingi to‘lovlar, xarajatlar va maoshlar o‘z tarixiy valyutasida qoladi. Eski yozuvlar avtomatik konvertatsiya qilinmaydi. O‘qituvchilarning mavjud maosh stavkalari ham eski valyutada qoladi; kerak bo‘lsa, ularni yangi valyutada qayta belgilang.'),
          confirmText: t('Davom etish'), cancelText: t('Bekor qilish'), tone: 'warning',
        });
        if (!accepted) { setSaving(false); return; }
      }
      const result = await savePreferences({ locale: selectedLocale, ...(canChangeCurrency ? { currency } : {}) });
      setLocale(result.locale);
      setSelectedLocale(result.locale);
      setCurrency(result.currency);
      setOriginalCurrency(result.currency);
      window.localStorage.setItem('eduflow-currency', result.currency);
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('Sozlamalarni saqlashda xatolik yuz berdi.'));
    } finally { setSaving(false); }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ElementType }> = [
    { id: 'preferences', label: t('Til va valyuta'), icon: Languages },
    { id: 'integrations', label: t('Integratsiyalar'), icon: Plug },
    { id: 'profile', label: t('Markaz profili'), icon: Building2 },
    { id: 'team', label: t('Jamoa va ruxsatlar'), icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-[#171625]">
        {tabs.map((tab) => {
          const Icon = tab.icon; const active = activeTab === tab.id;
          return <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${active ? 'bg-[#1E3A8A] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'}`}><Icon className="h-3.5 w-3.5" />{tab.label}</button>;
        })}
      </div>

      {activeTab === 'preferences' && (
        <section className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#171625] sm:p-6">
          <div><h2 className="text-base font-bold text-slate-900 dark:text-white">{t('Til va valyuta')}</h2><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{t('Interfeys tilini va markaz uchun asosiy valyutani tanlang.')}</p></div>
          {loading ? <div className="flex items-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />{t('Yuklanmoqda...')}</div> : <>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2"><label className="text-xs font-semibold text-slate-700 dark:text-slate-200">{t('Interfeys tili')}</label><AppSelect aria-label={t('Interfeys tili')} value={selectedLocale} onChange={(event) => setSelectedLocale(event.target.value as AppLocale)}>{languageOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</AppSelect><p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">{t('Til har bir foydalanuvchining profiliga alohida saqlanadi.')}</p></div>
              <div className="space-y-2"><label className="text-xs font-semibold text-slate-700 dark:text-slate-200">{t('Asosiy valyuta')}</label><AppSelect aria-label={t('Asosiy valyuta')} value={currency} onChange={(event) => setCurrency(event.target.value as AppCurrency)} disabled={!canChangeCurrency}>{currencyOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</AppSelect><p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">{t('Valyuta tashkilot bo‘yicha saqlanadi. Yangi kurs va moliyaviy yozuvlarga qo‘llanadi. Eski o‘qituvchi maosh stavkalari avvalgi valyutasida qoladi; yangi valyutada ishlatish uchun maosh shartlarini tekshirib yangilang.')}</p></div>
            </div>
            <div className="flex gap-3 rounded-xl border border-blue-200 bg-blue-50/80 p-3 text-xs leading-5 text-blue-900 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-100"><Info className="mt-0.5 h-4 w-4 shrink-0" /><p>{t('Mavjud kurs narxlari, faol yozilishlar, to‘lovlar, xarajatlar va maoshlar o‘z valyutasida saqlanadi. Eski yozuvlar avtomatik konvertatsiya qilinmaydi.')}</p></div>
            {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200">{translateStaticText(error)}</div>}
            <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={handleSave} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#172E6E] disabled:opacity-60">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{saving ? t('Saqlanmoqda...') : t('O‘zgarishlarni saqlash')}</button>{saved && <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" />{t('Sozlamalar saqlandi')}</span>}</div>
          </>}
        </section>
      )}
      {activeTab === 'integrations' && <IntegrationsPanel />}
      {activeTab === 'profile' && <section className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#171625]"><h3 className="text-base font-bold text-slate-900 dark:text-white">{t('Markaz profili')}</h3><p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{t('Tashkilot profili sozlamalari keyingi yangilanishda serverga ulanadi.')}</p></section>}
      {activeTab === 'team' && <TeamManagementPanel currentUserId={currentUserId} currentRole={currentRole} />}
    </div>
  );
};
