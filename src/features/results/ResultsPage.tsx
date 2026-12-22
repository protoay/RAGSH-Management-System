import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Printer, X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { calculateCohortResults, getSubjectsForClassSection } from '../../domain/calculations';
import { calculateCombinedFinalCohort } from '../../domain/combinedResults';
import { summarizeStudentAttendance, AttendanceSummary } from '../../domain/enquiries';
import { Language, StudentExamResult } from '../../domain/types';
import { REPORT_CARD_THEMES, ReportCardThemeId } from '../../domain/printThemes';
import { downloadTextFile, escapeCsvCell } from '../../domain/utils';
import { t } from '../../domain/i18n';
import { MarksheetLayoutPreset, MarksheetTemplate } from '../../print/MarksheetTemplate';
import { CombinedFinalResultTemplate } from '../../print/CombinedFinalResultTemplate';
import { TabulationSheetTemplate } from '../../print/TabulationSheetTemplate';
import { PrintCreditLine } from '../../components/PrintCreditLine';
import { PrintToolbar } from '../../components/PrintToolbar';
import { PrintZoomControls } from '../../components/PrintZoomControls';

type PrintMode = 'none' | 'single' | 'batch' | 'tabulation' | 'merit';
type ResultPresetOption = MarksheetLayoutPreset | 'combined-final';

