import React, { useMemo, useState } from 'react';
import {
  Activity,
  Download,
  KeyRound,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { LocalUserRecord, LocalUserRole } from '../../domain/types';
import { ALL_ROLES, ROLE_META } from '../../domain/rbac';
import { generateId, hashPassword, nowIso } from '../../domain/utils';
import { schoolRepo } from '../../data/repositories/SchoolRepository';

export const UsersPage: React.FC = () => {
  const { settings, students, localAuthInfo, localUsers, auditEvents, refreshAll, toast, currentActor } = useApp();
  const bn = settings.language === 'bn';

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => !s.deletedAt && s.status === 'active')
        .sort((a, b) => a.className.localeCompare(b.className) || a.roll.localeCompare(b.roll)),
    [students]
  );

  const studentById = useMemo(() => {
    const map = new Map<string, (typeof students)[number]>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<LocalUserRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [form, setForm] = useState({
    username: '',
    fullName: '',
    email: '',
    phone: '',
    role: 'teacher' as LocalUserRole,
    studentId: '',
    password: '',
  });

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const uname = form.username.trim().toLowerCase();
    if (!uname || !form.fullName.trim()) {
      toast('error', bn ? 'ইউজারনেম ও পূর্ণ নাম আবশ্যক।' : 'Username and full name are required.');
      return;
    }
    if (form.password.length < 6) {
      toast('error', bn ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.');
      return;
    }
    if (localUsers.some((u) => u.username === uname)) {
      toast('error', bn ? 'এই ইউজারনেম ইতোমধ্যে বিদ্যমান।' : 'Username already exists.');
      return;
    }
    const { hash, salt } = await hashPassword(form.password);
    const ts = nowIso();
    await schoolRepo.saveLocalUser(
      {
        id: generateId(),
        username: uname,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: form.role,
        studentId: form.role === 'student' && form.studentId ? form.studentId : undefined,
        active: true,
        passwordHash: hash,
        passwordSalt: salt,
        lastLoginAt: null,
        createdAt: ts,
        updatedAt: ts,
      },
      currentActor
    );
    await refreshAll();
    setCreateOpen(false);
    setForm({ username: '', fullName: '', email: '', phone: '', role: 'teacher', studentId: '', password: '' });
    toast('success', bn ? `ব্যবহারকারী "${uname}" তৈরি হয়েছে।` : `User "${uname}" created.`);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (newPassword.length < 6) {
      toast('error', bn ? 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'New password must be at least 6 characters.');
      return;
    }
    const { hash, salt } = await hashPassword(newPassword);
    await schoolRepo.saveLocalUser(
      {
        ...resetTarget,
        passwordHash: hash,
        passwordSalt: salt,
        updatedAt: nowIso(),
      },
      currentActor
    );
    await refreshAll();
    setResetTarget(null);
    setNewPassword('');
    toast('success', bn ? 'পাসওয়ার্ড রিসেট করা হয়েছে।' : 'Password reset successfully.');
  };

  const handleToggleActive = async (user: LocalUserRecord) => {
    await schoolRepo.saveLocalUser(
      { ...user, active: !user.active, updatedAt: nowIso() },
      currentActor
    );
    await refreshAll();
  };

  const handleChangeRole = async (user: LocalUserRecord, nextRole: LocalUserRole) => {
    await schoolRepo.saveLocalUser(
      {
        ...user,
        role: nextRole,
        studentId: nextRole === 'student' ? user.studentId : undefined,
        updatedAt: nowIso(),
      },
      currentActor
    );
    await refreshAll();
    toast('success', bn ? 'ব্যবহারকারীর রোল আপডেট হয়েছে।' : 'User role updated.');
  };

  const handleDelete = async (user: LocalUserRecord) => {
    await schoolRepo.deleteLocalUser(user.id, currentActor);
    await refreshAll();
    toast('info', bn ? 'ব্যবহারকারী মুছে ফেলা হয়েছে।' : 'User deleted.');
  };

  const handleQuickBackup = async () => {
    await schoolRepo.createLocalSnapshot('User mgmt backup', 'manual');
    const json = await schoolRepo.buildBackupPayload();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `school-backup-${settings.academicYear}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    await refreshAll();
    toast('success', bn ? 'ব্যাকআপ ফাইল ডাউনলোড হয়েছে।' : 'Backup JSON downloaded.');
  };

  const roleCounts = useMemo(() => {
    const counts: Record<LocalUserRole, number> = {
      admin: localAuthInfo ? 1 : 0,
      teacher: 0,
      student: 0,
      accountant: 0,
      viewer: 0,
    };
    for (const u of localUsers) counts[u.role] = (counts[u.role] ?? 0) + 1;
    return counts;
  }, [localUsers, localAuthInfo]);

  return (
    <div className="space-y-5">
      {/* Header strip */}
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#0E5A61] dark:text-[#7CD0D8]" />
            {bn ? 'অ্যাডমিন ব্যবহারকারী ও রোল ব্যবস্থাপনা' : 'Admin User & Role Management'}
          </h2>
          <p className="text-xs text-[#526B73] mt-0.5">
            {bn
              ? 'সব পাসওয়ার্ড PBKDF2-SHA256 হ্যাশে লোকাল IndexedDB-তে সংরক্ষিত থাকে। কোনো Machine ID বা ভেন্ডর লাইসেন্স গেট নেই।'
              : 'All passwords are stored locally with salted PBKDF2-SHA256 hashes. No Machine ID or vendor license gate.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleQuickBackup}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]"
          >
            <Download className="w-3.5 h-3.5" />
            {bn ? 'ব্যাকআপ নিন' : 'Backup Now'}
          </button>
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349]"
          >
            <Plus className="w-3.5 h-3.5" />
            {bn ? 'নতুন ব্যবহারকারী' : 'Create User'}
          </button>
        </div>
      </div>

      {/* Role Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {ALL_ROLES.map((role) => (
          <div key={role} className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-3.5">
            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${ROLE_META[role].badgeCls}`}>
              {bn ? ROLE_META[role].labelBn : ROLE_META[role].label}
            </span>
            <div className="mt-2 text-2xl font-bold font-mono">{roleCounts[role]}</div>
          </div>
        ))}
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#D4DEE1] dark:border-[#274049] flex items-center gap-2 text-xs font-semibold">
          <Users className="w-4 h-4 text-[#0E5A61]" />
          {bn ? `নিবন্ধিত ব্যবহারকারী (${localUsers.length + (localAuthInfo ? 1 : 0)})` : `Registered Users (${localUsers.length + (localAuthInfo ? 1 : 0)})`}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] text-[#526B73]">
              <tr>
                <th className="text-left px-3.5 py-2.5">{bn ? 'নাম ও ইউজারনেম' : 'Name & Username'}</th>
                <th className="text-left px-3.5 py-2.5">{bn ? 'রোল' : 'Role'}</th>
                <th className="text-left px-3.5 py-2.5">{bn ? 'যোগাযোগ' : 'Contact'}</th>
                <th className="text-left px-3.5 py-2.5">{bn ? 'অবস্থা' : 'Status'}</th>
                <th className="text-left px-3.5 py-2.5">{bn ? 'আপডেট' : 'Updated'}</th>
                <th className="text-right px-3.5 py-2.5">{bn ? 'অ্যাকশন' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
              {localAuthInfo && (
                <tr className="bg-[#E6F1F2]/30 dark:bg-[#1B2E35]/40">
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold">{localAuthInfo.adminName}</div>
                    <div className="font-mono text-[10px] text-[#526B73]">@{localAuthInfo.adminUsername} (Primary)</div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${ROLE_META.admin.badgeCls}`}>
                      {bn ? ROLE_META.admin.labelBn : ROLE_META.admin.label}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-[#526B73]">—</td>
                  <td className="px-3.5 py-2.5">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {bn ? 'সক্রিয়' : 'Active'}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[10px] text-[#526B73]">
                    {new Date(localAuthInfo.updatedAt).toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-[10px] text-[#526B73]">
                    {bn ? 'প্রধান অ্যাডমিন (সেটিংস থেকে পরিবর্তন)' : 'Primary (Edit in Settings)'}
                  </td>
                </tr>
              )}
              {localUsers.map((u) => {
                const linked = u.studentId ? studentById.get(u.studentId) : undefined;
                return (
                <tr key={u.id}>
                  <td className="px-3.5 py-2.5">
                    <div className="font-medium">{u.fullName}</div>
                    <div className="font-mono text-[10px] text-[#526B73]">@{u.username}</div>
                    {linked && (
                      <div className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                        {bn ? 'সংযুক্ত:' : 'Linked:'} {linked.name} ({linked.className}-{linked.section}, #{linked.roll})
                      </div>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <select
                      value={u.role}
                      onChange={(e) => handleChangeRole(u, e.target.value as LocalUserRole)}
                      aria-label={`Change role for ${u.username}`}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border border-transparent focus:border-[#0E5A61] cursor-pointer ${ROLE_META[u.role].badgeCls}`}
                    >
                      {ALL_ROLES.map((r) => (
                        <option key={r} value={r} className="bg-white dark:bg-[#15242A] text-[#16313A] dark:text-[#E8F0F2]">
                          {bn ? ROLE_META[r].labelBn : ROLE_META[r].label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3.5 py-2.5 text-[#526B73]">
                    <div>{u.phone || '—'}</div>
                    {u.email && <div className="text-[10px]">{u.email}</div>}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${u.active ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                      {u.active ? (bn ? 'সক্রিয়' : 'Active') : (bn ? 'নিষ্ক্রিয়' : 'Disabled')}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[10px] text-[#526B73]">
                    {new Date(u.updatedAt).toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    <button
                      onClick={() => {
                        setResetTarget(u);
                        setNewPassword('');
                      }}
                      className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8]"
                      title={bn ? 'পাসওয়ার্ড রিসেট' : 'Reset password'}
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleToggleActive(u)}
                      className="p-1.5 rounded hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]"
                      title={u.active ? 'Disable user' : 'Enable user'}
                    >
                      {u.active ? <UserX className="w-4 h-4 text-amber-600" /> : <UserCheck className="w-4 h-4 text-emerald-600" />}
                    </button>
                    <button
                      onClick={() => handleDelete(u)}
                      className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                      title={bn ? 'মুছে ফেলুন' : 'Delete user'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
                );
              })}
              {!localAuthInfo && localUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#526B73]">
                    {bn ? 'এখনো কোনো ব্যবহারকারী তৈরি করা হয়নি।' : 'No local users created yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Activity & Session Log */}
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#0E5A61]" />
          {bn ? 'অ্যাক্টিভিটি ও সেশন লগ' : 'Activity & Session Log'}
        </h3>
        {auditEvents.length === 0 ? (
          <p className="text-xs text-[#526B73] py-6 text-center">
            {bn ? 'কোনো অ্যাক্টিভিটি লগ নেই।' : 'No activity events logged yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E] max-h-80 overflow-y-auto">
            {auditEvents.slice(0, 25).map((ev) => (
              <div key={ev.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="inline-block mr-2 px-1.5 py-0.5 rounded bg-[#F4F7F8] dark:bg-[#1B2E35] font-mono text-[10px] uppercase">
                    {ev.entityType}
                  </span>
                  <span className="font-medium">{ev.summary}</span>
                </div>
                <span className="font-mono text-[10px] text-[#526B73] shrink-0">
                  {ev.actor} · {new Date(ev.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <form onSubmit={handleCreateUser} className="w-full max-w-md bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 space-y-3 text-xs shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{bn ? 'নতুন ব্যবহারকারী তৈরি করুন' : 'Create Staff / Admin User'}</h3>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div>
              <label className="block font-medium text-[#526B73] mb-1">{bn ? 'পূর্ণ নাম *' : 'Full Name *'}</label>
              <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'ইউজারনেম *' : 'Username *'}</label>
                <input required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'রোল' : 'Role'}</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as LocalUserRole })}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                >
                  <option value="teacher">{bn ? 'শিক্ষক (Teacher)' : 'Teacher'}</option>
                  <option value="student">{bn ? 'শিক্ষার্থী (Student)' : 'Student'}</option>
                  <option value="accountant">{bn ? 'হিসাবরক্ষক (Accountant)' : 'Accountant'}</option>
                  <option value="admin">{bn ? 'অ্যাডমিন (Admin)' : 'Admin'}</option>
                  <option value="viewer">{bn ? 'পর্যবেক্ষক (Viewer)' : 'Viewer'}</option>
                </select>
              </div>
            </div>
            {form.role === 'student' && (
              <div>
                <label className="block font-medium text-[#526B73] mb-1">
                  {bn ? 'শিক্ষার্থী প্রোফাইল সংযুক্ত করুন (ঐচ্ছিক)' : 'Link Student Record (Optional)'}
                </label>
                <select
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                >
                  <option value="">{bn ? '— পরে সংযুক্ত করুন —' : '— Select student later —'}</option>
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — Class {s.className}-{s.section}, Roll {s.roll} ({s.academicYear})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মোবাইল' : 'Phone'}</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'ইমেইল' : 'Email'}</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#526B73] mb-1">{bn ? 'প্রাথমিক পাসওয়ার্ড (ন্যূনতম ৬ অক্ষর) *' : 'Initial Password (min 6 chars) *'}</label>
              <input required type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049]">{bn ? 'বাতিল' : 'Cancel'}</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white font-medium">{bn ? 'তৈরি করুন' : 'Create User'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Password Reset Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <form onSubmit={handleResetPassword} className="w-full max-w-sm bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 space-y-3 text-xs shadow-xl animate-modal-slide-in">
            <h3 className="text-base font-semibold">
              {bn ? `পাসওয়ার্ড রিসেট: @${resetTarget.username}` : `Reset Password: @${resetTarget.username}`}
            </h3>
            <input
              required
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={bn ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'New password (min 6 chars)'}
              className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049]">{bn ? 'বাতিল' : 'Cancel'}</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#0E5A61] text-white font-medium">{bn ? 'আপডেট করুন' : 'Reset'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
