import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  Plus,
  QrCode,
  Save,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import {
  calculateSubjectResult,
  getSubjectsForClassSection,
  validateMarkAgainstSubject,
} from '../../domain/calculations';
import { ExamScheduleRow, MarkRecord } from '../../domain/types';
import { schoolRepo } from '../../data/repositories/SchoolRepository';
import { compareRoll, generateId, nowIso, parseMarkInput } from '../../domain/utils';
import { t } from '../../domain/i18n';

interface RowDraft {
  id?: string;
  revision: number;
  written: string;
  mcq: string;
  practical: string;
  ca: string;
  absent: boolean;
  dirty: boolean;
}

type MainTab = 'exams' | 'schedule' | 'marks';
type MarksViewMode = 'subject' | 'student';

export const MarksEntryPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    students,
    subjects,
    allMarks,
    activeExamId,
    setActiveExamId,
    refreshAll,
    toast,
    currentActor,
  } = useApp();
  const lang = settings.language;
  const isBn = lang === 'bn';

  const [mainTab, setMainTab] = useState<MainTab>('marks');
  const [viewMode, setViewMode] = useState<MarksViewMode>('subject');

  const [className, setClassName] = useState(settings.classes[0] ?? '6');
  const [section, setSection] = useState(settings.sections[0] ?? 'A');
  const availableSubjects = useMemo(
    () => getSubjectsForClassSection(subjects, className, section),
    [subjects, className, section]
  );
  const [subjectId, setSubjectId] = useState('');

  useEffect(() => {
    if (!availableSubjects.some((s) => s.id === subjectId)) {
      setSubjectId(availableSubjects[0]?.id ?? '');
    }
  }, [availableSubjects, subjectId]);

  const activeSubject = availableSubjects.find((s) => s.id === subjectId) ?? null;

  const roster = useMemo(
    () =>
      students
        .filter(
          (s) =>
            !s.deletedAt &&
            s.status === 'active' &&
            s.academicYear === settings.academicYear &&
            s.className === className &&
            s.section === section
        )
        .sort((a, b) => compareRoll(a.roll, b.roll)),
    [students, settings.academicYear, className, section]
  );

  const [selectedStudentId, setSelectedStudentId] = useState('');
  useEffect(() => {
    if (!roster.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(roster[0]?.id ?? '');
    }
  }, [roster, selectedStudentId]);
  const activeStudent = roster.find((s) => s.id === selectedStudentId) ?? null;

  // Subject-wise drafts keyed by studentId
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  // Student-wise drafts keyed by subjectId
  const [studentDrafts, setStudentDrafts] = useState<Record<string, RowDraft>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const map: Record<string, RowDraft> = {};
    for (const stu of roster) {
      const existing = allMarks.find(
        (m) =>
          m.academicYear === settings.academicYear &&
          m.examId === activeExamId &&
          m.studentId === stu.id &&
          m.subjectId === subjectId
      );
      map[stu.id] = {
        id: existing?.id,
        revision: existing?.revision ?? 0,
        written: existing?.written !== null && existing?.written !== undefined ? String(existing.written) : '',
        mcq: existing?.mcq !== null && existing?.mcq !== undefined ? String(existing.mcq) : '',
        practical: existing?.practical !== null && existing?.practical !== undefined ? String(existing.practical) : '',
        ca: '',
        absent: Boolean(existing?.absent),
        dirty: false,
      };
    }
    setDrafts(map);
  }, [roster, allMarks, settings.academicYear, activeExamId, subjectId]);

  useEffect(() => {
    if (!selectedStudentId) {
      setStudentDrafts({});
      return;
    }
    const map: Record<string, RowDraft> = {};
    for (const sub of availableSubjects) {
      const existing = allMarks.find(
        (m) =>
          m.academicYear === settings.academicYear &&
          m.examId === activeExamId &&
          m.studentId === selectedStudentId &&
          m.subjectId === sub.id
      );
      map[sub.id] = {
        id: existing?.id,
        revision: existing?.revision ?? 0,
        written: existing?.written !== null && existing?.written !== undefined ? String(existing.written) : '',
        mcq: existing?.mcq !== null && existing?.mcq !== undefined ? String(existing.mcq) : '',
        practical: existing?.practical !== null && existing?.practical !== undefined ? String(existing.practical) : '',
        ca: '',
        absent: Boolean(existing?.absent),
        dirty: false,
      };
    }
    setStudentDrafts(map);
  }, [availableSubjects, allMarks, settings.academicYear, activeExamId, selectedStudentId]);

  const updateDraft = (studentId: string, patch: Partial<RowDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], ...patch, dirty: true },
    }));
  };

  const updateStudentDraft = (subId: string, patch: Partial<RowDraft>) => {
    setStudentDrafts((prev) => ({
      ...prev,
      [subId]: { ...prev[subId], ...patch, dirty: true },
    }));
  };

  const dirtyCount =
    viewMode === 'subject'
      ? Object.values(drafts).filter((d) => d.dirty).length
      : Object.values(studentDrafts).filter((d) => d.dirty).length;

  const validationByStudent = useMemo(() => {
    const map: Record<string, string[]> = {};
    if (!activeSubject) return map;
    for (const stu of roster) {
      const d = drafts[stu.id];
      if (!d) continue;
      map[stu.id] = validateMarkAgainstSubject(
        {
          written: parseMarkInput(d.written),
          mcq: parseMarkInput(d.mcq),
          practical: parseMarkInput(d.practical),
          ca: null,
          absent: d.absent,
        },
        activeSubject,
        false
      );
    }
    return map;
  }, [drafts, roster, activeSubject]);

  const validationBySubject = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const sub of availableSubjects) {
      const d = studentDrafts[sub.id];
      if (!d) continue;
      map[sub.id] = validateMarkAgainstSubject(
        {
          written: parseMarkInput(d.written),
          mcq: parseMarkInput(d.mcq),
          practical: parseMarkInput(d.practical),
          ca: null,
          absent: d.absent,
        },
        sub,
        false
      );
    }
    return map;
  }, [studentDrafts, availableSubjects]);

  const totalErrors =
    viewMode === 'subject'
      ? Object.values(validationByStudent).reduce((s, arr) => s + arr.length, 0)
      : Object.values(validationBySubject).reduce((s, arr) => s + arr.length, 0);

  const handleSave = async () => {
    if (totalErrors > 0) {
      toast('error', `Fix ${totalErrors} validation error(s) before saving.`);
      return;
    }

    const toSave: MarkRecord[] = [];
    const ts = nowIso();

    if (viewMode === 'subject') {
      if (!activeSubject) return;
      for (const stu of roster) {
        const d = drafts[stu.id];
        if (!d || !d.dirty) continue;
        toSave.push({
          id: d.id ?? generateId(),
          academicYear: settings.academicYear,
          examId: activeExamId,
          studentId: stu.id,
          subjectId: activeSubject.id,
          written: d.absent ? null : parseMarkInput(d.written),
          mcq: d.absent ? null : parseMarkInput(d.mcq),
          practical: d.absent ? null : parseMarkInput(d.practical),
          ca: null,
          absent: d.absent,
          enteredBy: currentActor,
          enteredAt: ts,
          updatedAt: ts,
          revision: d.revision,
        });
      }
    } else {
      if (!activeStudent) return;
      for (const sub of availableSubjects) {
        const d = studentDrafts[sub.id];
        if (!d || !d.dirty) continue;
        toSave.push({
          id: d.id ?? generateId(),
          academicYear: settings.academicYear,
          examId: activeExamId,
          studentId: activeStudent.id,
          subjectId: sub.id,
          written: d.absent ? null : parseMarkInput(d.written),
          mcq: d.absent ? null : parseMarkInput(d.mcq),
          practical: d.absent ? null : parseMarkInput(d.practical),
          ca: null,
          absent: d.absent,
          enteredBy: currentActor,
          enteredAt: ts,
          updatedAt: ts,
          revision: d.revision,
        });
      }
    }

    if (toSave.length === 0) {
      toast('info', isBn ? 'কোনো অসংরক্ষিত পরিবর্তন নেই।' : 'No unsaved changes.');
      return;
    }

    setSaving(true);
    try {
      const res = await schoolRepo.saveMarks(toSave, currentActor);
      await refreshAll();
      if (res.conflicts.length > 0) {
        toast('warning', `Saved ${res.saved} row(s). ${res.conflicts.length} conflict(s) skipped.`);
      } else {
        toast('success', isBn ? `${res.saved} টি নম্বর সংরক্ষিত হয়েছে।` : `Saved ${res.saved} mark record(s).`);
      }
    } catch (e) {
      toast('error', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  // --- Exams tab publication toggle ---
  const togglePublishExam = async (examId: string) => {
    const key = `${settings.academicYear}__${examId}`;
    const existing = settings.publicationSettingsByYearExam?.[key] ?? {
      enabled: false,
      releaseAt: null,
      showPosition: true,
    };
    const nextEnabled = !existing.enabled;
    await updateSettings({
      ...settings,
      publicationSettingsByYearExam: {
        ...(settings.publicationSettingsByYearExam ?? {}),
        [key]: {
          ...existing,
          enabled: nextEnabled,
          publishedAt: nextEnabled ? nowIso() : existing.publishedAt ?? null,
          publishedBy: nextEnabled ? currentActor : existing.publishedBy ?? null,
        },
      },
    });
    toast(
      'success',
      nextEnabled
        ? isBn
          ? 'পরীক্ষার ফলাফল প্রকাশিত হয়েছে।'
          : 'Exam results published.'
        : isBn
          ? 'পরীক্ষার ফলাফল অপ্রকাশিত (Unpublished) করা হয়েছে।'
          : 'Exam results unpublished.'
    );
  };

  const toggleVerificationQr = async () => {
    const nextVal = !settings.showVerificationQr;
    await updateSettings({
      ...settings,
      showVerificationQr: nextVal,
    });
    toast(
      'success',
      nextVal
        ? isBn
          ? 'প্রিন্টে ভেরিফিকেশন QR কোড সক্রিয় হয়েছে।'
          : 'Verification QR enabled on printouts.'
        : isBn
          ? 'প্রিন্টে ভেরিফিকেশন QR কোড বন্ধ করা হয়েছে।'
          : 'Verification QR hidden on printouts.'
    );
  };

  // --- Schedule tab state ---
  const scheduleKey = `${settings.academicYear}__${activeExamId}__${className}`;
  const [scheduleRows, setScheduleRows] = useState<ExamScheduleRow[]>([]);
  useEffect(() => {
    const existing = settings.examSchedules?.[scheduleKey];
    setScheduleRows(existing ? existing.map((r) => ({ ...r })) : []);
  }, [scheduleKey, settings.examSchedules]);

  const addScheduleRow = () => {
    setScheduleRows((prev) => [
      ...prev,
      { id: generateId(), date: '', day: '', time: '10:00 AM - 01:00 PM', code: '', subject: '', room: '' },
    ]);
  };

  const loadSubjectsIntoSchedule = () => {
    const rows: ExamScheduleRow[] = availableSubjects.map((sub) => ({
      id: generateId(),
      date: '',
      day: '',
      time: '10:00 AM - 01:00 PM',
      code: sub.code || '',
      subject: isBn && sub.nameBn ? sub.nameBn : sub.name,
      room: '',
    }));
    setScheduleRows(rows);
    toast('info', isBn ? 'বিষয়সমূহ রুটিনে যোগ করা হয়েছে। তারিখ বসিয়ে সংরক্ষণ করুন।' : 'Subjects populated. Fill dates and save.');
  };

  const saveSchedule = async () => {
    await updateSettings({
      ...settings,
      examSchedules: {
        ...(settings.examSchedules ?? {}),
        [scheduleKey]: scheduleRows.filter((r) => r.subject.trim() || r.date.trim()),
      },
    });
    toast('success', isBn ? 'পরীক্ষার রুটিন সংরক্ষিত হয়েছে।' : 'Exam schedule saved.');
  };

  return (
    <div className="space-y-5">
      {/* Main Tabs: Exams / Schedule / Marks Input */}
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'exams', label: isBn ? 'পরীক্ষা ও প্রকাশনা' : 'Exams', icon: CheckCircle2 },
              { id: 'schedule', label: isBn ? 'পরীক্ষার রুটিন' : 'Schedule', icon: CalendarDays },
              { id: 'marks', label: isBn ? 'নম্বর এন্ট্রি' : 'Marks Input', icon: ClipboardList },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMainTab(id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                mainTab === id
                  ? 'bg-[#0E5A61] text-white'
                  : 'text-[#526B73] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] text-xs font-medium cursor-pointer">
          <QrCode className="w-3.5 h-3.5 text-[#0E5A61] dark:text-[#7CD0D8]" />
          <input
            type="checkbox"
            checked={Boolean(settings.showVerificationQr)}
            onChange={toggleVerificationQr}
          />
          <span>{isBn ? 'প্রিন্টে ভেরিফিকেশন QR' : 'Verification QR on Printouts'}</span>
        </label>
      </div>

      {/* Policy Banner */}
      <div className="rounded-lg bg-[#E6F1F2] dark:bg-[#1B2E35] border border-[#0E5A61]/25 px-4 py-2 text-xs text-[#0E5A61] dark:text-[#7CD0D8]">
        {isBn
          ? 'পরীক্ষা নীতিমালা: শুধুমাত্র অর্ধবার্ষিক (Half-Yearly) ও বার্ষিক (Annual) পরীক্ষা সক্রিয়। সাধারণ বিষয় ১০০ নম্বর, ৬ষ্ঠ–৮ম আইসিটি ৫০ (CQ 10 + MCQ 15 + Practical 25), এবং ৯ম–১০ম আইসিটি ও বিজ্ঞান ৫০ (MCQ 25 + Practical 25)।'
          : 'Exam Policy: Only Half-Yearly & Annual exams are enabled (no monthly/weekly CA). Standard = 100; Class 6–8 ICT = 50 (CQ 10 + MCQ 15 + Practical 25); Class 9–10 ICT & Science = 50 (MCQ 25 + Practical 25).'}
      </div>

      {/* EXAMS TAB */}
      {mainTab === 'exams' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {settings.exams.map((ex) => {
            const pubKey = `${settings.academicYear}__${ex.id}`;
            const pub = settings.publicationSettingsByYearExam?.[pubKey];
            const isPublished = Boolean(pub?.enabled);
            const markCount = allMarks.filter(
              (m) => m.academicYear === settings.academicYear && m.examId === ex.id
            ).length;
            return (
              <div
                key={ex.id}
                className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold">{isBn ? ex.nameBn || ex.name : ex.name}</h3>
                      <p className="text-xs text-[#526B73] mt-0.5 font-mono">
                        {settings.academicYear} · ID: {ex.id}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        isPublished
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {isPublished ? (isBn ? 'প্রকাশিত' : 'Published') : isBn ? 'অপ্রকাশিত' : 'Unpublished'}
                    </span>
                  </div>
                  <p className="text-xs text-[#526B73] mt-3">
                    {isBn
                      ? `এন্ট্রিকৃত মোট নম্বর রেকর্ড: ${markCount}`
                      : `Entered mark records: ${markCount}`}
                  </p>
                  {pub?.publishedAt && (
                    <p className="text-[11px] text-[#526B73] mt-0.5">
                      {isBn ? 'সর্বশেষ প্রকাশ:' : 'Last published:'} {new Date(pub.publishedAt).toLocaleString()}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E4ECEE] dark:border-[#21363E]">
                  <button
                    type="button"
                    onClick={() => togglePublishExam(ex.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                      isPublished
                        ? 'bg-amber-600 hover:bg-amber-700 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {isPublished
                      ? isBn
                        ? 'অপ্রকাশিত করুন'
                        : 'Unpublish'
                      : isBn
                        ? 'প্রকাশ করুন'
                        : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveExamId(ex.id);
                      setMainTab('schedule');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]"
                  >
                    {isBn ? 'রুটিন সম্পাদনা' : 'Edit Schedule'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveExamId(ex.id);
                      setMainTab('marks');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-[#0E5A61]/40 text-[#0E5A61] dark:text-[#7CD0D8] text-xs font-medium hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35]"
                  >
                    {isBn ? 'নম্বর এন্ট্রি' : 'Enter Marks'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SCHEDULE TAB */}
      {mainTab === 'schedule' && (
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'exam')}</label>
                <select
                  value={activeExamId}
                  onChange={(e) => setActiveExamId(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                >
                  {settings.exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {isBn ? ex.nameBn || ex.name : ex.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'classLabel')}</label>
                <select
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                >
                  {settings.classes.map((c) => (
                    <option key={c} value={c}>
                      Class {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={loadSubjectsIntoSchedule}
                className="px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]"
              >
                {isBn ? 'বিষয় থেকে রুটিন তৈরি' : 'Auto-fill from Subjects'}
              </button>
              <button
                type="button"
                onClick={addScheduleRow}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#0E5A61]/40 text-[#0E5A61] dark:text-[#7CD0D8] text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                {isBn ? 'নতুন সারি' : 'Add Row'}
              </button>
              <button
                type="button"
                onClick={saveSchedule}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E5A61] hover:bg-[#0A4349] text-white text-xs font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                {isBn ? 'রুটিন সংরক্ষণ' : 'Save Schedule'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#D4DEE1] dark:border-[#274049] rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] text-[#526B73]">
                <tr>
                  <th className="text-left px-3 py-2">{isBn ? 'তারিখ' : 'Date'}</th>
                  <th className="text-left px-3 py-2">{isBn ? 'বার' : 'Day'}</th>
                  <th className="text-left px-3 py-2">{isBn ? 'সময়' : 'Time'}</th>
                  <th className="text-left px-3 py-2">{isBn ? 'কোড' : 'Code'}</th>
                  <th className="text-left px-3 py-2">{isBn ? 'বিষয়' : 'Subject'}</th>
                  <th className="text-left px-3 py-2">{isBn ? 'কক্ষ' : 'Room'}</th>
                  <th className="px-2 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                {scheduleRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#526B73]">
                      {isBn
                        ? 'এই শ্রেণির কোনো পরীক্ষার রুটিন এখনো যোগ করা হয়নি। "নতুন সারি" বা "বিষয় থেকে রুটিন তৈরি" চাপুন।'
                        : 'No exam schedule rows yet. Click "Add Row" or "Auto-fill from Subjects".'}
                    </td>
                  </tr>
                ) : (
                  scheduleRows.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="p-1.5">
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) => {
                            const v = e.target.value;
                            setScheduleRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, date: v } : r))
                            );
                          }}
                          className="w-32 rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={row.day}
                          placeholder={isBn ? 'রবিবার' : 'Sun'}
                          onChange={(e) =>
                            setScheduleRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, day: e.target.value } : r))
                            )
                          }
                          className="w-24 rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={row.time}
                          onChange={(e) =>
                            setScheduleRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, time: e.target.value } : r))
                            )
                          }
                          className="w-36 rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={row.code}
                          placeholder="101"
                          onChange={(e) =>
                            setScheduleRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, code: e.target.value } : r))
                            )
                          }
                          className="w-16 rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1 font-mono"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={row.subject}
                          onChange={(e) =>
                            setScheduleRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, subject: e.target.value } : r))
                            )
                          }
                          className="w-full min-w-[140px] rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={row.room || ''}
                          placeholder="101"
                          onChange={(e) =>
                            setScheduleRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, room: e.target.value } : r))
                            )
                          }
                          className="w-20 rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1"
                        />
                      </td>
                      <td className="p-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => setScheduleRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                          title="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#526B73]">
            {isBn
              ? 'টিপস: এখানে সংরক্ষিত রুটিন ডকুমেন্টস পেজ থেকে সরাসরি প্রবেশপত্রে লোড করতে পারবেন।'
              : 'Tip: Saved schedules can be loaded directly into Admit Cards from Documents & Print.'}
          </p>
        </div>
      )}

      {/* MARKS INPUT TAB */}
      {mainTab === 'marks' && (
        <>
          <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'exam')}</label>
                <select
                  value={activeExamId}
                  onChange={(e) => setActiveExamId(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                >
                  {settings.exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {isBn ? ex.nameBn || ex.name : ex.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'classLabel')}</label>
                <select
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                >
                  {settings.classes.map((c) => (
                    <option key={c} value={c}>
                      Class {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'section')}</label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                >
                  {settings.sections.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">
                  {isBn ? 'এন্ট্রি ভিউ' : 'Entry View'}
                </label>
                <div className="inline-flex rounded-lg border border-[#D4DEE1] dark:border-[#274049] overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setViewMode('subject')}
                    className={`px-3 py-2 font-medium ${
                      viewMode === 'subject'
                        ? 'bg-[#0E5A61] text-white'
                        : 'bg-white dark:bg-[#0F1A1E] text-[#526B73]'
                    }`}
                  >
                    {isBn ? 'বিষয়ভিত্তিক' : 'Subject-wise'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('student')}
                    className={`px-3 py-2 font-medium border-l border-[#D4DEE1] dark:border-[#274049] ${
                      viewMode === 'student'
                        ? 'bg-[#0E5A61] text-white'
                        : 'bg-white dark:bg-[#0F1A1E] text-[#526B73]'
                    }`}
                  >
                    {isBn ? 'শিক্ষার্থীভিত্তিক' : 'Student-wise'}
                  </button>
                </div>
              </div>

              {viewMode === 'subject' ? (
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">
                    {isBn ? 'বিষয়' : 'Subject'}
                  </label>
                  <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm min-w-[200px]"
                  >
                    {availableSubjects.length === 0 && <option value="">No subjects</option>}
                    {availableSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isBn && s.nameBn ? s.nameBn : s.name} {s.isFourthSubject ? '(4th)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">
                    {isBn ? 'শিক্ষার্থী' : 'Student'}
                  </label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm min-w-[220px]"
                  >
                    {roster.length === 0 && <option value="">No students</option>}
                    {roster.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.roll}. {stu.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              {dirtyCount > 0 && (
                <span className="text-xs font-medium text-[#E0A22A]">
                  {dirtyCount} {isBn ? 'অসংরক্ষিত পরিবর্তন' : 'unsaved change(s)'}
                </span>
              )}
              <button
                onClick={handleSave}
                disabled={
                  saving ||
                  totalErrors > 0 ||
                  dirtyCount === 0 ||
                  (viewMode === 'subject' ? !activeSubject : !activeStudent)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-semibold hover:bg-[#0A4349] disabled:opacity-40"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : isBn ? 'নম্বর সংরক্ষণ করুন' : 'Save Batch Marks'}
              </button>
            </div>
          </div>

          {/* SUBJECT-WISE GRID */}
          {viewMode === 'subject' ? (
            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg overflow-hidden">
              {!activeSubject || roster.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#526B73]">
                  {!activeSubject
                    ? 'Please add a subject for this class first.'
                    : 'No active students found in this class/section.'}
                </div>
              ) : (
                <div className="overflow-auto table-scroll max-h-[65vh]">
                  <table className="w-full text-sm border-collapse">
                    <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] sticky top-0 z-20 text-xs text-[#526B73] dark:text-[#99B0B8]">
                      <tr>
                        <th className="sticky left-0 z-30 bg-[#F4F7F8] dark:bg-[#1B2E35] px-3 py-2.5 text-right font-semibold w-14">Roll</th>
                        <th className="sticky left-14 z-30 bg-[#F4F7F8] dark:bg-[#1B2E35] px-3 py-2.5 text-left font-semibold min-w-[180px]">Student Name</th>
                        {activeSubject.writtenMax > 0 && (
                          <th className="px-2 py-2.5 text-center font-semibold">Written<br /><span className="font-mono text-[10px]">/{activeSubject.writtenMax}</span></th>
                        )}
                        {activeSubject.mcqMax > 0 && (
                          <th className="px-2 py-2.5 text-center font-semibold">MCQ<br /><span className="font-mono text-[10px]">/{activeSubject.mcqMax}</span></th>
                        )}
                        {activeSubject.practicalMax > 0 && (
                          <th className="px-2 py-2.5 text-center font-semibold">Practical<br /><span className="font-mono text-[10px]">/{activeSubject.practicalMax}</span></th>
                        )}
                        <th className="px-2 py-2.5 text-center font-semibold">Absent</th>
                        <th className="px-2 py-2.5 text-right font-semibold">Total</th>
                        <th className="px-2 py-2.5 text-right font-semibold">%</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Grade / Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
                      {roster.map((stu) => {
                        const d = drafts[stu.id] ?? { revision: 0, written: '', mcq: '', practical: '', ca: '', absent: false, dirty: false };
                        const errs = validationByStudent[stu.id] ?? [];
                        const previewMark: MarkRecord = {
                          id: d.id ?? 'preview',
                          academicYear: settings.academicYear,
                          examId: activeExamId,
                          studentId: stu.id,
                          subjectId: activeSubject.id,
                          written: d.absent ? null : parseMarkInput(d.written),
                          mcq: d.absent ? null : parseMarkInput(d.mcq),
                          practical: d.absent ? null : parseMarkInput(d.practical),
                          ca: null,
                          absent: d.absent,
                          enteredBy: currentActor,
                          enteredAt: '',
                          updatedAt: '',
                          revision: d.revision,
                        };
                        const preview = calculateSubjectResult(activeSubject, previewMark, className, false, settings.gradingPolicy);
                        return (
                          <tr
                            key={stu.id}
                            className={`${errs.length > 0 ? 'bg-[#FDF2F2]/60 dark:bg-[#3A1E1E]/30' : d.dirty ? 'bg-[#FDF8EC]/40 dark:bg-[#332A14]/20' : ''}`}
                          >
                            <td className="sticky left-0 z-10 bg-white dark:bg-[#15242A] px-3 py-2 text-right font-mono tabular-nums font-medium border-r border-[#D4DEE1]/50 dark:border-[#274049]">
                              {stu.roll}
                            </td>
                            <td className="sticky left-14 z-10 bg-white dark:bg-[#15242A] px-3 py-2 min-w-[180px] border-r border-[#D4DEE1]/50 dark:border-[#274049]">
                              <div className="font-medium truncate max-w-[200px]">{stu.name}</div>
                              {errs.length > 0 && (
                                <div className="flex items-center gap-1 text-[11px] text-[#B3342F]">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>{errs[0]}</span>
                                </div>
                              )}
                            </td>
                            {activeSubject.writtenMax > 0 && (
                              <td className="px-1.5 py-1.5 text-center">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  disabled={d.absent}
                                  value={d.written}
                                  onChange={(e) => updateDraft(stu.id, { written: e.target.value })}
                                  placeholder="—"
                                  className="w-16 text-center rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-1.5 py-1 text-sm tabular-nums disabled:opacity-40"
                                />
                              </td>
                            )}
                            {activeSubject.mcqMax > 0 && (
                              <td className="px-1.5 py-1.5 text-center">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  disabled={d.absent}
                                  value={d.mcq}
                                  onChange={(e) => updateDraft(stu.id, { mcq: e.target.value })}
                                  placeholder="—"
                                  className="w-16 text-center rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-1.5 py-1 text-sm tabular-nums disabled:opacity-40"
                                />
                              </td>
                            )}
                            {activeSubject.practicalMax > 0 && (
                              <td className="px-1.5 py-1.5 text-center">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  disabled={d.absent}
                                  value={d.practical}
                                  onChange={(e) => updateDraft(stu.id, { practical: e.target.value })}
                                  placeholder="—"
                                  className="w-16 text-center rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-1.5 py-1 text-sm tabular-nums disabled:opacity-40"
                                />
                              </td>
                            )}
                            <td className="px-2 py-1.5 text-center">
                              <input
                                type="checkbox"
                                checked={d.absent}
                                onChange={(e) => updateDraft(stu.id, { absent: e.target.checked })}
                                aria-label={`Mark ${stu.name} absent`}
                              />
                            </td>
                            <td className="px-2 py-2 text-right font-mono text-xs font-semibold tabular-nums">
                              {preview.missing ? '—' : preview.subjectObtained.toFixed(2)}
                            </td>
                            <td className="px-2 py-2 text-right font-mono text-xs tabular-nums text-[#526B73] dark:text-[#99B0B8]">
                              {preview.missing ? '—' : `${preview.percentage.toFixed(1)}%`}
                            </td>
                            <td className="px-3 py-2 text-center text-xs font-semibold whitespace-nowrap">
                              {preview.missing ? (
                                <span className="text-[#526B73]">Not entered</span>
                              ) : preview.absent ? (
                                <span className="text-[#B3342F]">Absent (F)</span>
                              ) : preview.passed ? (
                                <span className="text-[#1D7A4D]">
                                  {preview.letterGrade} · {preview.gradePoint.toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-[#B3342F]">F · Fail</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            /* STUDENT-WISE GRID */
            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg overflow-hidden">
              {!activeStudent || availableSubjects.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#526B73]">
                  {!activeStudent
                    ? 'Select a student from this class/section.'
                    : 'No subjects configured for this class yet.'}
                </div>
              ) : (
                <div className="overflow-auto table-scroll max-h-[65vh]">
                  <table className="w-full text-sm border-collapse">
                    <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] sticky top-0 z-20 text-xs text-[#526B73]">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-semibold min-w-[200px]">{isBn ? 'বিষয়' : 'Subject'}</th>
                        <th className="px-2 py-2.5 text-center font-semibold">Written / CQ</th>
                        <th className="px-2 py-2.5 text-center font-semibold">MCQ</th>
                        <th className="px-2 py-2.5 text-center font-semibold">Practical</th>
                        <th className="px-2 py-2.5 text-center font-semibold">Absent</th>
                        <th className="px-2 py-2.5 text-right font-semibold">Total</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Grade / GP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
                      {availableSubjects.map((sub) => {
                        const d = studentDrafts[sub.id] ?? { revision: 0, written: '', mcq: '', practical: '', ca: '', absent: false, dirty: false };
                        const errs = validationBySubject[sub.id] ?? [];
                        const previewMark: MarkRecord = {
                          id: d.id ?? 'preview',
                          academicYear: settings.academicYear,
                          examId: activeExamId,
                          studentId: activeStudent.id,
                          subjectId: sub.id,
                          written: d.absent ? null : parseMarkInput(d.written),
                          mcq: d.absent ? null : parseMarkInput(d.mcq),
                          practical: d.absent ? null : parseMarkInput(d.practical),
                          ca: null,
                          absent: d.absent,
                          enteredBy: currentActor,
                          enteredAt: '',
                          updatedAt: '',
                          revision: d.revision,
                        };
                        const preview = calculateSubjectResult(sub, previewMark, className, false, settings.gradingPolicy);
                        return (
                          <tr
                            key={sub.id}
                            className={`${errs.length > 0 ? 'bg-[#FDF2F2]/60 dark:bg-[#3A1E1E]/30' : d.dirty ? 'bg-[#FDF8EC]/40 dark:bg-[#332A14]/20' : ''}`}
                          >
                            <td className="px-3 py-2">
                              <div className="font-medium">
                                {isBn && sub.nameBn ? sub.nameBn : sub.name}
                                {sub.isFourthSubject && (
                                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">4th</span>
                                )}
                              </div>
                              {errs.length > 0 && (
                                <div className="flex items-center gap-1 text-[11px] text-[#B3342F]">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>{errs[0]}</span>
                                </div>
                              )}
                            </td>
                            <td className="px-1.5 py-1.5 text-center">
                              {sub.writtenMax > 0 ? (
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    disabled={d.absent}
                                    value={d.written}
                                    onChange={(e) => updateStudentDraft(sub.id, { written: e.target.value })}
                                    placeholder="—"
                                    className="w-14 text-center rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-1 py-1 text-sm tabular-nums disabled:opacity-40"
                                  />
                                  <span className="text-[10px] font-mono text-[#526B73]">/{sub.writtenMax}</span>
                                </div>
                              ) : (
                                <span className="text-xs text-[#526B73]">—</span>
                              )}
                            </td>
                            <td className="px-1.5 py-1.5 text-center">
                              {sub.mcqMax > 0 ? (
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    disabled={d.absent}
                                    value={d.mcq}
                                    onChange={(e) => updateStudentDraft(sub.id, { mcq: e.target.value })}
                                    placeholder="—"
                                    className="w-14 text-center rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-1 py-1 text-sm tabular-nums disabled:opacity-40"
                                  />
                                  <span className="text-[10px] font-mono text-[#526B73]">/{sub.mcqMax}</span>
                                </div>
                              ) : (
                                <span className="text-xs text-[#526B73]">—</span>
                              )}
                            </td>
                            <td className="px-1.5 py-1.5 text-center">
                              {sub.practicalMax > 0 ? (
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    disabled={d.absent}
                                    value={d.practical}
                                    onChange={(e) => updateStudentDraft(sub.id, { practical: e.target.value })}
                                    placeholder="—"
                                    className="w-14 text-center rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-1 py-1 text-sm tabular-nums disabled:opacity-40"
                                  />
                                  <span className="text-[10px] font-mono text-[#526B73]">/{sub.practicalMax}</span>
                                </div>
                              ) : (
                                <span className="text-xs text-[#526B73]">—</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              <input
                                type="checkbox"
                                checked={d.absent}
                                onChange={(e) => updateStudentDraft(sub.id, { absent: e.target.checked })}
                              />
                            </td>
                            <td className="px-2 py-2 text-right font-mono text-xs font-semibold tabular-nums">
                              {preview.missing ? '—' : `${preview.subjectObtained.toFixed(1)}/${preview.subjectFullMarks}`}
                            </td>
                            <td className="px-3 py-2 text-center text-xs font-semibold whitespace-nowrap">
                              {preview.missing ? (
                                <span className="text-[#526B73]">—</span>
                              ) : preview.absent ? (
                                <span className="text-[#B3342F]">Abs (F)</span>
                              ) : preview.passed ? (
                                <span className="text-[#1D7A4D]">
                                  {preview.letterGrade} · {preview.gradePoint.toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-[#B3342F]">F · Fail</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
