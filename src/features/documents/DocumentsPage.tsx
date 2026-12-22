import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  FileBadge2,
  FileCheck2,
  FileSpreadsheet,
  Globe,
  Grid3X3,
  LayoutGrid,
  Maximize2,
  Plus,
  Printer,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { calculateCohortResults, getSubjectsForClassSection } from '../../domain/calculations';
import { allocateSeatPlan, RoomConfig, SeatAllocationMode } from '../../domain/seating';
import { compareRoll, generateId } from '../../domain/utils';
import { AdmitCardPreset, AdmitCardTemplate, RoutineRow } from '../../print/AdmitCardTemplate';
import { AttendanceDateColumn, ExamAttendanceTemplate } from '../../print/ExamAttendanceTemplate';
import { DailyMark, MonthlyAttendanceTemplate } from '../../print/MonthlyAttendanceTemplate';
import { TabulationSheetTemplate } from '../../print/TabulationSheetTemplate';
import { SeatPlanTemplate } from '../../print/SeatPlanTemplate';
import { PhotoSeatPlanCardTemplate } from '../../print/PhotoSeatPlanCardTemplate';
import { BenchCardTemplate } from '../../print/BenchCardTemplate';
import { IncomeStatementTemplate } from '../../print/IncomeStatementTemplate';
import { TestimonialData, TestimonialTemplate } from '../../print/TestimonialTemplate';
import {
  ANNUAL_REPORT_TEMPLATES,
  AnnualReportTemplateId,
  SEAT_PLAN_TEMPLATES,
  SeatPlanTemplateId,
} from '../../domain/printThemes';
import { Language } from '../../domain/types';
import { PrintToolbar } from '../../components/PrintToolbar';
import { PrintZoomControls } from '../../components/PrintZoomControls';
import { ID_CARD_THEMES, IdCardGalleryTemplate, IdCardThemeId } from '../../print/IdCardGalleryTemplate';

type DocTab =
  | 'admit'
  | 'exam-attendance'
  | 'monthly-attendance'
  | 'tabulation'
  | 'seat-plan'
  | 'photo-seat-cards'
  | 'bench-cards'
  | 'income-statement'
  | 'testimonial'
  | 'id-cards';

const MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

