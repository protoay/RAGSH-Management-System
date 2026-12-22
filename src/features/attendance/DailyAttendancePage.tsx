import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCheck,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Save,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { AttendanceRecord, Student } from '../../domain/types';
import { schoolRepo } from '../../data/repositories/SchoolRepository';
import { downloadExcelSheet } from '../../domain/export';
import {
  compareRoll,
  downloadTextFile,
  escapeCsvCell,
  generateId,
  nowIso,
  toBanglaDigits,
} from '../../domain/utils';

type DailyStatus = 'present' | 'absent' | 'leave';

export const DailyAttendancePage: React.FC = () => {
  const { settings, students, attendance, refreshAll, toast, currentActor } = useApp();
  const isBn = settings.language === 'bn';

  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [className, setClassName] = useState(settings.classes[0] ?? '6');
  const [section, setSection] = useState(settings.sections[0] ?? 'A');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [loadedRoster, setLoadedRoster] = useState<Student[]>([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [draftStatus, setDraftStatus] = useState<Record<string, DailyStatus>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const loadStudents = () => {
    const roster = students
      .filter(
        (s) =>
          !s.deletedAt &&
          s.status === 'active' &&
          s.academicYear === academicYear &&
          s.className === className &&
          (section === 'ALL' || s.section === section)
      )
      .sort((a, b) => a.section.localeCompare(b.section) || compareRoll(a.roll, b.roll));

    const existingByStudent = new Map<string, AttendanceRecord>();
    for (const r of attendance) {
      if (r.date === date) {
        existingByStudent.set(r.studentId, r);
      }
    }

    const nextStatus: Record<string, DailyStatus> = {};
    const nextNotes: Record<string, string> = {};
    for (const s of roster) {
      const prev = existingByStudent.get(s.id);
      if (prev) {
        nextStatus[s.id] = prev.status === 'absent' ? 'absent' : prev.status === 'leave' ? 'leave' : 'present';
        nextNotes[s.id] = prev.note || '';
      } else {
        nextStatus[s.id] = 'present';
        nextNotes[s.id] = '';
      }
    }

    setLoadedRoster(roster);
    setDraftStatus(nextStatus);
    setDraftNotes(nextNotes);
    setLoadedKey(`${academicYear}|${className}|${section}|${date}`);

    if (roster.length === 0) {
      toast('info', isBn ? 'এই শ্রেণি/শাখায় কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।' : 'No active students found for this selection.');
    } else {
      toast('success', isBn ? `${toBanglaDigits(roster.length)} জন শিক্ষার্থী লোড হয়েছে।` : `Loaded ${roster.length} student(s).`);
    }
  };

  const setAll = (status: DailyStatus) => {
    const next: Record<string, DailyStatus> = {};
    for (const s of loadedRoster) {
      next[s.id] = status;
    }
    setDraftStatus(next);
  };

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const s of loadedRoster) {
      const st = draftStatus[s.id] ?? 'present';
      if (st === 'present') present++;
      else if (st === 'absent') absent++;
      else if (st === 'leave') leave++;
    }
    const total = loadedRoster.length;
    const rate = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;
    return { total, present, absent, leave, rate };
  }, [loadedRoster, draftStatus]);

  const handleSave = async () => {
    if (loadedRoster.length === 0) {
      toast('error', isBn ? 'প্রথমে শিক্ষার্থী লোড করুন।' : 'Load students first before saving.');
      return;
    }
    setSaving(true);
    try {
      const ts = nowIso();
      const records: AttendanceRecord[] = loadedRoster.map((s) => ({
        id: generateId(),
        studentId: s.id,
        academicYear,
        date,
        status: draftStatus[s.id] ?? 'present',
        note: (draftNotes[s.id] || '').trim() || undefined,
        updatedAt: ts,
      }));
      const count = await schoolRepo.saveAttendanceBatch(records, currentActor);
      await refreshAll();
      toast(
        'success',
        isBn
          ? `${toBanglaDigits(count)} জন শিক্ষার্থীর হাজিরা (${date}) সংরক্ষিত হয়েছে।`
          : `Saved daily attendance for ${count} student(s) on ${date}.`
      );
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    if (!loadedRoster.length) return;
    const headers = ['Date', 'Class', 'Section', 'Roll', 'Student Name', 'Status', 'Note'];
    const lines = [
      headers.join(','),
      ...loadedRoster.map((s) =>
        [date, s.className, s.section, s.roll, s.name, draftStatus[s.id] ?? 'present', draftNotes[s.id] ?? '']
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    downloadTextFile(`attendance-${className}-${section}-${date}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
  };

  const exportExcel = () => {
    if (!loadedRoster.length) return;
    const headers = ['Date', 'Class', 'Section', 'Roll', 'Student Name', 'Status', 'Note'];
    const rows = loadedRoster.map((s) => [
      date,
      s.className,
      s.section,
      s.roll,
      s.name,
      draftStatus[s.id] ?? 'present',
      draftNotes[s.id] ?? '',
    ]);
    downloadExcelSheet(
      `attendance-${className}-${section}-${date}.xls`,
      `Attendance ${className}-${section} ${date}`,
      headers,
      rows
    );
  };

  const isStale = Boolean(loadedKey && loadedKey !== `${academicYear}|${className}|${section}|${date}`);

  return (
    <div className="space-y-5">
      {/* Filter & Load Toolbar */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">
              {isBn ? 'শিক্ষাবর্ষ' : 'Academic Year'}
            </label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-24 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{isBn ? 'শ্রেণি' : 'Class'}</label>
            <select
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
            >
              {settings.classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{isBn ? 'শাখা' : 'Section'}</label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
            >
              <option value="ALL">{isBn ? 'সব শাখা' : 'All'}</option>
              {settings.sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{isBn ? 'তারিখ' : 'Date'}</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums"
            />
          </div>
          <button
            type="button"
            onClick={loadStudents}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]"
          >
            <RefreshCw className="w-4 h-4" />
            {isBn ? 'শিক্ষার্থী লোড করুন' : 'Load Students'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={loadedRoster.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={exportExcel}
            disabled={loadedRoster.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] disabled:opacity-40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={loadedRoster.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] disabled:opacity-40"
          >
            <Printer className="w-3.5 h-3.5" />
            {isBn ? 'প্রিন্ট / রিপোর্ট' : 'Print / Report'}
          </button>
        </div>
      </div>

      {isStale && (
        <div className="no-print rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-4 py-2 text-xs text-amber-800 dark:text-amber-200">
          {isBn
            ? 'ফিল্টার পরিবর্তিত হয়েছে। হালনাগাদ তালিকা দেখতে পুনরায় "শিক্ষার্থী লোড করুন" বাটনে ক্লিক করুন।'
            : 'Selection changed. Click "Load Students" to refresh the roster for the selected class/date.'}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-3.5">
          <div className="text-[11px] text-[#526B73]">{isBn ? 'মোট শিক্ষার্থী' : 'Total Loaded'}</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-0.5">
            {isBn ? toBanglaDigits(summary.total) : summary.total}
          </div>
        </div>
        <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3.5">
          <div className="text-[11px] text-emerald-700 dark:text-emerald-300">{isBn ? 'উপস্থিত' : 'Present'}</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
            {isBn ? toBanglaDigits(summary.present) : summary.present}
          </div>
        </div>
        <div className="bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl p-3.5">
          <div className="text-[11px] text-rose-700 dark:text-rose-300">{isBn ? 'অনুপস্থিত' : 'Absent'}</div>
          <div className="text-xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300 mt-0.5">
            {isBn ? toBanglaDigits(summary.absent) : summary.absent}
          </div>
        </div>
        <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3.5">
          <div className="text-[11px] text-amber-700 dark:text-amber-300">{isBn ? 'ছুটি' : 'Leave'}</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300 mt-0.5">
            {isBn ? toBanglaDigits(summary.leave) : summary.leave}
          </div>
        </div>
        <div className="bg-[#E6F1F2] dark:bg-[#1B2E35] border border-[#0E5A61]/30 rounded-xl p-3.5">
          <div className="text-[11px] text-[#0E5A61] dark:text-[#7CD0D8]">{isBn ? 'উপস্থিতির হার' : 'Rate'}</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0E5A61] dark:text-[#7CD0D8] mt-0.5">
            {summary.rate}%
          </div>
        </div>
      </div>

      {/* Printable Header */}
      <div className="print-only text-center mb-3 pb-2 border-b border-black">
        <h2 className="text-lg font-bold">{settings.schoolNameBn || settings.schoolName}</h2>
        <p className="text-xs">{settings.address}</p>
        <p className="text-sm font-bold mt-1">
          {isBn ? 'দৈনিক হাজিরা প্রতিবেদন' : 'Daily Attendance Report'} — {academicYear} · {isBn ? 'শ্রেণি' : 'Class'}: {className} · {isBn ? 'শাখা' : 'Section'}: {section} · {isBn ? 'তারিখ' : 'Date'}: {date}
        </p>
        <p className="text-xs mt-0.5">
          Total: {summary.total} | Present: {summary.present} | Absent: {summary.absent} | Leave: {summary.leave} | Rate: {summary.rate}%
        </p>
      </div>

      {/* Bulk Action Bar & Attendance Roster */}
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl overflow-hidden">
        {loadedRoster.length > 0 && (
          <div className="no-print px-4 py-3 bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAll('present')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {isBn ? 'সবাই উপস্থিত' : 'All Present'}
              </button>
              <button
                type="button"
                onClick={() => setAll('absent')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium"
              >
                <XCircle className="w-3.5 h-3.5" />
                {isBn ? 'সবাই অনুপস্থিত' : 'All Absent'}
              </button>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E5A61] hover:bg-[#0A4349] text-white text-xs font-semibold disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'হাজিরা সংরক্ষণ করুন' : 'Save Attendance'}
            </button>
          </div>
        )}

        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-xs text-[#526B73]">
              <tr>
                <th className="text-right px-3 py-2.5 font-semibold w-16">{isBn ? 'রোল' : 'Roll'}</th>
                <th className="text-left px-3 py-2.5 font-semibold">{isBn ? 'শাখা' : 'Sec'}</th>
                <th className="text-left px-3 py-2.5 font-semibold">{isBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}</th>
                <th className="text-left px-3 py-2.5 font-semibold">{isBn ? 'অবস্থা (উপস্থিত / অনুপস্থিত / ছুটি)' : 'Status'}</th>
                <th className="text-left px-3 py-2.5 font-semibold">{isBn ? 'মন্তব্য' : 'Note'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
              {loadedRoster.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-14 text-center text-sm text-[#526B73]">
                    <CalendarCheck2 className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    {isBn
                      ? 'শ্রেণি, শাখা ও তারিখ নির্বাচন করে "শিক্ষার্থী লোড করুন" বাটনে ক্লিক করুন।'
                      : 'Select class, section, and date, then click "Load Students" to take daily attendance.'}
                  </td>
                </tr>
              ) : (
                loadedRoster.map((s) => {
                  const st = draftStatus[s.id] ?? 'present';
                  return (
                    <tr key={s.id} className="hover:bg-[#F4F7F8]/60 dark:hover:bg-[#1B2E35]/40">
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">
                        {isBn ? toBanglaDigits(s.roll) : s.roll}
                      </td>
                      <td className="px-3 py-2 text-xs font-mono text-[#526B73]">{s.section}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium">{s.name}</div>
                        {s.mobile && <div className="text-[10px] font-mono text-[#526B73] no-print">{s.mobile}</div>}
                      </td>
                      <td className="px-3 py-2">
                        <div className="no-print inline-flex rounded-lg border border-[#D4DEE1] dark:border-[#274049] overflow-hidden text-xs">
                          <button
                            type="button"
                            onClick={() => setDraftStatus((prev) => ({ ...prev, [s.id]: 'present' }))}
                            className={`px-3 py-1.5 font-medium transition ${
                              st === 'present'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white dark:bg-[#0F1A1E] text-[#526B73] hover:bg-emerald-50'
                            }`}
                          >
                            {isBn ? 'উপস্থিত' : 'Present'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDraftStatus((prev) => ({ ...prev, [s.id]: 'absent' }))}
                            className={`px-3 py-1.5 font-medium border-x border-[#D4DEE1] dark:border-[#274049] transition ${
                              st === 'absent'
                                ? 'bg-rose-600 text-white'
                                : 'bg-white dark:bg-[#0F1A1E] text-[#526B73] hover:bg-rose-50'
                            }`}
                          >
                            {isBn ? 'অনুপস্থিত' : 'Absent'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDraftStatus((prev) => ({ ...prev, [s.id]: 'leave' }))}
                            className={`px-3 py-1.5 font-medium transition ${
                              st === 'leave'
                                ? 'bg-amber-500 text-white'
                                : 'bg-white dark:bg-[#0F1A1E] text-[#526B73] hover:bg-amber-50'
                            }`}
                          >
                            {isBn ? 'ছুটি' : 'Leave'}
                          </button>
                        </div>
                        <span className="print-only font-bold uppercase text-xs">{st}</span>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={draftNotes[s.id] ?? ''}
                          onChange={(e) => setDraftNotes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                          placeholder={isBn ? 'ঐচ্ছিক নোট...' : 'Optional note...'}
                          className="no-print w-full max-w-[200px] rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1 text-xs"
                        />
                        <span className="print-only text-xs">{draftNotes[s.id] || '—'}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Print Footer Signatures */}
      <div className="print-only grid grid-cols-2 gap-16 pt-12 text-center text-xs font-semibold">
        <div className="border-t border-black pt-1">{isBn ? 'শ্রেণি শিক্ষকের স্বাক্ষর' : 'Class Teacher Signature'}</div>
        <div className="border-t border-black pt-1">{settings.headTeacherTitle || (isBn ? 'প্রধান শিক্ষকের স্বাক্ষর' : 'Head Teacher Signature')}</div>
      </div>
    </div>
  );
};
