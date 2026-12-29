import { Tx, translateStaticText } from '../i18n';
import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Eye, EyeOff, Lock, Mail, Moon, ShieldCheck, Sun, User, Users } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { AppRoute } from '../data/mockData';
import { apiRequest, ApiRequestError } from '../services/api';

interface AuthPagesProps {
  mode: 'staff-login' | 'owner-login' | 'owner-register';
  onNavigate: (route: AppRoute) => void;
  onAuthenticated: () => Promise<void>;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({ mode, onNavigate, onAuthenticated, darkMode, onToggleTheme }) => {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fullName, setFullName] = useState('');
  const [centerName, setCenterName] = useState('');

  const isStaffLogin = mode === 'staff-login';
  const isOwnerRegister = mode === 'owner-register';

  const pageTitle = isStaffLogin
    ? 'Xodimlar kabinetiga kirish'
    : isOwnerRegister
      ? 'O‘quv markazingizni yarating'
      : 'Markaz rahbari kabineti';

  const pageDescription = isStaffLogin
    ? 'Markaz rahbari taqdim etgan ishchi email va parol orqali kiring.'
    : isOwnerRegister
      ? 'Markazingiz ma’lumotlarini kiriting. Siz uchun yangi OWNER hisobi va markaz kabineti yaratiladi.'
      : 'Mavjud o‘quv markazingizni boshqarish uchun OWNER hisobingiz bilan kiring.';

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = isOwnerRegister
        ? '/api/auth/owner/register'
        : isStaffLogin
          ? '/api/auth/staff/login'
          : '/api/auth/owner/login';
      const payload = isOwnerRegister
        ? { fullName, organizationName: centerName, email, password }
        : { email, password };

