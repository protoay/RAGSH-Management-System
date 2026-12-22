import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Globe, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '../../app/AppContext';

export const AuthScreen: React.FC = () => {
  const { hasLocalAuth, setupLocalAdmin, loginLocal, signInGoogle, settings, updateSettings, toast } = useApp();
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
      const ok = await loginLocal(loginUser, loginPass);
      if (!ok) {
        setError(isBn ? 'ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।' : 'Invalid username or password.');
        toast('error', isBn ? 'লগইন ব্যর্থ হয়েছে' : 'Login failed');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#E9EEF0] dark:bg-[#0F1A1E] flex flex-col lg:flex-row">
      {/* Left Institutional Brand Column */}
      <div className="lg:w-[44%] bg-[#0E5A61] text-white p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-white" />
              </div>
              <span className="text-lg font-semibold tracking-tight">School Management System</span>
            </div>
            <button
              onClick={() => updateSettings({ ...settings, language: isBn ? 'en' : 'bn' })}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition"
            >
              <Globe className="w-3.5 h-3.5" />
              {isBn ? 'English' : 'বাংলা'}
            </button>
          </div>

          <h1 className="mt-12 text-3xl lg:text-4xl font-semibold leading-tight tracking-tight">
            {isBn
              ? 'অফলাইন-ফার্স্ট একাডেমিক ফলাফল ও বিদ্যালয় ব্যবস্থাপনা'
              : 'Offline-first academic records & result management'}
          </h1>
          <p className="mt-4 text-sm lg:text-base text-white/80 leading-relaxed max-w-md">
            {isBn
              ? 'ইন্টারনেট ছাড়াই শিক্ষার্থী, বিষয়, নম্বর এন্ট্রি, মার্কশিট, প্রমোশন, আর্কাইভ এবং ব্যাকআপ পরিচালনা করুন। কোনো মেশিন আইডি বা লাইসেন্স কী-এর প্রয়োজন নেই।'
              : 'Manage students, subjects, marksheets, promotion, archives, and JSON backups completely offline. No Machine ID, no vendor license gate, and no locked archives.'}
          </p>
        </div>

        <div className="mt-10 pt-6 border-t border-white/15 space-y-2.5 text-sm text-white/85">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#E0A22A]" />
            <span>
              {isBn
                ? 'IndexedDB লোকাল স্টোরেজ + ঐচ্ছিক Firebase ক্লাউড সিঙ্ক'
                : 'Local IndexedDB database with optional Firebase cloud sync'}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-4 h-4 shrink-0 text-[#E0A22A]" />
            <span>
              {isBn
                ? '৬ষ্ঠ–৮ম (৩৩% র-বেস) এবং ৯ম–১০ম (কম্পোনেন্ট পাস) নির্ভুল গণনা'
                : 'Exact Classes 6–8 (33% raw base) & 9–10 (component pass) rules'}
            </span>
          </div>
          <div className="pt-2">
            <Link
              to="/public-result"
              className="inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-4 text-white hover:text-[#E0A22A]"
            >
              {isBn ? 'পাবলিক ফলাফল অনুসন্ধান করুন →' : 'Open Public Result Lookup →'}
            </Link>
          </div>
        </div>
      </div>

      {/* Right Form Surface */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-7 lg:p-8">
          <h2 className="text-xl font-semibold text-[#16313A] dark:text-[#E8F0F2]">
            {hasLocalAuth
              ? isBn
                ? 'অ্যাডমিন লগইন'
                : 'Administrator Sign In'
              : isBn
                ? 'প্রাথমিক প্রতিষ্ঠান সেটআপ'
                : 'First-Run Institution Setup'}
          </h2>
          <p className="mt-1 text-sm text-[#526B73] dark:text-[#99B0B8]">
            {hasLocalAuth
              ? isBn
                ? 'আপনার লোকাল অ্যাকাউন্ট অথবা গুগল অ্যাকাউন্ট দিয়ে প্রবেশ করুন।'
                : 'Sign in using your local administrator account or Google account.'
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