export const ResultsPage: React.FC = () => {
  const { settings, students, subjects, allMarks, attendance, archives, activeExamId, setActiveExamId, toast } = useApp();
  const lang = settings.language;
  const isBn = lang === 'bn';

  const [sourceYear, setSourceYear] = useState(settings.academicYear);
  const [classFilter, setClassFilter] = useState(settings.classes[0] ?? '6');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [printMode, setPrintMode] = useState<PrintMode>('none');
  const [marksheetLayout, setMarksheetLayout] = useState<ResultPresetOption>('single-detailed');
  const [printLang, setPrintLang] = useState<Language>(settings.language);
  const [reportThemeId, setReportThemeId] = useState<ReportCardThemeId>('classic-teal');
  const [reportColor, setReportColor] = useState<string>('#0A4349');
  const [showQrOnCard, setShowQrOnCard] = useState<boolean>(settings.showVerificationQr !== false);
  const [showBarcode, setShowBarcode] = useState<boolean>(true);
  const [previewZoom, setPreviewZoom] = useState<number>(1);

  useEffect(() => {
    if (printMode !== 'single') return;
    setPreviewZoom(1);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPrintMode('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [printMode, selectedStudentId]);

  const activeArchive = useMemo(
    () => (sourceYear !== settings.academicYear ? archives.find((a) => a.academicYear === sourceYear) ?? null : null),
    [sourceYear, settings.academicYear, archives]
  );

  const effectiveSettings = activeArchive ? activeArchive.settingsSnapshot : settings;
  const effectiveStudents = activeArchive ? activeArchive.studentsSnapshot : students;
  const effectiveSubjects = activeArchive ? activeArchive.subjectsSnapshot : subjects;
  const effectiveMarks = activeArchive ? activeArchive.marksSnapshot : allMarks;

  const filteredStudents = useMemo(
    () =>
      effectiveStudents.filter(
        (s) =>
          (activeArchive ? true : s.status === 'active') &&
          s.academicYear === sourceYear &&
          (classFilter === 'ALL' || s.className === classFilter) &&
          (sectionFilter === 'ALL' || s.section === sectionFilter)
      ),
    [effectiveStudents, activeArchive, sourceYear, classFilter, sectionFilter]
  );

  const examMarks = useMemo(
    () => effectiveMarks.filter((m) => m.academicYear === sourceYear && m.examId === activeExamId),
    [effectiveMarks, sourceYear, activeExamId]
  );

  const results = useMemo(
    () => calculateCohortResults(filteredStudents, effectiveSubjects, examMarks, activeExamId, effectiveSettings),
    [filteredStudents, effectiveSubjects, examMarks, activeExamId, effectiveSettings]
  );

  const meritResults = useMemo(() => results.filter((r) => r.status === 'Passed'), [results]);
  const highestMarksBySubject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of results) {
      for (const sr of r.subjectResults) {
        if (!sr.missing && !sr.absent) {
          const prev = map[sr.subject.id];
          if (prev === undefined || sr.subjectObtained > prev) {
            map[sr.subject.id] = sr.subjectObtained;
          }
        }
      }
    }
    return map;
  }, [results]);
  const attendanceByStudent = useMemo(() => {
    const map: Record<string, AttendanceSummary> = {};
    const grouped: Record<string, typeof attendance> = {};
    for (const a of attendance) {
      if (a.academicYear !== sourceYear) continue;
      (grouped[a.studentId] ??= []).push(a);
    }
    for (const [sid, list] of Object.entries(grouped)) {
      map[sid] = summarizeStudentAttendance(list);
    }
    return map;
  }, [attendance, sourceYear]);
  const examName =
    effectiveSettings.exams.find((e) => e.id === activeExamId)?.name ?? activeExamId;

  const combinedCohort = useMemo(
    () =>
      calculateCombinedFinalCohort({
        students: filteredStudents,
        subjects: effectiveSubjects,
        allMarks: effectiveMarks,
        academicYear: sourceYear,
        settings: effectiveSettings,
      }),
    [filteredStudents, effectiveSubjects, effectiveMarks, sourceYear, effectiveSettings]
  );

  const selectedResult = results.find((r) => r.student.id === selectedStudentId) ?? null;
  const selectedCombined =
    combinedCohort.results.find((r) => r.student.id === selectedStudentId) ?? null;

  const handleExportCsv = () => {
    const headers = ['Position', 'Roll', 'Student Name', 'Class', 'Section', 'Total Marks', 'Full Marks', 'GPA', 'Grade', 'Status', 'Comment'];
    const rows = [headers.join(',')];
    for (const r of results) {
      rows.push(
        [
          r.position ?? '',
          r.student.roll,
          r.student.name,
          r.student.className,
          r.student.section,
          r.totalMarks,
          r.fullMarks,
          r.gpa.toFixed(2),
          r.letterGrade,
          r.status,
          r.comment,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    downloadTextFile(`results-${sourceYear}-${activeExamId}-c${classFilter}.csv`, rows.join('\n'), 'text/csv;charset=utf-8');
    toast('success', `Exported ${results.length} result row(s).`);
  };

  const triggerPrint = (mode: PrintMode, studentId?: string) => {
    if (studentId) setSelectedStudentId(studentId);
    setPrintMode(mode);
    setTimeout(() => window.print(), 120);
  };

  const yearOptions = Array.from(new Set([settings.academicYear, ...archives.map((a) => a.academicYear)]));

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'academicYear')}</label>
            <select value={sourceYear} onChange={(e) => setSourceYear(e.target.value)} className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums">
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y} {y !== settings.academicYear ? '(Archive)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'exam')}</label>
            <select value={activeExamId} onChange={(e) => setActiveExamId(e.target.value)} className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
              {effectiveSettings.exams.map((ex) => (
                <option key={ex.id} value={ex.id}>{isBn ? ex.nameBn || ex.name : ex.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'classLabel')}</label>
            <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
              <option value="ALL">All</option>
              {effectiveSettings.classes.map((c) => <option key={c} value={c}>Class {c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'section')}</label>
            <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
              <option value="ALL">All</option>
              {effectiveSettings.sections.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={marksheetLayout}
            onChange={(e) => setMarksheetLayout(e.target.value as ResultPresetOption)}
            className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-xs"
            title="Marksheet layout preset"
          >
            <option value="single-detailed">{isBn ? 'একক পরীক্ষার বিস্তারিত ফলাফল (ডিফল্ট)' : 'Single-Exam Detailed (Default)'}</option>
            <option value="combined-final">{isBn ? 'সম্মিলিত চূড়ান্ত ফলাফল (অর্ধবার্ষিক + বার্ষিক)' : 'Combined Final (Half-Yearly + Annual)'}</option>
            <option value="board-transcript">{isBn ? 'বোর্ড-স্টাইল ট্রান্সক্রিপ্ট' : 'Board Transcript'}</option>
            <option value="grade-scale">{isBn ? 'গ্রেড স্কেল ও বিবরণ' : 'Grade Scale'}</option>
            <option value="highest-summary">{isBn ? 'সর্বোচ্চ নম্বর ও সারাংশ' : 'Highest Marks & Summary'}</option>
          </select>
          <button onClick={() => triggerPrint('batch')} disabled={results.length === 0} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349] disabled:opacity-40">
            <Printer className="w-3.5 h-3.5" />
            Print All Marksheets
          </button>
          <button onClick={() => triggerPrint('tabulation')} disabled={results.length === 0} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] disabled:opacity-40">
            Tabulation Sheet
          </button>
          <button onClick={() => triggerPrint('merit')} disabled={meritResults.length === 0} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] disabled:opacity-40">
            Merit List
          </button>
          <button onClick={handleExportCsv} disabled={results.length === 0} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] disabled:opacity-40">
            <Download className="w-3.5 h-3.5" />
            {t(lang, 'exportCsv')}
          </button>
        </div>
      </div>

      {/* Print Theme, Color, QR/Barcode & Bilingual Toggle Toolbar */}
      <PrintToolbar
        lang={printLang}
        onToggleLang={() => setPrintLang((l) => (l === 'bn' ? 'en' : 'bn'))}
        templates={REPORT_CARD_THEMES}
        selectedTemplate={reportThemeId}
        onSelectTemplate={setReportThemeId}
        primaryColor={reportColor}
        onChangeColor={setReportColor}
        compact
        extraControls={
          <div className="inline-flex items-center gap-3 text-[11px] text-[#526B73] dark:text-[#99B0B8]">
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={showQrOnCard}
                onChange={(e) => setShowQrOnCard(e.target.checked)}
              />
              <span>{printLang === 'bn' ? 'QR যাচাই' : 'QR Verify'}</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={showBarcode}
                onChange={(e) => setShowBarcode(e.target.checked)}
              />
              <span>{printLang === 'bn' ? 'বারকোড' : 'Barcode'}</span>
            </label>
          </div>
        }
      />

      {activeArchive && (
        <div className="no-print rounded-lg bg-[#E6F1F2] dark:bg-[#1B2E35] border border-[#0E5A61]/30 px-4 py-2.5 text-xs text-[#0E5A61] dark:text-[#7CD0D8]">
          Read-only archived academic year: <strong>{activeArchive.academicYear}</strong> (checksum {activeArchive.checksum.slice(0, 12)}…)
        </div>
      )}

      {/* Results Table */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg overflow-hidden">
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-xs text-[#526B73] dark:text-[#99B0B8]">
              <tr>
                <th className="px-3 py-2.5 text-center font-semibold">{t(lang, 'position')}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{t(lang, 'roll')}</th>
                <th className="px-3 py-2.5 text-left font-semibold">{t(lang, 'studentName')}</th>
                <th className="px-3 py-2.5 text-center font-semibold">Class/Sec</th>
                <th className="px-3 py-2.5 text-right font-semibold">{t(lang, 'totalMarks')}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{t(lang, 'gpa')}</th>
                <th className="px-3 py-2.5 text-center font-semibold">{t(lang, 'grade')}</th>
                <th className="px-3 py-2.5 text-center font-semibold">{isBn ? 'ফেল বিষয়' : 'Failed Sub.'}</th>
                <th className="px-3 py-2.5 text-center font-semibold">{t(lang, 'status')}</th>
                <th className="px-3 py-2.5 text-left font-semibold">Comment / Failed Subjects</th>
                <th className="px-3 py-2.5 text-right font-semibold">Marksheet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-sm text-[#526B73]">
                    No results found for the selected filter.
                  </td>
                </tr>
              ) : (
                results.map((r) => (
                  <tr key={r.student.id} className="hover:bg-[#F4F7F8]/70 dark:hover:bg-[#1B2E35]/60">
                    <td className="px-3 py-2.5 text-center font-mono tabular-nums font-semibold">
                      {r.position ? `#${r.position}` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.student.roll}</td>
                    <td className="px-3 py-2.5 font-medium">{r.student.name}</td>
                    <td className="px-3 py-2.5 text-center font-mono text-xs">{r.student.className}-{r.student.section}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium">
                      {r.totalMarks}/{r.fullMarks}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#0E5A61] dark:text-[#7CD0D8]">
                      {r.gpa.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-center font-semibold">{r.letterGrade}</td>
                    <td className={`px-3 py-2.5 text-center font-mono font-semibold ${r.failedSubjects.length > 0 ? 'text-[#B3342F]' : 'text-[#526B73]'}`}>
                      {r.failedSubjects.length}
                    </td>
                    <td className="px-3 py-2.5 text-center text-xs font-semibold">
                      <span
                        className={
                          r.status === 'Passed'
                            ? 'text-[#1D7A4D]'
                            : r.status === 'Failed'
                              ? 'text-[#B3342F]'
                              : 'text-[#E0A22A]'
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-[#526B73] dark:text-[#99B0B8] max-w-[240px] truncate" title={r.comment}>
                      {r.comment}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <button
                        onClick={() => {
                          setSelectedStudentId(r.student.id);
                          setPrintMode('single');
                        }}
                        className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8]"
                        title="View marksheet"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => triggerPrint('single', r.student.id)}
                        className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35]"
                        title="Print marksheet"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Single Marksheet Preview Modal */}
      {selectedResult && printMode === 'single' && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] overflow-y-auto p-3 sm:p-5 animate-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPrintMode('none');
          }}
        >
          <div className="max-w-5xl mx-auto my-4 sm:my-6 animate-modal-slide-in shadow-2xl rounded-lg overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0A4349] text-white px-4 py-3">
              <span className="text-sm font-medium truncate">
                {printLang === 'bn' ? 'মার্কশিট প্রিভিউ' : 'A4 Marksheet Preview'} — {selectedResult.student.name}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white text-[#0A4349] text-xs font-semibold hover:bg-[#E6F1F2] transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {printLang === 'bn' ? 'প্রিন্ট / PDF সংরক্ষণ' : 'Print / Save PDF'}
                </button>
                <button
                  onClick={() => setPrintMode('none')}
                  className="p-1 hover:bg-white/15 rounded transition"
                  aria-label="Close preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="bg-[#F4F7F8] dark:bg-[#0F1A1E] p-2.5 border-x border-[#D4DEE1] dark:border-[#274049] space-y-2">
              <PrintToolbar
                lang={printLang}
                onToggleLang={() => setPrintLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                templates={REPORT_CARD_THEMES}
                selectedTemplate={reportThemeId}
                onSelectTemplate={setReportThemeId}
                primaryColor={reportColor}
                onChangeColor={setReportColor}
                compact
                extraControls={
                  <div className="inline-flex flex-wrap items-center gap-3 text-[11px] text-[#526B73]">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={showQrOnCard} onChange={(e) => setShowQrOnCard(e.target.checked)} />
                      <span>{printLang === 'bn' ? 'QR যাচাই' : 'QR Verify'}</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={showBarcode} onChange={(e) => setShowBarcode(e.target.checked)} />
                      <span>{printLang === 'bn' ? 'বারকোড' : 'Barcode'}</span>
                    </label>
                  </div>
                }
              />
              <div className="flex justify-end">
                <PrintZoomControls
                  zoom={previewZoom}
                  onChange={setPreviewZoom}
                  lang={printLang}
                />
              </div>
            </div>
            <div className="bg-[#E9EEF0] dark:bg-[#0B1417] p-4 overflow-auto max-h-[76vh]">
              <div className="print-zoom-canvas mx-auto w-fit max-w-full" style={{ zoom: previewZoom }}>
                {marksheetLayout === 'combined-final' && selectedCombined ? (
                  <CombinedFinalResultTemplate
                    result={selectedCombined}
                    settings={effectiveSettings}
                    highestBySubject={combinedCohort.highestBySubject}
                    attendanceSummary={attendanceByStudent[selectedResult.student.id]}
                    showQr={showQrOnCard}
                    showBarcode={showBarcode}
                    langOverride={printLang}
                    themeId={reportThemeId}
                    primaryColor={reportColor}
                  />
                ) : (
                  <MarksheetTemplate
                    result={selectedResult}
                    settings={effectiveSettings}
                    examName={examName}
                    layout={marksheetLayout === 'combined-final' ? 'single-detailed' : marksheetLayout}
                    highestMarksBySubject={highestMarksBySubject}
                    attendanceSummary={attendanceByStudent[selectedResult.student.id]}
                    showQr={showQrOnCard}
                    showBarcode={showBarcode}
                    langOverride={printLang}
                    themeId={reportThemeId}
                    primaryColor={reportColor}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Print-only views */}
      <div className="print-only">
        {printMode === 'single' && selectedResult && (
          marksheetLayout === 'combined-final' && selectedCombined ? (
            <CombinedFinalResultTemplate
              result={selectedCombined}
              settings={effectiveSettings}
              highestBySubject={combinedCohort.highestBySubject}
              attendanceSummary={attendanceByStudent[selectedResult.student.id]}
              showQr={showQrOnCard}
              showBarcode={showBarcode}
              langOverride={printLang}
              themeId={reportThemeId}
              primaryColor={reportColor}
            />
          ) : (
            <MarksheetTemplate
              result={selectedResult}
              settings={effectiveSettings}
              examName={examName}
              layout={marksheetLayout === 'combined-final' ? 'single-detailed' : marksheetLayout}
              highestMarksBySubject={highestMarksBySubject}
              attendanceSummary={attendanceByStudent[selectedResult.student.id]}
              showQr={showQrOnCard}
              showBarcode={showBarcode}
              langOverride={printLang}
              themeId={reportThemeId}
              primaryColor={reportColor}
            />
          )
        )}
        {printMode === 'batch' &&
          (marksheetLayout === 'combined-final'
            ? combinedCohort.results.map((cr) => (
                <CombinedFinalResultTemplate
                  key={cr.student.id}
                  result={cr}
                  settings={effectiveSettings}
                  highestBySubject={combinedCohort.highestBySubject}
                  attendanceSummary={attendanceByStudent[cr.student.id]}
                  showQr={showQrOnCard}
                  showBarcode={showBarcode}
                  langOverride={printLang}
                  themeId={reportThemeId}
                  primaryColor={reportColor}
                />
              ))
            : results.map((r: StudentExamResult) => (
                <MarksheetTemplate
                  key={r.student.id}
                  result={r}
                  settings={effectiveSettings}
                  examName={examName}
                  layout={marksheetLayout}
                  highestMarksBySubject={highestMarksBySubject}
                  attendanceSummary={attendanceByStudent[r.student.id]}
                  showQr={showQrOnCard}
                  showBarcode={showBarcode}
                  langOverride={printLang}
                  themeId={reportThemeId}
                  primaryColor={reportColor}
                />
              )))}
        {printMode === 'tabulation' && (
          <TabulationSheetTemplate
            results={results}
            subjects={getSubjectsForClassSection(
              effectiveSubjects,
              classFilter === 'ALL' ? effectiveSettings.classes[0] ?? '6' : classFilter,
              sectionFilter === 'ALL' ? effectiveSettings.sections[0] ?? 'A' : sectionFilter
            )}
            settings={effectiveSettings}
            examName={examName}
            year={sourceYear}
            className={classFilter === 'ALL' ? 'সকল' : classFilter}
            section={sectionFilter === 'ALL' ? 'সকল' : sectionFilter}
            langOverride={printLang}
          />
        )}
        {printMode === 'merit' && (
          <div className="p-4 bg-white text-[#16313A]">
            <div className="text-center mb-4">
              <h2 className="text-xl font-bold">
                {printLang === 'bn'
                  ? effectiveSettings.schoolNameBn || effectiveSettings.schoolName
                  : effectiveSettings.schoolName || effectiveSettings.schoolNameBn}
              </h2>
              <p className="text-xs">{effectiveSettings.address}</p>
              <p className="text-sm font-semibold mt-1">
                {printLang === 'bn'
                  ? `মেধা তালিকা — ${examName} (${sourceYear}) · শ্রেণি ${classFilter} (${sectionFilter})`
                  : `Merit List — ${examName} (${sourceYear}) · Class ${classFilter} (${sectionFilter})`}
              </p>
            </div>
            <table className="w-full text-xs border border-[#16313A]/40">
              <thead>
                <tr className="bg-[#E6F1F2]">
                  <th className="border border-[#16313A]/30 px-2 py-1.5">{printLang === 'bn' ? 'মেধাক্রম' : 'Pos'}</th>
                  <th className="border border-[#16313A]/30 px-2 py-1.5">{printLang === 'bn' ? 'রোল' : 'Roll'}</th>
                  <th className="border border-[#16313A]/30 px-2 py-1.5 text-left">{printLang === 'bn' ? 'শিক্ষার্থীর নাম' : 'Student Name'}</th>
                  <th className="border border-[#16313A]/30 px-2 py-1.5">{printLang === 'bn' ? 'শাখা' : 'Sec'}</th>
                  <th className="border border-[#16313A]/30 px-2 py-1.5 text-right">{printLang === 'bn' ? 'প্রাপ্ত / পূর্ণ' : 'Obtained / Full'}</th>
                  <th className="border border-[#16313A]/30 px-2 py-1.5 text-right">GPA</th>
                  <th className="border border-[#16313A]/30 px-2 py-1.5">{printLang === 'bn' ? 'গ্রেড' : 'Grade'}</th>
                  <th className="border border-[#16313A]/30 px-2 py-1.5">{printLang === 'bn' ? 'ফেল বিষয়' : 'Failed Sub.'}</th>
                  <th className="border border-[#16313A]/30 px-2 py-1.5">{printLang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                  <th className="border border-[#16313A]/30 px-2 py-1.5 text-left">{printLang === 'bn' ? 'মন্তব্য' : 'Notes'}</th>
                </tr>
              </thead>
              <tbody>
                {meritResults.map((r) => (
                  <tr key={r.student.id}>
                    <td className="border border-[#16313A]/30 px-2 py-1 text-center font-mono">{r.position ?? '—'}</td>
                    <td className="border border-[#16313A]/30 px-2 py-1 text-center font-mono">{r.student.roll}</td>
                    <td className="border border-[#16313A]/30 px-2 py-1">{r.student.name}</td>
                    <td className="border border-[#16313A]/30 px-2 py-1 text-center">{r.student.section}</td>
                    <td className="border border-[#16313A]/30 px-2 py-1 text-right font-mono">{r.totalMarks}/{r.fullMarks}</td>
                    <td className="border border-[#16313A]/30 px-2 py-1 text-right font-mono">{r.gpa.toFixed(2)}</td>
                    <td className="border border-[#16313A]/30 px-2 py-1 text-center font-semibold">{r.letterGrade}</td>
                    <td className="border border-[#16313A]/30 px-2 py-1 text-center font-mono">{r.failedSubjects.length}</td>
                    <td className="border border-[#16313A]/30 px-2 py-1 text-center">
                      {printLang === 'bn'
                        ? r.status === 'Passed' ? 'উত্তীর্ণ' : r.status === 'Failed' ? 'অকৃতকার্য' : r.status
                        : r.status}
                    </td>
                    <td className="border border-[#16313A]/30 px-2 py-1 text-[10px]">{r.comment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-10 grid grid-cols-2 gap-12 text-center text-xs items-end print-avoid-break">
              <div className="border-t border-[#16313A] pt-1 font-semibold">
                {effectiveSettings.classTeachers?.[classFilter]?.name || (printLang === 'bn' ? 'শ্রেণি শিক্ষক' : 'Class Teacher')}
              </div>
              <div className="border-t border-[#16313A] pt-1 font-semibold">
                {effectiveSettings.headTeacherName || (printLang === 'bn' ? 'প্রধান শিক্ষক' : 'Head Teacher')}
              </div>
            </div>
            <PrintCreditLine settings={effectiveSettings} compact />
          </div>
        )}
      </div>
    </div>
  );
};
