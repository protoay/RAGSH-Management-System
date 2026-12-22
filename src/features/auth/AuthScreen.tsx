import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Code2, GraduationCap, Globe, Lock, MapPin, Phone } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { getDefaultRouteForRole } from '../../domain/rbac';
import {
  DEFAULT_INSTITUTION_PROFILE,
  DEVELOPER_PROFILE,
  LIFETIME_COPYRIGHT_BN,
  LIFETIME_COPYRIGHT_EN,
} from '../../domain/credits';
import { toBanglaDigits } from '../../domain/utils';

export const AuthScreen: React.FC = () => {
  const { hasLocalAuth, setupLocalAdmin, loginLocal, signInGoogle, settings, updateSettings, toast } = useApp();
  const navigate = useNavigate();
  const isBn = settings.language === 'bn';

  // Setup state
  const [schoolName, setSchoolName] = useState(settings.schoolName || '');
  const [schoolNameBn, setSchoolNameBn] = useState(settings.schoolNameBn || '');
  const [eiin, setEiin] = useState(settings.eiin || '');
  const [academicYear, setAcademicYear] = useState(settings.academicYear || String(new Date().getFullYear()));
  const [adminName, setAdminName] = useState('');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Login state
  const [loginUser, setLoginUser] = useState('admin');
  const [loginPass, setLoginPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!schoolName.trim() && !schoolNameBn.trim()) {
      setError(isBn ? 'বিদ্যালয়ের নাম লিখুন।' : 'Please enter the institution name.');
      return;
    }
    if (!adminName.trim() || !username.trim()) {
      setError(isBn ? 'অ্যাডমিনের নাম ও ইউজারনেম দিন।' : 'Admin name and username are required.');
      return;
    }
    if (password.length < 6) {
      setError(isBn ? 'পাসওয়ার্ড/পিন কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password/PIN must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError(isBn ? 'পাসওয়ার্ড দুটি মেলেনি।' : 'Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await setupLocalAdmin({
        schoolName,
        schoolNameBn,
        eiin,
        academicYear,
        adminName,
        username,
        password,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await loginLocal(loginUser, loginPass);
      if (!res.ok) {
        setError(res.error || (isBn ? 'ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।' : 'Invalid username or password.'));
        toast('error', res.error || (isBn ? 'লগইন ব্যর্থ হয়েছে' : 'Login failed'));
        return;
      }
      const target = res.redirectTo || (res.role ? getDefaultRouteForRole(res.role) : '/');
      navigate(target, { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const schoolPrimary = isBn
    ? settings.schoolNameBn || settings.schoolName || DEFAULT_INSTITUTION_PROFILE.schoolNameBn
    : settings.schoolName || DEFAULT_INSTITUTION_PROFILE.schoolName;
  const schoolSecondary = isBn
    ? settings.schoolName || DEFAULT_INSTITUTION_PROFILE.schoolName
    : settings.schoolNameBn || DEFAULT_INSTITUTION_PROFILE.schoolNameBn;
  const schoolEiin = settings.eiin || DEFAULT_INSTITUTION_PROFILE.eiin;
  const schoolAddress = settings.address || DEFAULT_INSTITUTION_PROFILE.address;
  const activeYear = settings.academicYear || String(new Date().getFullYear());

  return (
    <div className="min-h-screen bg-[#E9EEF0] dark:bg-[#0F1A1E] flex flex-col lg:flex-row">
      {/* Left Institutional Brand Column */}
      <aside className="relative overflow-hidden lg:w-[45%] xl:w-[44%] bg-gradient-to-br from-[#062C30] via-[#0E5A61] to-[#0A474D] text-white p-6 sm:p-8 lg:p-12 flex flex-col justify-between">
        {/* Subtle Animated Ambient Glows & Geometric Dot Texture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1px)] [background-size:22px_22px] opacity-35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#2DD4BF]/15 blur-3xl animate-pulse [animation-duration:6s]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-20 w-80 h-80 rounded-full bg-[#E0A22A]/15 blur-3xl animate-pulse [animation-duration:8s]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#E0A22A]/80 to-transparent"
        />

        {/* Top Bar: System Label & Bilingual Toggle */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-white/12 border border-white/20 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4.5 h-4.5 text-[#E0A22A]" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/85 truncate">
              {isBn ? 'বিদ্যালয় ব্যবস্থাপনা পোর্টাল' : 'School Management Portal'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ ...settings, language: isBn ? 'en' : 'bn' })}
            className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-sm transition duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            {isBn ? 'English' : 'বাংলা'}
          </button>
        </div>

        {/* Center: Modern School Identity Header */}
        <div className="relative z-10 my-10 lg:my-0 animate-preview-enter">
          <div className="rounded-2xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6 sm:p-7 shadow-2xl shadow-black/20 transition-transform duration-300 hover:-translate-y-0.5">
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-start xl:items-center gap-5">
              <div className="relative shrink-0">
                <div className="w-20 h-20 rounded-2xl bg-white/95 p-2 shadow-lg ring-4 ring-[#E0A22A]/35 flex items-center justify-center overflow-hidden">
                  {settings.logoDataUrl ? (
                    <img
                      src={settings.logoDataUrl}
                      alt={schoolPrimary}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <GraduationCap className="w-10 h-10 text-[#0E5A61]" />
                  )}
                </div>
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-[#F4C45D]">
                  <span>{isBn ? `স্থাপিত: ${toBanglaDigits(DEFAULT_INSTITUTION_PROFILE.estd)}` : `ESTD. ${DEFAULT_INSTITUTION_PROFILE.estd}`}</span>
                  <span className="opacity-60">•</span>
                  <span className="font-mono">
                    EIIN: {isBn ? toBanglaDigits(schoolEiin) : schoolEiin}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-[1.7rem] font-bold leading-snug tracking-tight text-white">
                  {schoolPrimary}
                </h1>
                {schoolSecondary && schoolSecondary !== schoolPrimary && (
                  <p className="text-sm text-white/75 font-medium">{schoolSecondary}</p>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-white/85">
              <div className="inline-flex items-center gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#E0A22A] shrink-0" />
                <span className="truncate">{schoolAddress}</span>
              </div>
              <div className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-white/95">
                {isBn ? `শিক্ষাবর্ষ ${toBanglaDigits(activeYear)}` : `Academic Year ${activeYear}`}
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-start px-1">
            <Link
              to="/public-result"
              className="group inline-flex items-center gap-2 text-xs font-medium text-white/90 hover:text-[#F4C45D] transition"
            >
              <span className="underline underline-offset-4 decoration-white/40 group-hover:decoration-[#F4C45D]">
                {isBn ? 'পাবলিক ফলাফল অনুসন্ধান' : 'Public Result Lookup'}
              </span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>
        </div>

        {/* Bottom: Developer Credit, Contact Info & Copyright Notice */}
        <div className="relative z-10 pt-5 border-t border-white/15 space-y-3">
          <div className="rounded-xl bg-black/20 border border-white/10 border-l-2 border-l-[#E0A22A] px-4 py-3 backdrop-blur-sm space-y-1.5">
            <div className="flex items-start gap-2.5 text-xs sm:text-[13px] text-white/95 font-medium leading-relaxed">
              <Code2 className="w-4 h-4 text-[#E0A22A] shrink-0 mt-0.5" />
              <span>
                Developed by {DEVELOPER_PROFILE.en.name}
                <span className="mx-1.5 text-white/40">|</span>
                <a
                  href="tel:01710090768"
                  className="inline-flex items-center gap-1 whitespace-nowrap text-[#F4C45D] hover:text-[#ffe08a] hover:underline underline-offset-2 transition"
                >
                  <Phone className="w-3 h-3 shrink-0" />
                  Phone: 01710090768
                </a>
              </span>
            </div>
            <p className="pl-6.5 text-[11px] text-white/65">
              {isBn
                ? `${DEVELOPER_PROFILE.bn.role} · ইনডেক্স নং: ${DEVELOPER_PROFILE.indexNo}`
                : `${DEVELOPER_PROFILE.en.role} · Index No: ${DEVELOPER_PROFILE.indexNo}`}
            </p>
          </div>

          <p className="text-[10px] leading-relaxed text-white/60">
            {isBn ? LIFETIME_COPYRIGHT_BN : LIFETIME_COPYRIGHT_EN}
          </p>
        </div>
      </aside>

      {/* Right Form Surface */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-7 lg:p-8">
          <h2 className="text-xl font-semibold text-[#16313A] dark:text-[#E8F0F2]">
            {hasLocalAuth
              ? isBn
                ? 'পোর্টাল লগইন'
                : 'Portal Sign In'
              : isBn
                ? 'প্রাথমিক প্রতিষ্ঠান সেটআপ'
                : 'First-Run Institution Setup'}
          </h2>
          <p className="mt-1 text-sm text-[#526B73] dark:text-[#99B0B8]">
            {hasLocalAuth
              ? isBn
                ? 'অ্যাডমিন, শিক্ষক, শিক্ষার্থী বা স্টাফ অ্যাকাউন্ট অথবা গুগল দিয়ে প্রবেশ করুন।'
                : 'Sign in with your admin, teacher, student, or staff account — or Google.'
              : isBn
                ? 'আপনার বিদ্যালয়ের তথ্য এবং একটি নিরাপদ অ্যাডমিন পাসওয়ার্ড তৈরি করুন।'
                : 'Enter your institution details and create a secure administrator password.'}
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-[#FDF2F2] dark:bg-[#3A1E1E] border border-[#B3342F]/30 px-3.5 py-2.5 text-sm text-[#B3342F] dark:text-[#F29C99]">
              {error}
            </div>
          )}

          {!hasLocalAuth ? (
            <form onSubmit={handleSetup} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                    {isBn ? 'বিদ্যালয়ের নাম (ইংরেজি)' : 'School Name (English)'} *
                  </label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="e.g. Shapla Model High School"
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm text-[#16313A] dark:text-[#E8F0F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                    {isBn ? 'বিদ্যালয়ের নাম (বাংলা)' : 'School Name (Bengali)'}
                  </label>
                  <input
                    type="text"
                    value={schoolNameBn}
                    onChange={(e) => setSchoolNameBn(e.target.value)}
                    placeholder="যেমন: শাপলা মডেল উচ্চ বিদ্যালয়"
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm text-[#16313A] dark:text-[#E8F0F2]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                    EIIN
                  </label>
                  <input
                    type="text"
                    value={eiin}
                    onChange={(e) => setEiin(e.target.value)}
                    placeholder="108452"
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm tabular-nums text-[#16313A] dark:text-[#E8F0F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                    {isBn ? 'বর্তমান শিক্ষাবর্ষ' : 'Active Academic Year'} *
                  </label>
                  <input
                    type="text"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm tabular-nums text-[#16313A] dark:text-[#E8F0F2]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                    {isBn ? 'অ্যাডমিনের নাম' : 'Admin Full Name'} *
                  </label>
                  <input
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Head Teacher / Admin"
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm text-[#16313A] dark:text-[#E8F0F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                    {isBn ? 'ইউজারনেম' : 'Username'} *
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm text-[#16313A] dark:text-[#E8F0F2]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                    {isBn ? 'নতুন পাসওয়ার্ড/পিন (৬+)' : 'Password / PIN (min 6)'} *
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm text-[#16313A] dark:text-[#E8F0F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                    {isBn ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm Password'} *
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm text-[#16313A] dark:text-[#E8F0F2]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0E5A61] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#0A4349] transition disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                {busy
                  ? isBn
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Setting up...'
                  : isBn
                    ? 'প্রতিষ্ঠান সেটআপ সম্পন্ন করুন'
                    : 'Complete Setup & Open Workspace'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                  {isBn ? 'ইউজারনেম' : 'Username'}
                </label>
                <input
                  type="text"
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm text-[#16313A] dark:text-[#E8F0F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
                  {isBn ? 'পাসওয়ার্ড / পিন' : 'Password / PIN'}
                </label>
                <input
                  type="password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm text-[#16313A] dark:text-[#E8F0F2]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#0E5A61] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#0A4349] transition disabled:opacity-50"
              >
                {busy ? '...' : isBn ? 'লোকাল লগইন করুন' : 'Sign In Locally'}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-[#D4DEE1] dark:border-[#274049]">
            <p className="text-xs text-[#526B73] dark:text-[#99B0B8] mb-3 text-center">
              {isBn
                ? 'অথবা অনলাইন সিঙ্ক ও ক্লাউড ব্যাকআপের জন্য গুগল দিয়ে প্রবেশ করুন'
                : 'Or sign in with Google for optional cloud sync & online publication'}
            </p>
            <button
              type="button"
              onClick={signInGoogle}
              className="w-full flex items-center justify-center gap-2.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#1B2E35] py-2.5 px-4 text-sm font-medium text-[#16313A] dark:text-[#E8F0F2] hover:bg-[#F4F7F8] dark:hover:bg-[#223941] transition"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              {isBn ? 'Google দিয়ে সাইন ইন করুন' : 'Continue with Google'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