export const DocumentsPage: React.FC = () => {
  const { settings, students, subjects, allMarks, fees, expenses, activeExamId, setActiveExamId } = useApp();
  const [searchParams] = useSearchParams();
  const isBn = settings.language === 'bn';

  const validTabs: DocTab[] = [
    'admit',
    'exam-attendance',
    'monthly-attendance',
    'tabulation',
    'seat-plan',
    'photo-seat-cards',
    'bench-cards',
    'income-statement',
    'testimonial',
    'id-cards',
  ];
  const paramTab = searchParams.get('tab') as DocTab | null;
  const [tab, setTab] = useState<DocTab>(paramTab && validTabs.includes(paramTab) ? paramTab : 'admit');
  const [admitPreset, setAdmitPreset] = useState<AdmitCardPreset>('compact-4up');
  const [className, setClassName] = useState(searchParams.get('class') || settings.classes[0] || '6');
  const [section, setSection] = useState(searchParams.get('section') || settings.sections[0] || 'A');

  const activeExam = settings.exams.find((e) => e.id === activeExamId) ?? settings.exams[0];
  const examName = isBn ? activeExam?.nameBn || activeExam?.name || '' : activeExam?.name || '';

  const cohort = useMemo(
    () =>
      students
        .filter(
          (s) =>
            s.status === 'active' &&
            s.academicYear === settings.academicYear &&
            s.className === className &&
            (section === 'ALL' || s.section === section)
        )
        .sort((a, b) => a.section.localeCompare(b.section) || compareRoll(a.roll, b.roll)),
    [students, settings.academicYear, className, section]
  );

  const allActiveYearStudents = useMemo(
    () =>
      students
        .filter((s) => s.status === 'active' && s.academicYear === settings.academicYear)
        .sort(
          (a, b) =>
            a.className.localeCompare(b.className, 'en', { numeric: true }) ||
            a.section.localeCompare(b.section) ||
            compareRoll(a.roll, b.roll)
        ),
    [students, settings.academicYear]
  );

  // Admit card routine & instructions
  const [routine, setRoutine] = useState<RoutineRow[]>([
    { id: 'r1', date: '15/06/2026', day: 'সোমবার', time: '10:00 AM', code: '101', subject: 'বাংলা ১ম পত্র' },
    { id: 'r2', date: '17/06/2026', day: 'বুধবার', time: '10:00 AM', code: '107', subject: 'ইংরেজি ১ম পত্র' },
    { id: 'r3', date: '20/06/2026', day: 'শনিবার', time: '10:00 AM', code: '109', subject: 'গণিত' },
  ]);
  const [defaultRoom, setDefaultRoom] = useState('কক্ষ-১০১');
  const [instructionsText, setInstructionsText] = useState(
    'পরীক্ষা শুরুর অন্তত ১৫ মিনিট পূর্বে আসন গ্রহণ করতে হবে।\nপ্রবেশপত্র ছাড়া কোনো পরীক্ষার্থীকে পরীক্ষা কক্ষে প্রবেশ করতে দেওয়া হবে না।\nমোবাইল ফোন বা যেকোনো ইলেকট্রনিক ডিভাইস বহন সম্পূর্ণ নিষিদ্ধ।\nপ্রশ্নপত্রে উল্লিখিত নির্দেশাবলি যথাযথভাবে অনুসরণ করতে হবে।'
  );

  // Exam Attendance columns
  const [attRoom, setAttRoom] = useState('কক্ষ-১০১');
  const [attColumns, setAttColumns] = useState<AttendanceDateColumn[]>([
    { id: 'c1', dateLabel: '15/06', subjectLabel: 'বাংলা ১ম' },
    { id: 'c2', dateLabel: '17/06', subjectLabel: 'ইংরেজি ১ম' },
    { id: 'c3', dateLabel: '20/06', subjectLabel: 'গণিত' },
    { id: 'c4', dateLabel: '22/06', subjectLabel: 'বিজ্ঞান' },
    { id: 'c5', dateLabel: '24/06', subjectLabel: 'ধর্ম' },
    { id: 'c6', dateLabel: '27/06', subjectLabel: 'আইসিটি' },
  ]);

  // Monthly Attendance Register
  const [monthIdx, setMonthIdx] = useState(new Date().getMonth());
  const [attRecords, setAttRecords] = useState<Record<string, Record<number, DailyMark>>>({});
  const toggleDailyCell = (studentId: string, day: number) => {
    const cycle: DailyMark[] = ['', 'P', 'A', 'L', 'H'];
    setAttRecords((prev) => {
      const stuMap = { ...(prev[studentId] ?? {}) };
      const cur = stuMap[day] ?? '';
      stuMap[day] = cycle[(cycle.indexOf(cur) + 1) % cycle.length];
      return { ...prev, [studentId]: stuMap };
    });
  };

  // Tabulation Sheet
  const classSubjects = useMemo(
    () => getSubjectsForClassSection(subjects, className, section === 'ALL' ? settings.sections[0] ?? 'A' : section),
    [subjects, className, section, settings.sections]
  );
  const tabResults = useMemo(() => {
    const examMarks = allMarks.filter((m) => m.academicYear === settings.academicYear && m.examId === activeExamId);
    return calculateCohortResults(cohort, subjects, examMarks, activeExamId, {
      monthlyCaEnabled: false,
      gradingPolicy: settings.gradingPolicy,
    });
  }, [cohort, subjects, allMarks, settings.academicYear, activeExamId, settings.gradingPolicy]);

  // Seat Plan & Bench Cards
  const [rooms, setRooms] = useState<RoomConfig[]>([
    { id: 'rm1', roomName: 'কক্ষ-১০১', rows: 4, cols: 3, seatsPerBench: 2 },
    { id: 'rm2', roomName: 'কক্ষ-১০২', rows: 4, cols: 3, seatsPerBench: 2 },
  ]);
  const [seatMode, setSeatMode] = useState<SeatAllocationMode>('triple-interleaved');
  const [seatView, setSeatView] = useState<'both' | 'grid' | 'notice'>('both');
  const [seatThemeId, setSeatThemeId] = useState<SeatPlanTemplateId>('room-grid');
  const [seatColor, setSeatColor] = useState('#0E5A61');
  const [seatLang, setSeatLang] = useState<Language>(settings.language);
  const [seatZoom, setSeatZoom] = useState<number>(1);
  const [seatModalOpen, setSeatModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!seatModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSeatModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [seatModalOpen]);
  const [annualThemeId, setAnnualThemeId] = useState<AnnualReportTemplateId>('executive-teal');
  const [annualColor, setAnnualColor] = useState('#0E5A61');
  const [annualLang, setAnnualLang] = useState<Language>(settings.language);
  const [tabLang, setTabLang] = useState<Language>(settings.language);
  const [docLang, setDocLang] = useState<Language>(settings.language);
  const [benchCols, setBenchCols] = useState<2 | 3>(2);
  const seatAllocation = useMemo(
    () => allocateSeatPlan(allActiveYearStudents, rooms, seatMode),
    [allActiveYearStudents, rooms, seatMode]
  );

  // Testimonial
  const [testimonialStuId, setTestimonialStuId] = useState(searchParams.get('student') || '');

  useEffect(() => {
    const tParam = searchParams.get('tab') as DocTab | null;
    if (tParam && validTabs.includes(tParam)) setTab(tParam);
    const cParam = searchParams.get('class');
    if (cParam) setClassName(cParam);
    const sParam = searchParams.get('section');
    if (sParam) setSection(sParam);
    const stuParam = searchParams.get('student');
    if (stuParam) setTestimonialStuId(stuParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);
  const selectedTestimonialStudent =
    cohort.find((s) => s.id === testimonialStuId) ??
    allActiveYearStudents.find((s) => s.id === testimonialStuId) ??
    cohort[0] ??
    allActiveYearStudents[0] ??
    null;

  const [testimonialData, setTestimonialData] = useState<TestimonialData>({
    serialNo: '1',
    issueDate: new Date().toISOString().slice(0, 10),
    examTitle: 'এসএসসি',
    examYear: settings.academicYear,
    boardName: settings.boardName || 'যশোর',
    groupName: 'বিজ্ঞান',
    examRoll: '',
    registrationNo: '',
    session: `${settings.academicYear}-${Number(settings.academicYear) + 1}`,
    gpa: '',
    characterRemark: 'ভাল',
    feeAmount: '',
    feeReceiptNo: '',
    showWatermark: true,
    showBismillah: true,
  });

  // ID Card Gallery
  const [idTheme, setIdTheme] = useState<IdCardThemeId>('emerald');
  const [idOrientation, setIdOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [idPrimary, setIdPrimary] = useState('#0E5A61');
  const [idAccent, setIdAccent] = useState('#1D7A4D');
  const [idValidUntil, setIdValidUntil] = useState(`31 Dec ${settings.academicYear}`);

  const selectTheme = (tId: IdCardThemeId) => {
    setIdTheme(tId);
    const preset = ID_CARD_THEMES.find((p) => p.id === tId);
    if (preset) {
      setIdPrimary(preset.primary);
      setIdAccent(preset.accent);
    }
  };

  const tabs: Array<{ id: DocTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'admit', label: isBn ? 'প্রবেশপত্র' : 'Admit Card', icon: FileBadge2 },
    { id: 'exam-attendance', label: isBn ? 'পরীক্ষার হাজিরা' : 'Exam Attendance', icon: Users },
    { id: 'monthly-attendance', label: isBn ? 'মাসিক হাজিরা' : 'Monthly Register', icon: Users },
    { id: 'tabulation', label: isBn ? 'ট্যাবুলেশন শিট' : 'Tabulation Sheet', icon: FileSpreadsheet },
    { id: 'seat-plan', label: isBn ? 'সিট প্ল্যান ও নোটিশ' : 'Seat Plan', icon: Grid3X3 },
    { id: 'photo-seat-cards', label: isBn ? 'ফটো সিট কার্ড' : 'Photo Seat Cards', icon: CreditCard },
    { id: 'bench-cards', label: isBn ? 'বেঞ্চ কার্ড' : 'Bench Cards', icon: LayoutGrid },
    { id: 'income-statement', label: isBn ? 'আয়-ব্যয় বিবরণী' : 'Income Statement', icon: FileSpreadsheet },
    { id: 'testimonial', label: isBn ? 'প্রশংসাপত্র (14×8.5")' : 'Testimonial', icon: FileCheck2 },
    { id: 'id-cards', label: isBn ? 'আইডি কার্ড গ্যালারি' : 'ID Card Gallery', icon: CreditCard },
  ];

  return (
    <div className="space-y-4">
      {/* Tab Bar */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-2 flex flex-wrap gap-1.5">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition ${
              tab === id
                ? 'bg-[#0E5A61] text-white'
                : 'text-[#526B73] dark:text-[#99B0B8] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Shared Controls */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">পরীক্ষা (Exam)</label>
            <select
              value={activeExamId}
              onChange={(e) => setActiveExamId(e.target.value)}
              className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-xs"
            >
              {settings.exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {isBn ? ex.nameBn || ex.name : ex.name}
                </option>
              ))}
            </select>
          </div>
          {tab !== 'seat-plan' && tab !== 'bench-cards' && tab !== 'income-statement' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">শ্রেণি (Class)</label>
                <select
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-xs"
                >
                  {settings.classes.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">শাখা (Section)</label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-xs"
                >
                  <option value="ALL">সকল শাখা</option>
                  {settings.sections.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next: Language = docLang === 'bn' ? 'en' : 'bn';
              setDocLang(next);
              setSeatLang(next);
              setAnnualLang(next);
              setTabLang(next);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0E5A61]/40 bg-white dark:bg-[#0F1A1E] text-[#0E5A61] dark:text-[#7CD0D8] text-xs font-semibold hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35]"
            title="Switch print language between Bangla and English"
          >
            <Globe className="w-3.5 h-3.5" />
            {docLang === 'bn' ? 'বাংলা ↔ EN' : 'EN ↔ বাংলা'}
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-semibold hover:bg-[#0A4349]"
          >
            <Printer className="w-3.5 h-3.5" />
            {docLang === 'bn' ? 'প্রিন্ট / PDF সংরক্ষণ' : 'Print / Save PDF'}
          </button>
        </div>
      </div>

      {/* Template-Specific Editors */}
      {tab === 'admit' && (
        <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">প্রবেশপত্রের রুটিন ও নির্দেশাবলি</h3>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[#526B73]">প্রিসেট:</label>
              <select
                value={admitPreset}
                onChange={(e) => setAdmitPreset(e.target.value as AdmitCardPreset)}
                className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1"
              >
                <option value="compact-4up">৪-আপ কম্প্যাক্ট গ্রিড (ডিফল্ট)</option>
                <option value="single-detailed">বিস্তারিত একক-পৃষ্ঠা প্রবেশপত্র</option>
                <option value="bordered">বর্ডারযুক্ত প্রবেশপত্র (Decorative)</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const key = `${settings.academicYear}__${activeExamId}__${className}`;
                  const saved = settings.examSchedules?.[key];
                  if (saved && saved.length > 0) {
                    setRoutine(saved.map((r) => ({ id: r.id, date: r.date, day: r.day, time: r.time, code: r.code, subject: r.subject })));
                  }
                }}
                className="px-2.5 py-1 rounded border border-[#0E5A61]/40 text-[#0E5A61] dark:text-[#7CD0D8] hover:bg-[#E6F1F2]"
                title="Load routine saved under Marks Entry → Schedule"
              >
                {isBn ? 'সংরক্ষিত রুটিন লোড' : 'Load Saved Schedule'}
              </button>
              <label className="text-[#526B73]">ডিফল্ট কক্ষ:</label>
              <input value={defaultRoom} onChange={(e) => setDefaultRoom(e.target.value)} className="w-28 rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1" />
              <button
                onClick={() => setRoutine([...routine, { id: generateId(), date: '', day: '', time: '10:00 AM', code: '', subject: '' }])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0E5A61] text-white"
              >
                <Plus className="w-3 h-3" /> সারি যোগ
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            {routine.map((row, idx) => (
              <div key={row.id} className="grid grid-cols-[1fr_1fr_1fr_70px_1.5fr_32px] gap-1.5">
                <input value={row.date} onChange={(e) => setRoutine(routine.map((r, i) => (i === idx ? { ...r, date: e.target.value } : r)))} placeholder="তারিখ" className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1" />
                <input value={row.day} onChange={(e) => setRoutine(routine.map((r, i) => (i === idx ? { ...r, day: e.target.value } : r)))} placeholder="বার" className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1" />
                <input value={row.time} onChange={(e) => setRoutine(routine.map((r, i) => (i === idx ? { ...r, time: e.target.value } : r)))} placeholder="সময়" className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1" />
                <input value={row.code} onChange={(e) => setRoutine(routine.map((r, i) => (i === idx ? { ...r, code: e.target.value } : r)))} placeholder="কোড" className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1 font-mono" />
                <input value={row.subject} onChange={(e) => setRoutine(routine.map((r, i) => (i === idx ? { ...r, subject: e.target.value } : r)))} placeholder="বিষয়" className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1" />
                <button onClick={() => setRoutine(routine.filter((_, i) => i !== idx))} className="text-[#B3342F] flex items-center justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
          <div>
            <label className="block text-[#526B73] mb-1">নির্দেশাবলি (প্রতি লাইনে একটি)</label>
            <textarea rows={3} value={instructionsText} onChange={(e) => setInstructionsText(e.target.value)} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5" />
          </div>
        </div>
      )}

      {tab === 'exam-attendance' && (
        <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold">কক্ষ নং:</span>
              <input value={attRoom} onChange={(e) => setAttRoom(e.target.value)} className="w-28 rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1" />
            </div>
            <button
              onClick={() => setAttColumns([...attColumns, { id: generateId(), dateLabel: '', subjectLabel: '' }])}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0E5A61] text-white"
            >
              <Plus className="w-3 h-3" /> কলাম যোগ
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {attColumns.map((col, idx) => (
              <div key={col.id} className="flex items-center gap-1 border border-[#D4DEE1] dark:border-[#274049] rounded p-1">
                <input value={col.dateLabel} onChange={(e) => setAttColumns(attColumns.map((c, i) => (i === idx ? { ...c, dateLabel: e.target.value } : c)))} placeholder="তারিখ" className="w-16 text-[11px] bg-transparent outline-none" />
                <input value={col.subjectLabel} onChange={(e) => setAttColumns(attColumns.map((c, i) => (i === idx ? { ...c, subjectLabel: e.target.value } : c)))} placeholder="বিষয়" className="w-20 text-[11px] bg-transparent outline-none" />
                <button onClick={() => setAttColumns(attColumns.filter((_, i) => i !== idx))} className="text-[#B3342F]"><Trash2 className="w-3 h-3" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'monthly-attendance' && (
        <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-3 flex items-center gap-3 text-xs">
          <label className="font-semibold">মাস নির্বাচন করুন:</label>
          <select value={monthIdx} onChange={(e) => setMonthIdx(Number(e.target.value))} className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5">
            {MONTHS_BN.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
          <span className="text-[#526B73]">টেবিলের যেকোনো দিনের ঘরে ক্লিক করে P / A / L / H পরিবর্তন করুন</span>
        </div>
      )}

      {(tab === 'seat-plan' || tab === 'bench-cards') && (
        <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span className="font-semibold">{isBn ? 'বিন্যাস:' : 'Mode:'}</span>
                <select value={seatMode} onChange={(e) => setSeatMode(e.target.value as SeatAllocationMode)} className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1">
                  <option value="triple-interleaved">{isBn ? 'ট্রিপল-ক্লাস ইন্টারলিভড (৩টি শ্রেণি)' : 'Triple-Class Interleaved'}</option>
                  <option value="z-category">{isBn ? 'Z-ক্যাটাগরি (Zig-Zag)' : 'Z-Category'}</option>
                  <option value="interleaved">{isBn ? 'মিশ্র (Alternating by class)' : 'Class-Section Interleaved'}</option>
                  <option value="sequential">{isBn ? 'ধারাবাহিক (Sequential)' : 'Sequential'}</option>
                </select>
              </label>
              {tab === 'seat-plan' && (
                <select value={seatView} onChange={(e) => setSeatView(e.target.value as 'both' | 'grid' | 'notice')} className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1">
                  <option value="both">গ্রিড + নোটিশ উভয়ই</option>
                  <option value="grid">শুধু রুম গ্রিড</option>
                  <option value="notice">শুধু আসন বিন্যাস নোটিশ</option>
                </select>
              )}
              {tab === 'bench-cards' && (
                <select value={benchCols} onChange={(e) => setBenchCols(Number(e.target.value) as 2 | 3)} className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1">
                  <option value={2}>প্রতি সারিতে ২টি কার্ড</option>
                  <option value={3}>প্রতি সারিতে ৩টি কার্ড</option>
                </select>
              )}
            </div>
            <button
              onClick={() => setRooms([...rooms, { id: generateId(), roomName: `কক্ষ-${101 + rooms.length}`, rows: 4, cols: 3, seatsPerBench: 2 }])}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0E5A61] text-white"
            >
              <Plus className="w-3 h-3" /> কক্ষ যোগ
            </button>
          </div>
          <div className="space-y-1.5">
            {rooms.map((rm, idx) => (
              <div key={rm.id} className="grid grid-cols-[1.5fr_76px_76px_96px_76px_32px] gap-2 items-center">
                <input value={rm.roomName} onChange={(e) => setRooms(rooms.map((r, i) => (i === idx ? { ...r, roomName: e.target.value } : r)))} className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1" />
                <label className="flex items-center gap-1">সারি <input type="number" min={1} max={12} value={rm.rows} onChange={(e) => setRooms(rooms.map((r, i) => (i === idx ? { ...r, rows: Number(e.target.value) } : r)))} className="w-11 rounded border border-[#D4DEE1] px-1 py-0.5 text-center bg-white dark:bg-[#0F1A1E]" /></label>
                <label className="flex items-center gap-1">কলাম <input type="number" min={1} max={6} value={rm.cols} onChange={(e) => setRooms(rooms.map((r, i) => (i === idx ? { ...r, cols: Number(e.target.value) } : r)))} className="w-11 rounded border border-[#D4DEE1] px-1 py-0.5 text-center bg-white dark:bg-[#0F1A1E]" /></label>
                <label className="flex items-center gap-1">বেঞ্চ/সিট <input type="number" min={1} max={4} value={rm.seatsPerBench} onChange={(e) => setRooms(rooms.map((r, i) => (i === idx ? { ...r, seatsPerBench: Number(e.target.value) } : r)))} className="w-11 rounded border border-[#D4DEE1] px-1 py-0.5 text-center bg-white dark:bg-[#0F1A1E]" /></label>
                <span className="text-[11px] font-mono text-[#0E5A61] dark:text-[#7CD0D8] font-semibold text-right whitespace-nowrap">
                  = {Math.max(1, rm.rows) * Math.max(1, rm.cols) * Math.max(1, rm.seatsPerBench)} আসন
                </span>
                <button onClick={() => setRooms(rooms.filter((_, i) => i !== idx))} className="text-[#B3342F]"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-[#D4DEE1] dark:border-[#274049] flex flex-wrap items-center gap-3 text-[11px] font-mono text-[#526B73] dark:text-[#99B0B8]">
            <span>{isBn ? 'বরাদ্দ:' : 'Assigned:'} <strong className="text-[#0E5A61] dark:text-[#7CD0D8]">{seatAllocation.totalAssigned}</strong> / {seatAllocation.totalCapacity}</span>
            <span>{isBn ? 'ফাঁকা আসন:' : 'Leftover Seats:'} <strong>{seatAllocation.leftoverSeats}</strong></span>
            {seatAllocation.unassigned.length > 0 && (
              <span className="text-[#B3342F] font-semibold">
                {isBn ? `অবরাদ্দকৃত: ${seatAllocation.unassigned.length}` : `Unassigned: ${seatAllocation.unassigned.length}`}
              </span>
            )}
          </div>
        </div>
      )}

      {tab === 'testimonial' && (
        <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div>
            <label className="block text-[#526B73] mb-1">শিক্ষার্থী নির্বাচন</label>
            <select value={selectedTestimonialStudent?.id ?? ''} onChange={(e) => setTestimonialStuId(e.target.value)} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5">
              {allActiveYearStudents.map((s) => (
                <option key={s.id} value={s.id}>{s.className}-{s.section} · {s.roll} · {s.name}</option>
              ))}
            </select>
          </div>
          <div><label className="block text-[#526B73] mb-1">ক্রমিক নং</label><input value={testimonialData.serialNo} onChange={(e) => setTestimonialData({ ...testimonialData, serialNo: e.target.value })} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 font-mono" /></div>
          <div><label className="block text-[#526B73] mb-1">তারিখ</label><input type="date" value={testimonialData.issueDate} onChange={(e) => setTestimonialData({ ...testimonialData, issueDate: e.target.value })} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5" /></div>
          <div><label className="block text-[#526B73] mb-1">বোর্ড</label><input value={testimonialData.boardName} onChange={(e) => setTestimonialData({ ...testimonialData, boardName: e.target.value })} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5" /></div>
          <div><label className="block text-[#526B73] mb-1">পরীক্ষার নাম</label><input value={testimonialData.examTitle} onChange={(e) => setTestimonialData({ ...testimonialData, examTitle: e.target.value })} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5" /></div>
          <div><label className="block text-[#526B73] mb-1">পরীক্ষার সাল</label><input value={testimonialData.examYear} onChange={(e) => setTestimonialData({ ...testimonialData, examYear: e.target.value })} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 font-mono" /></div>
          <div><label className="block text-[#526B73] mb-1">বিভাগ</label><input value={testimonialData.groupName} onChange={(e) => setTestimonialData({ ...testimonialData, groupName: e.target.value })} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5" /></div>
          <div><label className="block text-[#526B73] mb-1">সেশন (Session)</label><input value={testimonialData.session ?? ''} onChange={(e) => setTestimonialData({ ...testimonialData, session: e.target.value })} placeholder="2026-2027" className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 font-mono" /></div>
          <div><label className="block text-[#526B73] mb-1">পরীক্ষার রোল (ঐচ্ছিক)</label><input value={testimonialData.examRoll} onChange={(e) => setTestimonialData({ ...testimonialData, examRoll: e.target.value })} placeholder={selectedTestimonialStudent?.roll || ''} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 font-mono" /></div>
          <div><label className="block text-[#526B73] mb-1">রেজিস্ট্রেশন নং (ঐচ্ছিক)</label><input value={testimonialData.registrationNo} onChange={(e) => setTestimonialData({ ...testimonialData, registrationNo: e.target.value })} placeholder={selectedTestimonialStudent?.registrationNo || ''} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 font-mono" /></div>
          <div><label className="block text-[#526B73] mb-1">জিপিএ (GPA)</label><input value={testimonialData.gpa} onChange={(e) => setTestimonialData({ ...testimonialData, gpa: e.target.value })} placeholder="5.00" className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 font-mono" /></div>
          <div><label className="block text-[#526B73] mb-1">টাকার পরিমাণ (Fee Amount)</label><input value={testimonialData.feeAmount ?? ''} onChange={(e) => setTestimonialData({ ...testimonialData, feeAmount: e.target.value })} placeholder="যেমন: ২০০" className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 font-mono" /></div>
          <div><label className="block text-[#526B73] mb-1">রশিদ নং (Receipt No)</label><input value={testimonialData.feeReceiptNo ?? ''} onChange={(e) => setTestimonialData({ ...testimonialData, feeReceiptNo: e.target.value })} placeholder="রশিদ নং" className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 font-mono" /></div>
          <div><label className="block text-[#526B73] mb-1">চরিত্র মন্তব্য</label><input value={testimonialData.characterRemark} onChange={(e) => setTestimonialData({ ...testimonialData, characterRemark: e.target.value })} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5" /></div>
          <label className="flex items-center gap-2 pt-4">
            <input type="checkbox" checked={testimonialData.showWatermark} onChange={(e) => setTestimonialData({ ...testimonialData, showWatermark: e.target.checked })} />
            জলছাপ (Watermark) দেখান
          </label>
          <label className="flex items-center gap-2 pt-4">
            <input type="checkbox" checked={testimonialData.showBismillah !== false} onChange={(e) => setTestimonialData({ ...testimonialData, showBismillah: e.target.checked })} />
            বিসমিল্লাহ দেখান
          </label>
        </div>
      )}

      {tab === 'id-cards' && (
        <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 space-y-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {ID_CARD_THEMES.map((th) => (
              <button
                key={th.id}
                onClick={() => selectTheme(th.id)}
                className={`px-3 py-1.5 rounded-md border font-medium flex items-center gap-1.5 ${
                  idTheme === th.id ? 'border-[#0E5A61] bg-[#E6F1F2] text-[#0E5A61]' : 'border-[#D4DEE1] dark:border-[#274049]'
                }`}
              >
                <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: th.primary }} />
                {docLang === 'bn' ? th.nameBn : th.name}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5">
              ওরিয়েন্টেশন:
              <select value={idOrientation} onChange={(e) => setIdOrientation(e.target.value as 'portrait' | 'landscape')} className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1">
                <option value="portrait">Portrait (54×86mm)</option>
                <option value="landscape">Landscape (86×54mm)</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5">Primary: <input type="color" value={idPrimary} onChange={(e) => setIdPrimary(e.target.value)} /></label>
            <label className="flex items-center gap-1.5">Accent: <input type="color" value={idAccent} onChange={(e) => setIdAccent(e.target.value)} /></label>
            <label className="flex items-center gap-1.5">মেয়াদ: <input value={idValidUntil} onChange={(e) => setIdValidUntil(e.target.value)} className="w-28 rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1" /></label>
          </div>
        </div>
      )}

      {/* Preview / Printable Canvas */}
      <div key={tab} className="animate-preview-enter">
        {tab === 'admit' &&
          (cohort.length === 0 ? (
            <EmptyNote text="এই শ্রেণি/শাখায় কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।" />
          ) : (
            <AdmitCardTemplate
              students={cohort}
              settings={settings}
              examName={examName}
              routine={routine}
              defaultRoom={defaultRoom}
              preset={admitPreset}
              langOverride={docLang}
              instructions={instructionsText.split('\n').map((l) => l.trim()).filter(Boolean)}
            />
          ))}

        {tab === 'exam-attendance' &&
          (cohort.length === 0 ? (
            <EmptyNote text="এই শ্রেণি/শাখায় কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।" />
          ) : (
            <ExamAttendanceTemplate
              students={cohort}
              settings={settings}
              examName={examName}
              className={className}
              section={section === 'ALL' ? 'সকল' : section}
              roomName={attRoom}
              columns={attColumns}
            />
          ))}

        {tab === 'monthly-attendance' &&
          (cohort.length === 0 ? (
            <EmptyNote text="এই শ্রেণি/শাখায় কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।" />
          ) : (
            <MonthlyAttendanceTemplate
              students={cohort}
              settings={settings}
              className={className}
              section={section === 'ALL' ? 'সকল' : section}
              monthLabel={MONTHS_BN[monthIdx]}
              year={settings.academicYear}
              records={attRecords}
              interactive
              onToggleCell={toggleDailyCell}
            />
          ))}

        {tab === 'tabulation' &&
          (tabResults.length === 0 ? (
            <EmptyNote text="ট্যাবুলেশন শিটের জন্য কোনো শিক্ষার্থী বা ফলাফল পাওয়া যায়নি।" />
          ) : (
            <div className="space-y-3">
              <div className="no-print flex justify-end">
                <button
                  type="button"
                  onClick={() => setTabLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                  className="px-3 py-1.5 rounded-md border border-[#0E5A61]/40 bg-white dark:bg-[#15242A] text-xs font-semibold text-[#0E5A61] dark:text-[#7CD0D8] hover:bg-[#E6F1F2]"
                >
                  {tabLang === 'bn' ? 'বাংলা ↔ EN' : 'EN ↔ বাংলা'}
                </button>
              </div>
              <TabulationSheetTemplate
                results={tabResults}
                subjects={classSubjects}
                settings={settings}
                examName={examName}
                year={settings.academicYear}
                className={className}
                section={section === 'ALL' ? (tabLang === 'bn' ? 'সকল' : 'All') : section}
                langOverride={tabLang}
              />
            </div>
          ))}

        {tab === 'seat-plan' && (
          <div className="space-y-3 animate-preview-enter">
            <div className="no-print flex flex-wrap items-center justify-between gap-2">
              <div className="flex-1 min-w-[260px]">
                <PrintToolbar
                  lang={seatLang}
                  onToggleLang={() => setSeatLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                  templates={SEAT_PLAN_TEMPLATES}
                  selectedTemplate={seatThemeId}
                  onSelectTemplate={setSeatThemeId}
                  primaryColor={seatColor}
                  onChangeColor={setSeatColor}
                  compact
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <PrintZoomControls
                  zoom={seatZoom}
                  onChange={setSeatZoom}
                  lang={seatLang}
                />
                <button
                  type="button"
                  onClick={() => setSeatModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0E5A61]/40 bg-white dark:bg-[#15242A] text-[#0E5A61] dark:text-[#7CD0D8] text-xs font-semibold hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] transition"
                  title={seatLang === 'bn' ? 'বড় প্রিভিউ মোডালে দেখুন' : 'Open seat plan preview modal'}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  {seatLang === 'bn' ? 'প্রিভিউ মোডাল' : 'Preview Modal'}
                </button>
              </div>
            </div>

            <div className="overflow-auto table-scroll rounded-lg print:overflow-visible">
              <div className="print-zoom-canvas" style={{ zoom: seatZoom }}>
                <SeatPlanTemplate
                  allocation={seatAllocation}
                  settings={settings}
                  examName={examName}
                  viewMode={seatView}
                  langOverride={seatLang}
                  templateId={seatThemeId}
                  primaryColor={seatColor}
                />
              </div>
            </div>

            {seatModalOpen && (
              <div
                className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] overflow-y-auto p-3 sm:p-5 animate-modal-backdrop"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setSeatModalOpen(false);
                }}
              >
                <div className="max-w-6xl mx-auto my-4 sm:my-6 animate-modal-slide-in shadow-2xl rounded-lg overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0A4349] text-white px-4 py-3">
                    <span className="text-sm font-medium truncate">
                      {seatLang === 'bn' ? `সিট প্ল্যান প্রিভিউ — ${examName}` : `Seat Plan Preview — ${examName}`}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white text-[#0A4349] text-xs font-semibold hover:bg-[#E6F1F2] transition"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        {seatLang === 'bn' ? 'প্রিন্ট / PDF সংরক্ষণ' : 'Print / Save PDF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSeatModalOpen(false)}
                        className="p-1 hover:bg-white/15 rounded transition"
                        aria-label="Close seat plan preview"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  <div className="bg-[#F4F7F8] dark:bg-[#0F1A1E] p-2.5 border-x border-[#D4DEE1] dark:border-[#274049] flex flex-wrap items-center justify-between gap-2">
                    <PrintToolbar
                      lang={seatLang}
                      onToggleLang={() => setSeatLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                      templates={SEAT_PLAN_TEMPLATES}
                      selectedTemplate={seatThemeId}
                      onSelectTemplate={setSeatThemeId}
                      primaryColor={seatColor}
                      onChangeColor={setSeatColor}
                      compact
                    />
                    <PrintZoomControls
                      zoom={seatZoom}
                      onChange={setSeatZoom}
                      lang={seatLang}
                    />
                  </div>
                  <div className="bg-[#E9EEF0] dark:bg-[#0B1417] p-4 overflow-auto max-h-[76vh]">
                    <div className="print-zoom-canvas mx-auto" style={{ zoom: seatZoom }}>
                      <SeatPlanTemplate
                        allocation={seatAllocation}
                        settings={settings}
                        examName={examName}
                        viewMode={seatView}
                        langOverride={seatLang}
                        templateId={seatThemeId}
                        primaryColor={seatColor}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'photo-seat-cards' &&
          (cohort.length === 0 ? (
            <EmptyNote text="ফটো সিট কার্ডের জন্য এই শ্রেণি/শাখায় কোনো শিক্ষার্থী পাওয়া যায়নি।" />
          ) : (
            <PhotoSeatPlanCardTemplate
              students={cohort}
              settings={settings}
              examName={examName}
              defaultRoom={defaultRoom}
              langOverride={docLang}
            />
          ))}

        {tab === 'bench-cards' && (
          <BenchCardTemplate
            allocation={seatAllocation}
            settings={settings}
            examName={examName}
            colsPerPage={benchCols}
            langOverride={docLang}
          />
        )}

        {tab === 'income-statement' && (
          <div className="space-y-3">
            <PrintToolbar
              lang={annualLang}
              onToggleLang={() => setAnnualLang((l) => (l === 'bn' ? 'en' : 'bn'))}
              templates={ANNUAL_REPORT_TEMPLATES}
              selectedTemplate={annualThemeId}
              onSelectTemplate={setAnnualThemeId}
              primaryColor={annualColor}
              onChangeColor={setAnnualColor}
              compact
            />
            <IncomeStatementTemplate
              fees={fees}
              expenses={expenses}
              settings={settings}
              year={settings.academicYear}
              langOverride={annualLang}
              templateId={annualThemeId}
              primaryColor={annualColor}
            />
          </div>
        )}

        {tab === 'testimonial' &&
          (selectedTestimonialStudent ? (
            <div className="overflow-x-auto table-scroll">
              <TestimonialTemplate
                student={selectedTestimonialStudent}
                settings={settings}
                data={testimonialData}
                langOverride={docLang}
              />
            </div>
          ) : (
            <EmptyNote text="প্রশংসাপত্র তৈরির জন্য প্রথমে শিক্ষার্থী যোগ করুন।" />
          ))}

        {tab === 'id-cards' &&
          (cohort.length === 0 ? (
            <EmptyNote text="আইডি কার্ডের জন্য এই শ্রেণি/শাখায় কোনো শিক্ষার্থী পাওয়া যায়নি।" />
          ) : (
            <IdCardGalleryTemplate
              students={cohort}
              settings={settings}
              themeId={idTheme}
              orientation={idOrientation}
              primaryColor={idPrimary}
              accentColor={idAccent}
              validUntil={idValidUntil}
              langOverride={docLang}
            />
          ))}
      </div>
    </div>
  );
};

const EmptyNote: React.FC<{ text: string }> = ({ text }) => (
  <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-10 text-center text-sm text-[#526B73]">
    {text}
  </div>
);
