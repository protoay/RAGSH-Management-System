/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Banknote,
  Bell,
  CalendarCheck2,
  ExternalLink,
  GraduationCap,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { calculateStudentResult } from '../../domain/calculations';
import { formatCurrency } from '../../domain/finance';
import { toBanglaDigits } from '../../domain/utils';

export const StudentDashboardPage: React.FC = () => {
  const { currentUser, students, subjects, allMarks, attendance, fees, notices, settings } = useApp();
  const bn = settings.language === 'bn';
  const currency = settings.currencySymbol || '৳';
  const fmtMoney = (n: number) => formatCurrency(n, currency, bn);
  const fmtNum = (n: number | string) => (bn ? toBanglaDigits(String(n)) : String(n));

  const linkedStudent = useMemo(() => {
    if (!currentUser?.studentId) return null;
    return students.find((s) => !s.deletedAt && s.id === currentUser.studentId) ?? null;
  }, [students, currentUser]);

  const myAttendance = useMemo(() => {
    if (!linkedStudent) return { records: [], attended: 0, total: 0, rate: null as number | null };
    const records = attendance
      .filter((r) => r.studentId === linkedStudent.id && r.academicYear === settings.academicYear)
      .sort((a, b) => b.date.localeCompare(a.date));
    const attended = records.filter((r) => r.status === 'present' || r.status === 'late').length;
    const total = records.length;
    const rate = total > 0 ? Math.round((attended / total) * 1000) / 10 : null;
    return { records, attended, total, rate };
  }, [attendance, linkedStudent, settings.academicYear]);

  const myFees = useMemo(() => {
    if (!linkedStudent) return { records: [], totalPaid: 0, totalDue: 0 };
    const records = fees
      .filter((f) => !f.deletedAt && f.studentId === linkedStudent.id && f.academicYear === settings.academicYear)
      .sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));
    const totalPaid = records.reduce((sum, f) => sum + (Number(f.amountPaid) || 0), 0);
    const totalDue = records.reduce(
      (sum, f) => sum + Math.max(0, (Number(f.amountDue) || 0) - (Number(f.amountPaid) || 0)),
      0
    );
    return { records, totalPaid, totalDue };
  }, [fees, linkedStudent, settings.academicYear]);

  const myExamResults = useMemo(() => {
    if (!linkedStudent) return [];
    const classSubjects = subjects.filter(
      (sub) => !sub.deletedAt && sub.className === linkedStudent.className
    );
    return settings.exams
      .map((exam) => {
        const studentMarks = allMarks.filter(
          (m) =>
            m.studentId === linkedStudent.id &&
            m.academicYear === settings.academicYear &&
            m.examId === exam.id
        );
        if (studentMarks.length === 0) return null;
        const result = calculateStudentResult(
          linkedStudent,
          exam.id,
          classSubjects,
          studentMarks,
          settings.monthlyCaEnabled,
          settings.gradingPolicy
        );
        return {
          examId: exam.id,
          examName: bn ? exam.nameBn || exam.name : exam.name,
          gpa: result.gpa,
          grade: result.letterGrade,
          totalObtained: result.totalMarks,
          totalFull: result.fullMarks,
          passed: result.status === 'Passed',
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [
    linkedStudent,
    subjects,
    allMarks,
    settings.academicYear,
    settings.exams,
    settings.monthlyCaEnabled,
    settings.gradingPolicy,
    bn,
  ]);

  const latestResult = myExamResults.length > 0 ? myExamResults[myExamResults.length - 1] : null;

  return (
    <div className="space-y-5">
      {/* Student Profile Header */}
      <div className="bg-gradient-to-r from-[#0A4349] to-[#0E5A61] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <GraduationCap className="w-7 h-7 text-[#F4C45D]" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
              {bn ? 'শিক্ষার্থী ড্যাশবোর্ড' : 'Student Dashboard'}
            </p>
            <h2 className="text-xl font-bold truncate">
              {linkedStudent ? linkedStudent.name : currentUser?.fullName || currentUser?.username}
            </h2>
            {linkedStudent ? (
              <p className="text-xs text-white/85 mt-0.5 font-mono">
                {bn
                  ? `শ্রেণি ${toBanglaDigits(linkedStudent.className)}-${linkedStudent.section} · রোল ${toBanglaDigits(linkedStudent.roll)} · শিক্ষাবর্ষ ${toBanglaDigits(settings.academicYear)}`
                  : `Class ${linkedStudent.className}-${linkedStudent.section} · Roll ${linkedStudent.roll} · Year ${settings.academicYear}`}
              </p>
            ) : (
              <p className="text-xs text-[#F4C45D] mt-0.5">
                {bn
                  ? 'আপনার অ্যাকাউন্টে এখনো কোনো শিক্ষার্থী প্রোফাইল সংযুক্ত করা হয়নি।'
                  : 'No student profile is linked to this login yet.'}
              </p>
            )}
          </div>
        </div>
        <Link
          to="/public-result"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold transition"
        >
          {bn ? 'ফলাফল অনুসন্ধান' : 'Public Result Lookup'}
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {!linkedStudent ? (
        <div className="bg-white dark:bg-[#15242A] border border-amber-300 dark:border-amber-700/70 rounded-xl p-6 text-sm text-[#526B73] dark:text-[#99B0B8] space-y-2">
          <p className="font-semibold text-[#16313A] dark:text-[#E8F0F2]">
            {bn ? 'প্রোফাইল সংযোগ প্রয়োজন' : 'Student Record Link Required'}
          </p>
          <p>
            {bn
              ? 'ব্যক্তিগত হাজিরা, ফি ও পরীক্ষার ফলাফল দেখতে অ্যাডমিনকে User Management থেকে আপনার অ্যাকাউন্টটি আপনার রোল/শিক্ষার্থী প্রোফাইলের সাথে সংযুক্ত করতে বলুন।'
              : 'Ask your school administrator to link this user account to your student record under User Management to view personal attendance, fee history, and exam results.'}
          </p>
        </div>
      ) : (
        <>
          {/* Personal KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[#526B73]">
                <span>{bn ? 'উপস্থিতির হার' : 'Attendance Rate'}</span>
                <CalendarCheck2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
                {myAttendance.rate !== null ? `${fmtNum(myAttendance.rate.toFixed(1))}%` : '—'}
              </p>
              <p className="text-[11px] text-[#526B73] mt-0.5">
                {bn
                  ? `${toBanglaDigits(myAttendance.attended)} / ${toBanglaDigits(myAttendance.total)} দিন`
                  : `${myAttendance.attended} / ${myAttendance.total} day(s)`}
              </p>
            </div>

            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[#526B73]">
                <span>{bn ? 'সর্বশেষ জিপিএ' : 'Latest GPA'}</span>
                <Award className="w-4 h-4 text-[#0E5A61] dark:text-[#7CD0D8]" />
              </div>
              <p className="mt-2 text-2xl font-bold font-mono text-[#0E5A61] dark:text-[#7CD0D8]">
                {latestResult ? fmtNum(latestResult.gpa.toFixed(2)) : '—'}
              </p>
              <p className="text-[11px] text-[#526B73] mt-0.5">
                {latestResult ? `${latestResult.examName} · ${latestResult.grade}` : bn ? 'ফলাফল প্রকাশিত হয়নি' : 'No marks yet'}
              </p>
            </div>

            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[#526B73]">
                <span>{bn ? 'পরিশোধিত ফি' : 'Fees Paid'}</span>
                <UserCheck className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
                {fmtMoney(myFees.totalPaid)}
              </p>
              <p className="text-[11px] text-[#526B73] mt-0.5">
                {bn ? `${toBanglaDigits(myFees.records.length)}টি রসিদ` : `${myFees.records.length} receipt(s)`}
              </p>
            </div>

            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[#526B73]">
                <span>{bn ? 'বকেয়া ফি' : 'Pending Balance'}</span>
                <Banknote className="w-4 h-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold font-mono text-amber-700 dark:text-amber-400">
                {fmtMoney(myFees.totalDue)}
              </p>
              <p className="text-[11px] text-[#526B73] mt-0.5">
                {bn ? `শিক্ষাবর্ষ ${toBanglaDigits(settings.academicYear)}` : `Year ${settings.academicYear}`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Exam Summary */}
            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <Award className="w-4 h-4 text-[#0E5A61]" />
                {bn ? 'আমার পরীক্ষার ফলাফল' : 'My Exam Results'}
              </h3>
              {myExamResults.length === 0 ? (
                <p className="text-xs text-[#526B73] py-6 text-center">
                  {bn ? 'এখনো কোনো পরীক্ষার নম্বর এন্ট্রি করা হয়নি।' : 'No exam results available yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E] text-xs">
                  {myExamResults.map((ex) => (
                    <div key={ex.examId} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">{ex.examName}</p>
                        <p className="text-[11px] text-[#526B73]">
                          {bn
                            ? `মোট নম্বর: ${toBanglaDigits(ex.totalObtained)} / ${toBanglaDigits(ex.totalFull)}`
                            : `Total: ${ex.totalObtained} / ${ex.totalFull}`}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <div className="font-bold text-[#0E5A61] dark:text-[#7CD0D8]">
                          GPA {fmtNum(ex.gpa.toFixed(2))} ({ex.grade})
                        </div>
                        <span
                          className={`text-[10px] font-semibold ${
                            ex.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {ex.passed ? (bn ? 'উত্তীর্ণ' : 'Passed') : bn ? 'অকৃতকার্য' : 'Failed'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Attendance */}
            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <CalendarCheck2 className="w-4 h-4 text-emerald-600" />
                {bn ? 'সাম্প্রতিক হাজিরা' : 'Recent Attendance'}
              </h3>
              {myAttendance.records.length === 0 ? (
                <p className="text-xs text-[#526B73] py-6 text-center">
                  {bn ? 'এখনো কোনো হাজিরা রেকর্ড নেই।' : 'No attendance records yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E] text-xs max-h-64 overflow-y-auto">
                  {myAttendance.records.slice(0, 12).map((rec) => (
                    <div key={rec.id} className="py-2 flex items-center justify-between gap-2">
                      <span className="font-mono">{rec.date}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          rec.status === 'present'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : rec.status === 'late'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : rec.status === 'leave'
                                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Fee History & Notices */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <Banknote className="w-4 h-4 text-amber-600" />
                {bn ? 'ফি পরিশোধের ইতিহাস' : 'Fee Payment History'}
              </h3>
              {myFees.records.length === 0 ? (
                <p className="text-xs text-[#526B73] py-6 text-center">
                  {bn ? 'কোনো ফি রসিদ পাওয়া যায়নি।' : 'No fee receipts recorded yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E] text-xs max-h-64 overflow-y-auto">
                  {myFees.records.map((f) => (
                    <div key={f.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{f.feeType}</p>
                        <p className="text-[11px] font-mono text-[#526B73]">
                          #{f.receiptNo} · {f.paymentDate}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {fmtMoney(f.amountPaid)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#0E5A61]" />
                {bn ? 'বিদ্যালয়ের নোটিশ' : 'School Notices'}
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
        </>
      )}
    </div>
  );
};
