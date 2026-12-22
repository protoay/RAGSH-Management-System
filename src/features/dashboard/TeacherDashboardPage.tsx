/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  CalendarCheck2,
  CalendarClock,
  ClipboardEdit,
  FileSpreadsheet,
  LayoutGrid,
  Printer,
  Table2,
  Users,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { toBanglaDigits } from '../../domain/utils';

export const TeacherDashboardPage: React.FC = () => {
  const { currentUser, students, subjects, attendance, timetable, notices, settings } = useApp();
  const bn = settings.language === 'bn';
  const fmtNum = (n: number | string) => (bn ? toBanglaDigits(String(n)) : String(n));

  const activeStudents = useMemo(
    () => students.filter((s) => !s.deletedAt && s.status === 'active' && s.academicYear === settings.academicYear),
    [students, settings.academicYear]
  );

  const attendanceSummary = useMemo(() => {
    const records = attendance.filter((r) => r.academicYear === settings.academicYear);
    const attended = records.filter((r) => r.status === 'present' || r.status === 'late').length;
    const rate = records.length > 0 ? Math.round((attended / records.length) * 1000) / 10 : null;
    return { total: records.length, rate };
  }, [attendance, settings.academicYear]);

  const activeSubjectsCount = useMemo(
    () => subjects.filter((s) => !s.deletedAt).length,
    [subjects]
  );

  const actions = [
    {
      label: bn ? 'দৈনিক হাজিরা' : 'Daily Attendance',
      desc: bn ? 'শ্রেণিভিত্তিক উপস্থিতি গ্রহণ করুন' : 'Take class-wise attendance',
      to: '/attendance',
      icon: CalendarCheck2,
      tone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    },
    {
      label: bn ? 'নম্বর এন্ট্রি' : 'Marks Entry',
      desc: bn ? 'পরীক্ষার নম্বর যোগ বা আপডেট করুন' : 'Enter or update exam marks',
      to: '/marks-entry',
      icon: ClipboardEdit,
      tone: 'bg-[#0E5A61]/10 text-[#0E5A61] dark:text-[#7CD0D8]',
    },
    {
      label: bn ? 'মার্কস ম্যাট্রিক্স' : 'Marks Matrix',
      desc: bn ? 'সকল বিষয়ের একত্রে নম্বর দেখুন' : 'Spreadsheet marks overview',
      to: '/marks-matrix',
      icon: Table2,
      tone: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
    },
    {
      label: bn ? 'ফলাফল ও মার্কশিট' : 'Results & Marksheets',
      desc: bn ? 'ট্যাবুলেশন ও মেধাতালিকা' : 'Tabulation & merit list',
      to: '/results',
      icon: FileSpreadsheet,
      tone: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400',
    },
    {
      label: bn ? 'ডকুমেন্টস ও প্রিন্ট' : 'Documents & Print',
      desc: bn ? 'প্রবেশপত্র, আসন বিন্যাস ও প্রশংসাপত্র' : 'Admit cards, seat plans & IDs',
      to: '/documents',
      icon: Printer,
      tone: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    },
    {
      label: bn ? 'সিট ম্যাপ' : 'Seat Map',
      desc: bn ? 'কক্ষ ও বেঞ্চ অনুযায়ী আসন বিন্যাস' : 'Exam room seating layout',
      to: '/seat-map',
      icon: LayoutGrid,
      tone: 'bg-teal-500/10 text-teal-700 dark:text-teal-400',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0A4349] to-[#0E5A61] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
            {bn ? 'শিক্ষক ড্যাশবোর্ড' : 'Teacher Dashboard'}
          </p>
          <h2 className="text-xl font-bold mt-0.5">
            {currentUser?.fullName || currentUser?.username}
          </h2>
          <p className="text-xs text-white/80 mt-1">
            {bn
              ? `শিক্ষাবর্ষ ${toBanglaDigits(settings.academicYear)} · ${toBanglaDigits(settings.classes.length)}টি শ্রেণি`
              : `Academic Year ${settings.academicYear} · ${settings.classes.length} active class(es)`}
          </p>
        </div>
        <Link
          to="/marks-entry"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E0A22A] hover:bg-[#c98f22] text-[#062C30] text-xs font-bold transition"
        >
          <ClipboardEdit className="w-4 h-4" />
          {bn ? 'নম্বর এন্ট্রি শুরু করুন' : 'Open Marks Entry'}
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#526B73]">
            <span>{bn ? 'মোট সক্রিয় শিক্ষার্থী' : 'Active Students'}</span>
            <Users className="w-4 h-4 text-[#0E5A61] dark:text-[#7CD0D8]" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-[#0E5A61] dark:text-[#7CD0D8]">
            {fmtNum(activeStudents.length)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#526B73]">
            <span>{bn ? 'মোট বিষয়' : 'Active Subjects'}</span>
            <BookOpen className="w-4 h-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-sky-700 dark:text-sky-400">
            {fmtNum(activeSubjectsCount)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#526B73]">
            <span>{bn ? 'গড় উপস্থিতির হার' : 'Overall Attendance'}</span>
            <CalendarCheck2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
            {attendanceSummary.rate !== null ? `${fmtNum(attendanceSummary.rate.toFixed(1))}%` : '—'}
          </p>
          <p className="text-[11px] text-[#526B73] mt-0.5">
            {bn ? `${toBanglaDigits(attendanceSummary.total)}টি হাজিরা রেকর্ড` : `${attendanceSummary.total} record(s)`}
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {actions.map((act) => {
          const Icon = act.icon;
          return (
            <Link
              key={act.to}
              to={act.to}
              className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] hover:border-[#0E5A61]/60 rounded-xl p-4 flex items-start gap-3 transition"
            >
              <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${act.tone}`}>
                <Icon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{act.label}</p>
                <p className="text-xs text-[#526B73] dark:text-[#99B0B8] mt-0.5">{act.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Timetable & Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#0E5A61]" />
            {bn ? 'ক্লাস রুটিন' : 'Class Timetable'}
          </h3>
          {timetable.length === 0 ? (
            <p className="text-xs text-[#526B73] py-6 text-center">
              {bn ? 'এখনো কোনো রুটিন যোগ করা হয়নি।' : 'No timetable periods scheduled yet.'}
            </p>
          ) : (
            <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E] text-xs max-h-64 overflow-y-auto">
              {timetable.slice(0, 10).map((row) => (
                <div key={row.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {row.subject} · {row.className}-{row.section}
                    </p>
                    <p className="text-[11px] text-[#526B73]">
                      {row.day} · P{row.period} ({row.time})
                    </p>
                  </div>
                  <span className="text-[11px] text-[#526B73]">{row.teacher || '—'}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0E5A61]" />
            {bn ? 'সর্বশেষ নোটিশ' : 'Latest Notices'}
          </h3>
          {notices.length === 0 ? (
            <p className="text-xs text-[#526B73] py-6 text-center">
              {bn ? 'কোনো নোটিশ প্রকাশিত হয়নি।' : 'No notices posted yet.'}
            </p>
          ) : (
            <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E] text-xs">
              {notices.slice(0, 6).map((n) => (
                <div key={n.id} className="py-2">
                  <p className="font-semibold">{n.title}</p>
                  {n.body && <p className="text-[11px] text-[#526B73] mt-0.5 line-clamp-2">{n.body}</p>}
                  <p className="text-[10px] font-mono text-[#526B73] mt-0.5">{n.date}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