      await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await onAuthenticated();
    } catch (requestError) {
      setError(
        requestError instanceof ApiRequestError
          ? requestError.message
          : 'Server bilan bog‘lanib bo‘lmadi. Backend ishga tushganini tekshiring.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFBFC] grid lg:grid-cols-12">
      <div className="lg:col-span-7 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-20 bg-white border-r border-slate-200/80">
        <div className="flex items-center justify-between gap-4">
          <BrandLogo onClick={() => onNavigate('landing')} />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={darkMode ? 'Yorug‘ rejimga o‘tish' : 'Tungi rejimga o‘tish'}
              title={darkMode ? 'Yorug‘ rejim' : 'Tungi rejim'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <Tx text={"Bosh sahifa"} /> {' '}</button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto py-10">
          <div className="mb-7">
            <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold mb-4 ${isStaffLogin ? 'bg-sky-50 text-sky-800 border border-sky-100' : 'bg-indigo-50 text-indigo-800 border border-indigo-100'}`}>
              {isStaffLogin ? <Users className="w-3.5 h-3.5" /> : <Building2 className="w-3.5 h-3.5" />}
              {isStaffLogin ? 'Xodimlar uchun' : 'O‘quv markazi rahbarlari uchun'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">{pageTitle}</h1>
            <p className="mt-2 text-sm text-slate-600">{pageDescription}</p>
          </div>

          <div className={`rounded-xl border px-4 py-3 mb-6 flex items-start gap-3 ${isStaffLogin ? 'border-sky-100 bg-sky-50/70' : 'border-indigo-100 bg-indigo-50/70'}`}>
            <ShieldCheck className={`w-5 h-5 shrink-0 mt-0.5 ${isStaffLogin ? 'text-sky-700' : 'text-indigo-700'}`} />
            <p className="text-xs leading-relaxed text-slate-700">
              {isStaffLogin
                ? 'Bu kirish ADMIN, MANAGER, TEACHER, ACCOUNTANT va BILLING MANAGER xodimlari uchun. Hisobingizni markaz egasi yoki administratori yaratadi.'
                : isOwnerRegister
                  ? 'Ro‘yxatdan o‘tgach, siz yangi markazning OWNER — asosiy rahbari bo‘lasiz. Xodimlarni keyinroq kabinetdan taklif qilishingiz mumkin.'
                  : 'Bu kirish faqat o‘quv markazining OWNER hisoblari uchun. Xodim bo‘lsangiz, xodimlar kirish sahifasidan foydalaning.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isOwnerRegister && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5"><Tx text={"Ism va familiyangiz"} /></label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      autoComplete="name"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder={translateStaticText("Masalan: Sardorbek Karimov")}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#1E3A8A] focus:outline-none text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5"><Tx text={"O‘quv markazi nomi"} /></label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={centerName}
                      onChange={(event) => setCenterName(event.target.value)}
                      placeholder={translateStaticText("Masalan: Cambridge Plus Academy")}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#1E3A8A] focus:outline-none text-sm text-slate-900"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isStaffLogin ? 'Ishchi email manzilingiz' : 'Rahbar email manzili'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={isStaffLogin ? 'xodim@markaz.uz' : 'rahbar@markaz.uz'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#1E3A8A] focus:outline-none text-sm text-slate-900"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700"><Tx text={"Parol"} /></label>
                {!isOwnerRegister && (
                  <span className="text-[11px] text-slate-400"><Tx text={"Parolni unutdingizmi? Keyinroq"} /></span>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={isOwnerRegister ? 10 : undefined}
                  autoComplete={isOwnerRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isOwnerRegister ? 'Kamida 10 ta belgi' : 'Parolingiz'}
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#1E3A8A] focus:outline-none text-sm text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {isOwnerRegister && <p className="mt-1.5 text-[11px] text-slate-400"><Tx text={"Parol kamida 10 ta belgidan iborat bo‘lishi kerak."} /></p>}
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700">
                {translateStaticText(error)}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-md shadow-[#1E3A8A]/15 transition-all cursor-pointer"
            >
              {loading
                ? 'Tekshirilmoqda...'
                : isOwnerRegister
                  ? 'Markaz yaratish va boshlash'
                  : isStaffLogin
                    ? 'Xodim sifatida kirish'
                    : 'Rahbar sifatida kirish'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 space-y-3 text-center text-sm text-slate-600">
            {isStaffLogin ? (
              <p>
                <Tx text={"O‘quv markazi rahbarimisiz?"} />{' '}
                <button type="button" onClick={() => onNavigate('owner-login')} className="font-semibold text-[#1E3A8A] hover:text-[#7C3AED] cursor-pointer">
                  <Tx text={"Rahbarlar kirishi"} /> {' '}</button>
              </p>
            ) : isOwnerRegister ? (
              <p>
                <Tx text={"Avvaldan hisobingiz bormi?"} />{' '}
                <button type="button" onClick={() => onNavigate('owner-login')} className="font-semibold text-[#1E3A8A] hover:text-[#7C3AED] cursor-pointer">
                  <Tx text={"Rahbarlar kabinetiga kiring"} /> {' '}</button>
              </p>
            ) : (
              <>
                <p>
                  <Tx text={"Yangi markaz ochmoqchimisiz?"} />{' '}
                  <button type="button" onClick={() => onNavigate('owner-register')} className="font-semibold text-[#1E3A8A] hover:text-[#7C3AED] cursor-pointer">
                    <Tx text={"Markaz yaratish"} /> {' '}</button>
                </p>
                <p>
                  <Tx text={"Xodimmisiz?"} />{' '}
                  <button type="button" onClick={() => onNavigate('staff-login')} className="font-semibold text-[#1E3A8A] hover:text-[#7C3AED] cursor-pointer">
                    <Tx text={"Xodimlar kirishi"} /> {' '}</button>
                </p>
              </>
            )}
          </div>
        </div>

        <div className="text-xs text-slate-400 text-center sm:text-left">
          <Tx text={"Parolingiz ochiq matn ko‘rinishida saqlanmaydi · Himoyalangan sessiya"} /> {' '}</div>
      </div>

      <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#3B1D8F] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#7C3AED]/30 blur-3xl" />
        <div className="relative">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-purple-200">
            {isStaffLogin ? 'Jamoa uchun xavfsiz kirish' : 'O‘quv markazlari uchun platforma'}
          </span>
          <h2 className="mt-6 text-3xl font-extrabold leading-snug">
            {isStaffLogin
              ? 'Har bir xodim — faqat o‘z vazifasi va ruxsatlari doirasida.'
              : 'Markazingizni bitta boshqaruv platformasida rivojlantiring.'}
          </h2>
          <p className="mt-3 text-sm text-blue-100/85 leading-relaxed">
            {isStaffLogin
              ? 'O‘qituvchi, menejer, hisobchi va administrator o‘ziga biriktirilgan imkoniyatlardan foydalanadi.'
              : 'O‘quvchilar, guruhlar, davomat, to‘lovlar, jamoa va hisobotlarni yagona kabinetdan boshqaring.'}
          </p>
        </div>

        <div className="relative rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              {isStaffLogin ? <Users className="w-5 h-5 text-blue-100" /> : <Building2 className="w-5 h-5 text-blue-100" />}
            </div>
            <div>
              <div className="text-sm font-bold"><Tx text={"EduFlow AI"} /></div>
              <div className="text-xs text-blue-100/75">{isStaffLogin ? 'Xodimlar portali' : 'Markaz rahbarlari portali'}</div>
            </div>
          </div>
          <ul className="space-y-3 text-xs text-blue-100">
            {(isStaffLogin
              ? ['Rolga mos bo‘limlar va ruxsatlar', 'O‘z guruhlari va kundalik vazifalar', 'Markaz ma’lumotlari himoyalangan']
              : ['Yangi markaz va OWNER hisobini yaratish', 'Jamoa va filiallarni boshqarish', 'Moliya, davomat va analitika']
            ).map((item) => (
              <li key={item} className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative text-xs text-blue-200/80">
          <Tx text={"EduFlow AI · O‘quv markazlari uchun CRM va boshqaruv tizimi"} /> {' '}</div>
      </div>
    </div>
  );
};
