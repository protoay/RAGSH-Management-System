/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import React from 'react';
import { GraduationCap } from 'lucide-react';
import { Language, SchoolSettings, StudentExamResult } from '../domain/types';
import { AttendanceSummary } from '../domain/enquiries';
import {
  groupRowsForPairedDisplay,
  pairedLookupFromSingleResult,
} from '../domain/combinedResults';
import { REPORT_CARD_THEMES, ReportCardThemeId, resolveThemeColors } from '../domain/printThemes';
import { buildReportVerificationUrl } from '../domain/verification';
import { VerificationBarcodeSvg, VerificationQrSvg } from '../components/VerificationQrSvg';
import { PrintCreditLine } from '../components/PrintCreditLine';

export type MarksheetLayoutPreset =
  | 'single-detailed'
  | 'grade-scale'
  | 'board-transcript'
  | 'highest-summary';

interface MarksheetTemplateProps {
  result: StudentExamResult;
  settings: SchoolSettings;
  examName: string;
  layout?: MarksheetLayoutPreset;
  highestMarksBySubject?: Record<string, number>;
  attendanceSummary?: AttendanceSummary;
  showQr?: boolean;
  showBarcode?: boolean;
  langOverride?: Language;
  themeId?: ReportCardThemeId;
  primaryColor?: string;
}

function statusLabel(status: StudentExamResult['status'], bn: boolean): string {
  if (!bn) return status;
  switch (status) {
    case 'Passed':
      return 'উত্তীর্ণ';
    case 'Failed':
      return 'অকৃতকার্য';
    case 'Incomplete':
      return 'অসম্পূর্ণ';
    default:
      return 'বিষয় নেই';
  }
}

export const MarksheetTemplate: React.FC<MarksheetTemplateProps> = ({
  result,
  settings,
  examName,
  layout = 'single-detailed',
  highestMarksBySubject = {},
  attendanceSummary,
  showQr = true,
  showBarcode = false,
  langOverride,
  themeId = 'classic-teal',
  primaryColor,
}) => {
  const lang = langOverride ?? settings.language;
  const bn = lang === 'bn';
  const theme = resolveThemeColors(REPORT_CARD_THEMES, themeId, primaryColor);
  const gradeBands = [...settings.gradingPolicy.bands].sort((a, b) => b.minPercent - a.minPercent);
  const showHighest =
    layout === 'highest-summary' || layout === 'board-transcript' || layout === 'single-detailed';
  const verify = buildReportVerificationUrl(result, settings, examName);
  const classTeacher = settings.classTeachers?.[result.student.className];
  const primarySchoolName = bn
    ? settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম'
    : settings.schoolName || settings.schoolNameBn || 'School Name';
  const secondarySchoolName = bn
    ? settings.schoolNameBn && settings.schoolName
      ? settings.schoolName
      : ''
    : settings.schoolName && settings.schoolNameBn
      ? settings.schoolNameBn
      : '';

  const contactLine = [
    settings.phone ? `${bn ? 'ফোন' : 'Tel'}: ${settings.phone}` : '',
    settings.email ? settings.email : '',
    settings.website ? settings.website : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const renderSignatures = (spacingClass = 'mt-10 pt-3', imgHeight = 'h-7') => (
    <div className={`${spacingClass} grid grid-cols-3 gap-6 text-center text-[10.5px] items-end print-avoid-break`}>
      <div>
        <div className={`${imgHeight} flex items-end justify-center mb-0.5`}>
          {classTeacher?.signatureDataUrl && (
            <img
              src={classTeacher.signatureDataUrl}
              alt="Class Teacher signature"
              className="max-h-full mx-auto object-contain"
            />
          )}
        </div>
        <div className="border-t border-[#16313A] pt-1 font-semibold leading-tight">
          {classTeacher?.name ? (
            <>
              <div>{classTeacher.name}</div>
              <div className="text-[9px] font-normal text-[#526B73]">
                {bn ? 'শ্রেণি শিক্ষক' : 'Class Teacher'}
              </div>
            </>
          ) : bn ? (
            'শ্রেণি শিক্ষক'
          ) : (
            'Class Teacher'
          )}
        </div>
      </div>

      <div>
        <div className={`${imgHeight} mb-0.5`} />
        <div className="border-t border-[#16313A] pt-1 font-semibold leading-tight">
          {bn ? 'অভিভাবক' : 'Guardian'}
        </div>
      </div>

      <div>
        <div className={`${imgHeight} flex items-end justify-center mb-0.5`}>
          {settings.signatureDataUrl && (
            <img
              src={settings.signatureDataUrl}
              alt="Head Teacher signature"
              className="max-h-full mx-auto object-contain"
            />
          )}
        </div>
        <div className="border-t border-[#16313A] pt-1 font-semibold leading-tight">
          {settings.headTeacherName ? (
            <>
              <div>{settings.headTeacherName}</div>
              <div className="text-[9px] font-normal text-[#526B73]">
                {bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}
              </div>
            </>
          ) : bn ? (
            'প্রধান শিক্ষক'
          ) : (
            'Head Teacher'
          )}
        </div>
      </div>
    </div>
  );

  // Verification footer strip when QR or barcode enabled
  const renderVerificationStrip = () => {
    if (!showBarcode) return null;
    return (
      <div className="mt-3 pt-2 border-t border-dashed border-[#CBD5E1] flex items-center justify-between gap-3 print-avoid-break">
        <div className="text-[8.5px] text-[#526B73] leading-snug">
          <div className="font-semibold text-[#16313A]">
            {bn ? 'ডিজিটাল যাচাইকরণ কোড (Report Verification)' : 'Report Verification Code'}
          </div>
          <div>
            {bn
              ? 'উপরের QR কোড স্ক্যান করে অথবা নিচের আইডি দিয়ে ফলাফলের সত্যতা যাচাই করুন।'
              : 'Scan the QR code above or check the ID to verify authenticity.'}
          </div>
        </div>
        <VerificationBarcodeSvg value={verify.id} height={20} />
      </div>
    );
  };

  // 1. DEFAULT: Single-Exam Detailed Result Sheet (Half-Yearly / Annual)
  if (layout === 'single-detailed') {
    const compulsoryRows = result.subjectResults.filter((sr) => !sr.subject.isFourthSubject);
    const optionalRow = result.subjectResults.find((sr) => sr.subject.isFourthSubject) || null;
    const pairedLookup = pairedLookupFromSingleResult(result.pairedGroups);
    const groupedCompulsory = groupRowsForPairedDisplay(compulsoryRows, pairedLookup);

    return (
      <div
        className="marksheet-page bg-white text-[#16313A] border-2 rounded-md p-5 sm:p-7 max-w-[210mm] mx-auto"
        style={{ borderColor: theme.primary }}
      >
        {/* Header: Logo + School Identity/Contact + Student Photo & Grading Scale */}
        <div
          className="grid grid-cols-[68px_1fr_auto] gap-3 items-start border-b-2 pb-3 print-avoid-break"
          style={{ borderColor: theme.primary }}
        >
          <div className="flex flex-col items-center gap-1.5">
            {settings.logoDataUrl ? (
              <img src={settings.logoDataUrl} alt="School logo" className="w-14 h-14 object-contain" />
            ) : (
              <div
                className="w-14 h-14 rounded-full border-2 flex items-center justify-center"
                style={{ borderColor: theme.primary, color: theme.primary }}
              >
                <GraduationCap className="w-8 h-8" />
              </div>
            )}
            {showQr && (
              <VerificationQrSvg
                value={verify.url}
                size={52}
                label={bn ? 'যাচাই' : 'Verify'}
              />
            )}
          </div>

          <div className="text-center px-1 min-w-0">
            <h2
              className="text-lg sm:text-xl font-bold leading-tight"
              style={{ color: theme.primary }}
            >
              {primarySchoolName}
            </h2>
            {secondarySchoolName && (
              <div className="text-xs font-semibold text-[#16313A]">{secondarySchoolName}</div>
            )}
            {settings.address && (
              <div className="text-[10.5px] text-[#526B73] leading-snug">{settings.address}</div>
            )}
            <div className="text-[10px] text-[#16313A] font-medium">
              {[
                settings.eiin ? `EIIN: ${settings.eiin}` : '',
                settings.boardName ? `${bn ? 'বোর্ড' : 'Board'}: ${settings.boardName}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
            {contactLine && (
              <div className="text-[9.5px] text-[#526B73] truncate">{contactLine}</div>
            )}
            <div
              className="mt-1.5 inline-block px-4 py-0.5 rounded text-[10.5px] font-bold uppercase tracking-wide"
              style={{ backgroundColor: theme.primary, color: theme.headerText }}
            >
              {bn
                ? `ফলাফল পত্র — ${examName} (${result.academicYear})`
                : `Result Sheet — ${examName} (${result.academicYear})`}
            </div>
          </div>

          <div className="flex items-start gap-2">
            <div
              className="w-[54px] h-[68px] border rounded-[2px] overflow-hidden bg-[#F4F7F8] flex items-center justify-center text-[8px] text-[#526B73] shrink-0"
              style={{ borderColor: theme.primary }}
            >
              {result.student.photoDataUrl ? (
                <img
                  src={result.student.photoDataUrl}
                  alt={result.student.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{bn ? 'ছবি' : 'Photo'}</span>
              )}
            </div>
            <table className="text-[8px] border border-[#16313A]/50 border-collapse leading-tight w-[108px] shrink-0">
              <thead>
                <tr className="font-bold" style={{ backgroundColor: theme.softBg, color: theme.primary }}>
                  <th className="border border-[#16313A]/30 px-1 py-[2px]">{bn ? 'নম্বর %' : 'Range'}</th>
                  <th className="border border-[#16313A]/30 px-1 py-[2px]">LG</th>
                  <th className="border border-[#16313A]/30 px-1 py-[2px]">GP</th>
                </tr>
              </thead>
              <tbody>
                {gradeBands.map((b, idx) => {
                  const prevMin = idx === 0 ? 100 : gradeBands[idx - 1].minPercent - 1;
                  return (
                    <tr key={b.letter}>
                      <td className="border border-[#16313A]/30 px-1 py-[1px] text-center tabular-nums">
                        {idx === 0 ? `${b.minPercent}-100` : b.minPercent === 0 ? '<33' : `${b.minPercent}-${prevMin}`}
                      </td>
                      <td className="border border-[#16313A]/30 px-1 py-[1px] text-center font-bold">{b.letter}</td>
                      <td className="border border-[#16313A]/30 px-1 py-[1px] text-center tabular-nums">{b.point.toFixed(1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Student Info Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 text-[10.5px] py-2.5 border-b border-[#D4DEE1] print-avoid-break">
          <div className="col-span-2">
            <span className="text-[#526B73]">{bn ? 'শিক্ষার্থীর নাম: ' : 'Name: '}</span>
            <strong style={{ color: theme.primary }}>{result.student.name}</strong>
          </div>
          <div>
            <span className="text-[#526B73]">{bn ? 'শ্রেণি / শাখা: ' : 'Class / Sec: '}</span>
            <strong>{result.student.className} / {result.student.section}</strong>
          </div>
          <div className="sm:text-right">
            <span className="text-[#526B73]">{bn ? 'রোল: ' : 'Roll: '}</span>
            <strong className="font-mono" style={{ color: theme.primary }}>{result.student.roll}</strong>
          </div>
          <div>
            <span className="text-[#526B73]">{bn ? 'পিতা: ' : 'Father: '}</span>
            <span>{result.student.fatherName || '—'}</span>
          </div>
          <div>
            <span className="text-[#526B73]">{bn ? 'মাতা: ' : 'Mother: '}</span>
            <span>{result.student.motherName || '—'}</span>
          </div>
          <div>
            <span className="text-[#526B73]">{bn ? 'বিভাগ: ' : 'Group: '}</span>
            <span>{result.student.group || (bn ? 'সাধারণ' : 'General')}</span>
          </div>
          <div className="sm:text-right">
            <span className="text-[#526B73]">{bn ? 'আইডি / ভর্তি নং: ' : 'ID / Adm: '}</span>
            <span className="font-mono">{result.student.admissionNo || result.student.registrationNo || '—'}</span>
          </div>
        </div>

        {/* Main Subject Table */}
        <div className="mt-3">
          <table className="w-full text-[10.5px] border border-[#16313A]/55 border-collapse">
            <thead>
              <tr style={{ backgroundColor: theme.primary, color: theme.headerText }}>
                <th className="border border-white/25 px-2.5 py-1.5 text-left">{bn ? 'বিষয়' : 'Subject'}</th>
                <th className="border border-white/25 px-1.5 py-1.5 text-right w-14">MCQ</th>
                <th className="border border-white/25 px-1.5 py-1.5 text-right w-20">{bn ? 'লিখিত/সৃজনশীল' : 'Written/CQ'}</th>
                <th className="border border-white/25 px-1.5 py-1.5 text-right w-16">{bn ? 'ব্যবহারিক' : 'Practical'}</th>
                <th className="border border-white/25 px-1.5 py-1.5 text-right w-16">{bn ? 'প্রাপ্ত নম্বর' : 'Marks'}</th>
                <th className="border border-white/25 px-1.5 py-1.5 text-right w-16">{bn ? 'সর্বোচ্চ' : 'Highest'}</th>
                <th className="border border-white/25 px-1.5 py-1.5 text-center w-20">{bn ? 'গ্রেড পয়েন্ট' : 'Grade Point'}</th>
                <th className="border border-white/25 px-1.5 py-1.5 text-center w-20">{bn ? 'লেটার গ্রেড' : 'Letter Grade'}</th>
              </tr>
            </thead>
            <tbody>
              {groupedCompulsory.map((grp) => {
                const isPaired = grp.rows.length > 1 && grp.pairedGradePoint !== undefined;
                return grp.rows.map((sr, rowIdx) => (
                  <tr
                    key={sr.subject.id}
                    className={!sr.passed && !sr.missing && !isPaired ? 'bg-[#FDF2F2]' : ''}
                  >
                    <td className="border border-[#16313A]/35 px-2.5 py-1.5 font-medium">
                      {bn && sr.subject.nameBn ? sr.subject.nameBn : sr.subject.name}
                      {sr.subject.code && (
                        <span className="ml-1 text-[9px] font-mono text-[#526B73]">({sr.subject.code})</span>
                      )}
                    </td>
                    <td className="border border-[#16313A]/35 px-1.5 py-1.5 text-right font-mono tabular-nums">
                      {sr.missing || sr.absent ? '—' : sr.subject.mcqMax > 0 ? sr.mcq ?? '—' : '—'}
                    </td>
                    <td className="border border-[#16313A]/35 px-1.5 py-1.5 text-right font-mono tabular-nums">
                      {sr.missing || sr.absent ? '—' : sr.subject.writtenMax > 0 ? sr.written ?? '—' : '—'}
                    </td>
                    <td className="border border-[#16313A]/35 px-1.5 py-1.5 text-right font-mono tabular-nums">
                      {sr.missing || sr.absent ? '—' : sr.subject.practicalMax > 0 ? sr.practical ?? '—' : '—'}
                    </td>
                    <td className="border border-[#16313A]/35 px-1.5 py-1.5 text-right font-mono tabular-nums font-semibold">
                      {sr.missing ? 'INC' : sr.absent ? 'ABS' : sr.subjectObtained}
                    </td>
                    <td
                      className="border border-[#16313A]/35 px-1.5 py-1.5 text-right font-mono tabular-nums"
                      style={{ color: theme.primary }}
                    >
                      {highestMarksBySubject[sr.subject.id] ?? '—'}
                    </td>
                    {isPaired ? (
                      rowIdx === 0 ? (
                        <>
                          <td
                            rowSpan={grp.rows.length}
                            className={`border border-[#16313A]/45 px-1.5 py-1.5 text-center font-mono font-bold align-middle bg-[#F4F7F8] ${
                              grp.pairedPassed === false ? 'text-[#B3342F]' : ''
                            }`}
                            style={grp.pairedPassed === false ? undefined : { color: theme.primary }}
                          >
                            {grp.pairedGradePoint!.toFixed(2)}
                          </td>
                          <td
                            rowSpan={grp.rows.length}
                            className={`border border-[#16313A]/45 px-1.5 py-1.5 text-center font-bold align-middle bg-[#F4F7F8] ${
                              grp.pairedPassed === false ? 'text-[#B3342F]' : ''
                            }`}
                          >
                            {grp.pairedLetterGrade}
                          </td>
                        </>
                      ) : null
                    ) : (
                      <>
                        <td className="border border-[#16313A]/35 px-1.5 py-1.5 text-center font-mono tabular-nums">
                          {sr.missing ? '—' : sr.gradePoint.toFixed(2)}
                        </td>
                        <td className={`border border-[#16313A]/35 px-1.5 py-1.5 text-center font-bold ${sr.passed ? '' : 'text-[#B3342F]'}`}>
                          {sr.missing ? 'INC' : sr.absent ? 'F' : sr.letterGrade}
                        </td>
                      </>
                    )}
                  </tr>
                ));
              })}
            </tbody>
          </table>

          {/* Optional / 4th Subject Section */}
          {optionalRow && (
            <div
              className="mt-2.5 border rounded overflow-hidden print-avoid-break"
              style={{ borderColor: `${theme.primary}66` }}
            >
              <div
                className="px-2.5 py-1 text-[9.5px] font-bold flex flex-wrap items-center justify-between gap-2"
                style={{ backgroundColor: theme.softBg, color: theme.primary }}
              >
                <span>{bn ? 'ঐচ্ছিক / ৪র্থ বিষয়' : 'Optional / 4th Subject'}</span>
                <span className="font-normal text-[#16313A]">
                  {bn ? (
                    <>বোনাস সূত্র: <strong>max(GP - 2.00, 0)</strong> মোট জিপিএ-তে যোগ হয় (সর্বোচ্চ ৫.০০); ৪০-এর অতিরিক্ত নম্বর মোটে যোগ হয়।</>
                  ) : (
                    <>GPA Bonus Rule: <strong>max(GP - 2.00, 0)</strong> added to total GPA (capped at 5.00); marks above 40 added to total.</>
                  )}
                </span>
              </div>
              <table className="w-full text-[10.5px] border-collapse">
                <tbody>
                  <tr>
                    <td className="border-t border-[#16313A]/25 px-2.5 py-1.5 font-medium">
                      {bn && optionalRow.subject.nameBn ? optionalRow.subject.nameBn : optionalRow.subject.name}
                    </td>
                    <td className="border-t border-l border-[#16313A]/25 px-1.5 py-1.5 text-right font-mono w-14">
                      {optionalRow.missing || optionalRow.absent ? '—' : optionalRow.subject.mcqMax > 0 ? optionalRow.mcq ?? '—' : '—'}
                    </td>
                    <td className="border-t border-l border-[#16313A]/25 px-1.5 py-1.5 text-right font-mono w-20">
                      {optionalRow.missing || optionalRow.absent ? '—' : optionalRow.subject.writtenMax > 0 ? optionalRow.written ?? '—' : '—'}
                    </td>
                    <td className="border-t border-l border-[#16313A]/25 px-1.5 py-1.5 text-right font-mono w-16">
                      {optionalRow.missing || optionalRow.absent ? '—' : optionalRow.subject.practicalMax > 0 ? optionalRow.practical ?? '—' : '—'}
                    </td>
                    <td className="border-t border-l border-[#16313A]/25 px-1.5 py-1.5 text-right font-mono font-semibold w-16">
                      {optionalRow.missing ? 'INC' : optionalRow.absent ? 'ABS' : optionalRow.subjectObtained}
                    </td>
                    <td
                      className="border-t border-l border-[#16313A]/25 px-1.5 py-1.5 text-right font-mono w-16"
                      style={{ color: theme.primary }}
                    >
                      {highestMarksBySubject[optionalRow.subject.id] ?? '—'}
                    </td>
                    <td className="border-t border-l border-[#16313A]/25 px-1.5 py-1.5 text-center font-mono w-20">
                      {optionalRow.missing ? '—' : `${optionalRow.gradePoint.toFixed(2)} (+${result.optionalBonusGp.toFixed(2)})`}
                    </td>
                    <td className="border-t border-l border-[#16313A]/25 px-1.5 py-1.5 text-center font-bold w-20">
                      {optionalRow.missing ? 'INC' : optionalRow.absent ? 'F' : optionalRow.letterGrade}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Summary Strip */}
        <div
          className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2 border p-2.5 rounded text-center print-avoid-break"
          style={{ borderColor: `${theme.primary}80`, backgroundColor: theme.softBg }}
        >
          <div>
            <div className="text-[9px] text-[#526B73]">{bn ? 'মোট নম্বর' : 'Total Marks'}</div>
            <div className="text-xs font-bold font-mono">{result.totalMarks}/{result.fullMarks}</div>
          </div>
          <div>
            <div className="text-[9px] text-[#526B73]">GPA</div>
            <div className="text-sm font-bold font-mono" style={{ color: theme.primary }}>{result.gpa.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-[9px] text-[#526B73]">{bn ? 'লেটার গ্রেড' : 'Letter Grade'}</div>
            <div className="text-sm font-bold">{result.letterGrade}</div>
          </div>
          <div>
            <div className="text-[9px] text-[#526B73]">{bn ? 'ফলাফল' : 'Status'}</div>
            <div className={`text-xs font-bold ${result.status === 'Passed' ? 'text-[#1D7A4D]' : result.status === 'Failed' ? 'text-[#B3342F]' : 'text-[#C68A19]'}`}>
              {statusLabel(result.status, bn)}
            </div>
          </div>
          <div>
            <div className="text-[9px] text-[#526B73]">{bn ? 'মেধাক্রম' : 'Merit'}</div>
            <div className="text-xs font-bold font-mono">{result.position ? `#${result.position}` : '—'}</div>
          </div>
          <div>
            <div className="text-[9px] text-[#526B73]">{bn ? 'ফেল বিষয়' : 'Failed'}</div>
            <div className={`text-xs font-bold font-mono ${result.failedSubjects.length > 0 ? 'text-[#B3342F]' : ''}`}>
              {result.failedSubjects.length}
            </div>
          </div>
        </div>

        {/* Attendance & Progress */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10px] print-avoid-break">
          <div className="border border-[#16313A]/35 rounded p-2.5">
            <div className="grid grid-cols-3 gap-2 text-center font-mono">
              <div className="bg-[#F4F7F8] rounded py-1">
                <div className="text-[8.5px] text-[#526B73] font-sans">{bn ? 'কর্মদিবস' : 'Academic Days'}</div>
                <div className="font-bold text-xs">{attendanceSummary?.totalDays ?? 0}</div>
              </div>
              <div className="bg-emerald-50 rounded py-1">
                <div className="text-[8.5px] text-emerald-700 font-sans">{bn ? 'উপস্থিত' : 'Present'}</div>
                <div className="font-bold text-xs text-emerald-700">{attendanceSummary?.present ?? 0}</div>
              </div>
              <div className="bg-rose-50 rounded py-1">
                <div className="text-[8.5px] text-rose-700 font-sans">{bn ? 'অনুপস্থিত' : 'Absent'}</div>
                <div className="font-bold text-xs text-rose-700">{attendanceSummary?.absent ?? 0}</div>
              </div>
            </div>
          </div>

          <div className="border border-[#16313A]/35 rounded p-2.5 flex flex-col justify-center">
            <div className="font-bold mb-1.5 text-[9.5px]" style={{ color: theme.primary }}>
              {bn ? 'অগ্রগতি মূল্যায়ন' : 'Progress Assessment'}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[10px]">
              <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3.5 h-3.5 border border-[#16313A]" /> {bn ? 'ভালো' : 'Good'}</span>
              <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3.5 h-3.5 border border-[#16313A]" /> {bn ? 'উন্নতি প্রয়োজন' : 'Need Improvement'}</span>
              <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3.5 h-3.5 border border-[#16313A]" /> {bn ? 'দুর্বল' : 'Bad'}</span>
            </div>
          </div>
        </div>

        {renderVerificationStrip()}
        {renderSignatures('mt-9 pt-2', 'h-8')}
        <PrintCreditLine settings={settings} />
      </div>
    );
  }

  // 2. Board-Style Transcript
  if (layout === 'board-transcript') {
    const compulsoryRows = result.subjectResults.filter((sr) => !sr.subject.isFourthSubject);
    const optionalRow = result.subjectResults.find((sr) => sr.subject.isFourthSubject) || null;
    const baseGpaWithoutOpt =
      result.compulsoryUnitsCount > 0
        ? Math.round((result.compulsoryGpSum / result.compulsoryUnitsCount) * 100) / 100
        : 0;

    return (
      <div
        className="marksheet-page bg-white text-[#16313A] border-[3px] border-double rounded-md p-6 sm:p-7 max-w-[210mm] mx-auto"
        style={{ borderColor: theme.primary }}
      >
        <div
          className="grid grid-cols-[68px_1fr_132px] gap-3 items-start border-b-2 pb-3 print-avoid-break"
          style={{ borderColor: theme.primary }}
        >
          <div className="flex flex-col items-center gap-1.5">
            {settings.logoDataUrl ? (
              <img src={settings.logoDataUrl} alt="School crest" className="w-14 h-14 object-contain" />
            ) : (
              <div
                className="w-14 h-14 rounded-full border-2 flex items-center justify-center"
                style={{ borderColor: theme.primary, color: theme.primary }}
              >
                <GraduationCap className="w-8 h-8" />
              </div>
            )}
            {showQr && <VerificationQrSvg value={verify.url} size={52} label={bn ? 'যাচাই' : 'Verify'} />}
          </div>

          <div className="text-center">
            <h2 className="text-xl font-bold leading-tight" style={{ color: theme.primary }}>
              {primarySchoolName}
            </h2>
            {secondarySchoolName && (
              <div className="text-xs font-semibold text-[#16313A]">{secondarySchoolName}</div>
            )}
            <div className="text-[11px] text-[#526B73]">
              {settings.address}
              {settings.eiin ? ` · EIIN: ${settings.eiin}` : ''}
              {settings.boardName ? ` · ${bn ? 'বোর্ড' : 'Board'}: ${settings.boardName}` : ''}
            </div>
            <div
              className="mt-1.5 inline-block px-4 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase"
              style={{ backgroundColor: theme.primary, color: theme.headerText }}
            >
              {bn
                ? `একাডেমিক ট্রান্সক্রিপ্ট — ${examName} (${result.academicYear})`
                : `Academic Transcript — ${examName} (${result.academicYear})`}
            </div>
          </div>

          <table className="text-[8.5px] border border-[#16313A]/50 w-full leading-tight">
            <thead>
              <tr className="font-bold" style={{ backgroundColor: theme.softBg, color: theme.primary }}>
                <th className="border border-[#16313A]/30 px-1 py-0.5">{bn ? 'নম্বর %' : 'Range'}</th>
                <th className="border border-[#16313A]/30 px-1 py-0.5">LG</th>
                <th className="border border-[#16313A]/30 px-1 py-0.5">GP</th>
              </tr>
            </thead>
            <tbody>
              {gradeBands.map((b, idx) => {
                const prevMin = idx === 0 ? 100 : gradeBands[idx - 1].minPercent - 1;
                return (
                  <tr key={b.letter}>
                    <td className="border border-[#16313A]/30 px-1 py-[1px] text-center tabular-nums">
                      {idx === 0 ? `${b.minPercent}-100` : b.minPercent === 0 ? '<33' : `${b.minPercent}-${prevMin}`}
                    </td>
                    <td className="border border-[#16313A]/30 px-1 py-[1px] text-center font-bold">{b.letter}</td>
                    <td className="border border-[#16313A]/30 px-1 py-[1px] text-center tabular-nums">{b.point.toFixed(1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-[11px] py-3 border-b border-[#D4DEE1] print-avoid-break">
          <div><span className="text-[#526B73]">{bn ? 'শিক্ষার্থী: ' : 'Student: '}</span><strong>{result.student.name}</strong></div>
          <div><span className="text-[#526B73]">{bn ? 'শ্রেণি / শাখা: ' : 'Class / Sec: '}</span><strong>{result.student.className} / {result.student.section}</strong></div>
          <div><span className="text-[#526B73]">{bn ? 'রোল নং: ' : 'Roll No: '}</span><strong className="font-mono">{result.student.roll}</strong></div>
          <div><span className="text-[#526B73]">{bn ? 'পিতা: ' : 'Father: '}</span><span>{result.student.fatherName || '—'}</span></div>
          <div><span className="text-[#526B73]">{bn ? 'মাতা: ' : 'Mother: '}</span><span>{result.student.motherName || '—'}</span></div>
          <div><span className="text-[#526B73]">{bn ? 'ভর্তি / রেজি.: ' : 'Adm / Reg: '}</span><span className="font-mono">{result.student.admissionNo || result.student.registrationNo || '—'}</span></div>
        </div>

        <div className="mt-3">
          <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: theme.primary }}>
            {bn ? 'আবশ্যিক বিষয়সমূহ' : 'Compulsory Subjects'}
          </div>
          <table className="w-full text-[10.5px] border border-[#16313A]/50 border-collapse">
            <thead>
              <tr style={{ backgroundColor: theme.primary, color: theme.headerText }}>
                <th className="border border-white/25 px-1.5 py-1 text-center w-12">{bn ? 'কোড' : 'Code'}</th>
                <th className="border border-white/25 px-2 py-1 text-left">{bn ? 'বিষয়ের নাম' : 'Subject Name'}</th>
                <th className="border border-white/25 px-1.5 py-1 text-right">{bn ? 'লিখিত' : 'CQ'}</th>
                <th className="border border-white/25 px-1.5 py-1 text-right">MCQ</th>
                <th className="border border-white/25 px-1.5 py-1 text-right">{bn ? 'ব্যব.' : 'Prac'}</th>
                <th className="border border-white/25 px-1.5 py-1 text-right">{bn ? 'পূর্ণ' : 'Full'}</th>
                <th className="border border-white/25 px-1.5 py-1 text-right">{bn ? 'প্রাপ্ত' : 'Obtained'}</th>
                <th className="border border-white/25 px-1.5 py-1 text-right">{bn ? 'সর্বোচ্চ' : 'Highest'}</th>
                <th className="border border-white/25 px-1.5 py-1 text-center">LG</th>
                <th className="border border-white/25 px-1.5 py-1 text-center">GP</th>
              </tr>
            </thead>
            <tbody>
              {compulsoryRows.map((sr) => (
                <tr key={sr.subject.id} className={!sr.passed && !sr.missing ? 'bg-[#FDF2F2]' : ''}>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-center font-mono">{sr.subject.code || '—'}</td>
                  <td className="border border-[#16313A]/30 px-2 py-1 font-medium">
                    {bn && sr.subject.nameBn ? sr.subject.nameBn : sr.subject.name}
                    {sr.subject.pairedSubjectGroup ? ` [${sr.subject.pairedSubjectGroup}]` : ''}
                  </td>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-right font-mono">{sr.missing || sr.absent ? '—' : sr.written ?? '—'}</td>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-right font-mono">{sr.missing || sr.absent ? '—' : sr.mcq ?? '—'}</td>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-right font-mono">{sr.missing || sr.absent ? '—' : sr.practical ?? '—'}</td>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-right font-mono text-[#526B73]">{sr.subjectFullMarks}</td>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-right font-mono font-bold">
                    {sr.missing ? 'INC' : sr.absent ? 'ABS' : sr.subjectObtained}
                  </td>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-right font-mono font-semibold" style={{ color: theme.primary }}>
                    {highestMarksBySubject[sr.subject.id] ?? '—'}
                  </td>
                  <td className={`border border-[#16313A]/30 px-1.5 py-1 text-center font-bold ${sr.passed ? '' : 'text-[#B3342F]'}`}>
                    {sr.missing ? 'INC' : sr.absent ? 'F' : sr.letterGrade}
                  </td>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-center font-mono">{sr.missing ? '—' : sr.gradePoint.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {optionalRow && (
          <div className="mt-2.5 print-avoid-break">
            <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: theme.primary }}>
              {bn
                ? 'ঐচ্ছিক / ৪র্থ বিষয় — বোনাস নিয়ম: max(GP - 2.00, 0)'
                : 'Optional / 4th Subject — Bonus Rule: max(GP - 2.00, 0)'}
            </div>
            <table className="w-full text-[10.5px] border border-[#16313A]/50 border-collapse">
              <tbody>
                <tr style={{ backgroundColor: theme.softBg }}>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-center font-mono w-12">{optionalRow.subject.code || '—'}</td>
                  <td className="border border-[#16313A]/30 px-2 py-1 font-medium">
                    {bn && optionalRow.subject.nameBn ? optionalRow.subject.nameBn : optionalRow.subject.name}
                  </td>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-right font-mono">
                    {optionalRow.missing ? 'INC' : optionalRow.absent ? 'ABS' : `${optionalRow.subjectObtained}/${optionalRow.subjectFullMarks}`}
                  </td>
                  <td className="border border-[#16313A]/30 px-1.5 py-1 text-center font-mono">
                    LG: <strong>{optionalRow.missing ? '—' : optionalRow.letterGrade}</strong> (GP {optionalRow.gradePoint.toFixed(2)})
                  </td>
                  <td className="border border-[#16313A]/30 px-2 py-1 text-right font-mono">
                    {bn ? 'অতিরিক্ত' : 'Surplus'} (&gt;40): <strong>{result.optionalSurplusMarks}</strong> · {bn ? 'বোনাস GP' : 'Bonus GP'}:{' '}
                    <strong style={{ color: theme.primary }}>+{result.optionalBonusGp.toFixed(2)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <div
          className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2 border p-2.5 rounded text-center print-avoid-break"
          style={{ borderColor: `${theme.primary}80`, backgroundColor: theme.softBg }}
        >
          <div><div className="text-[9px] text-[#526B73]">{bn ? 'মোট নম্বর' : 'Total Marks'}</div><div className="text-xs font-bold font-mono">{result.totalMarks}/{result.fullMarks}</div></div>
          <div><div className="text-[9px] text-[#526B73]">{bn ? '৪র্থ ব্যতীত' : 'Without 4th'}</div><div className="text-xs font-bold font-mono">{baseGpaWithoutOpt.toFixed(2)}</div></div>
          <div><div className="text-[9px] text-[#526B73]">{bn ? 'চূড়ান্ত GPA' : 'Final GPA'}</div><div className="text-sm font-bold font-mono" style={{ color: theme.primary }}>{result.gpa.toFixed(2)}</div></div>
          <div><div className="text-[9px] text-[#526B73]">{bn ? 'গ্রেড' : 'Grade'}</div><div className="text-sm font-bold">{result.letterGrade}</div></div>
          <div><div className="text-[9px] text-[#526B73]">{bn ? 'ফেল বিষয়' : 'Failed Sub.'}</div><div className={`text-xs font-bold font-mono ${result.failedSubjects.length > 0 ? 'text-[#B3342F]' : ''}`}>{result.failedSubjects.length}</div></div>
          <div><div className="text-[9px] text-[#526B73]">{bn ? 'মেধাক্রম' : 'Merit Pos.'}</div><div className="text-xs font-bold font-mono">{result.position ? `#${result.position}` : '—'}</div></div>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10px] print-avoid-break">
          <div className="border border-[#16313A]/35 rounded p-2.5">
            <div className="font-bold mb-1" style={{ color: theme.primary }}>{bn ? 'উপস্থিতির সারাংশ' : 'Attendance Summary'}</div>
            <div className="grid grid-cols-4 gap-1.5 text-center font-mono">
              <div className="bg-[#F4F7F8] rounded py-1"><div className="text-[8px] text-[#526B73] font-sans">{bn ? 'মোট' : 'Total'}</div><div className="font-bold">{attendanceSummary?.totalDays ?? 0}</div></div>
              <div className="bg-emerald-50 rounded py-1"><div className="text-[8px] text-emerald-700 font-sans">{bn ? 'উপস্থিত' : 'Present'}</div><div className="font-bold text-emerald-700">{attendanceSummary?.present ?? 0}</div></div>
              <div className="bg-rose-50 rounded py-1"><div className="text-[8px] text-rose-700 font-sans">{bn ? 'অনুপস্থিত' : 'Absent'}</div><div className="font-bold text-rose-700">{attendanceSummary?.absent ?? 0}</div></div>
              <div className="bg-amber-50 rounded py-1"><div className="text-[8px] text-amber-700 font-sans">{bn ? 'ছুটি' : 'Leave'}</div><div className="font-bold text-amber-700">{attendanceSummary?.leave ?? 0}</div></div>
            </div>
          </div>

          <div className="border border-[#16313A]/35 rounded p-2.5">
            <div className="font-bold mb-1" style={{ color: theme.primary }}>{bn ? 'অগ্রগতি মূল্যায়ন' : 'Progress Assessment'}</div>
            <div className="flex flex-wrap items-center gap-3 text-[9.5px] pt-1">
              <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3 h-3 border border-[#16313A]" /> {bn ? 'ভালো' : 'Good'}</span>
              <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3 h-3 border border-[#16313A]" /> {bn ? 'উন্নতি প্রয়োজন' : 'Need Improvement'}</span>
              <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3 h-3 border border-[#16313A]" /> {bn ? 'দুর্বল' : 'Bad'}</span>
            </div>
          </div>
        </div>

        {renderVerificationStrip()}
        {renderSignatures('mt-9 pt-2', 'h-8')}
        <PrintCreditLine settings={settings} />
      </div>
    );
  }

  // 3. Grade Scale & Highest Marks Summary
  return (
    <div
      className="marksheet-page bg-white text-[#16313A] border rounded-lg p-6 sm:p-8 max-w-[210mm] mx-auto"
      style={{ borderColor: `${theme.primary}66` }}
    >
      <div
        className="grid grid-cols-[72px_1fr_140px] gap-4 items-start border-b-2 pb-4 print-avoid-break"
        style={{ borderColor: theme.primary }}
      >
        <div className="flex flex-col items-center gap-1.5">
          {settings.logoDataUrl ? (
            <img src={settings.logoDataUrl} alt="School crest" className="w-16 h-16 object-contain" />
          ) : (
            <div
              className="w-16 h-16 rounded-full border-2 flex items-center justify-center"
              style={{ borderColor: theme.primary, color: theme.primary }}
            >
              <GraduationCap className="w-9 h-9" />
            </div>
          )}
          {showQr && <VerificationQrSvg value={verify.url} size={52} label={bn ? 'যাচাই' : 'Verify'} />}
        </div>

        <div className="text-center">
          <h2 className="text-xl font-bold leading-tight" style={{ color: theme.primary }}>
            {primarySchoolName}
          </h2>
          {secondarySchoolName && (
            <div className="text-sm font-semibold text-[#16313A]">{secondarySchoolName}</div>
          )}
          <div className="text-xs text-[#526B73] mt-0.5">
            {settings.address}
            {settings.eiin ? ` · EIIN: ${settings.eiin}` : ''}
            {settings.boardName ? ` · ${bn ? 'বোর্ড' : 'Board'}: ${settings.boardName}` : ''}
          </div>
          {settings.motto && <div className="text-[11px] italic text-[#526B73] mt-0.5">{settings.motto}</div>}
          <div
            className="mt-2 inline-block border px-3 py-0.5 text-xs font-bold"
            style={{ borderColor: theme.primary, color: theme.primary, backgroundColor: theme.softBg }}
          >
            {bn
              ? `একাডেমিক মার্কশিট — ${examName} (${result.academicYear})`
              : `Academic Transcript / Marksheet — ${examName} (${result.academicYear})`}
          </div>
        </div>

        <table className="text-[9px] border border-[#16313A]/40 w-full leading-tight">
          <thead>
            <tr style={{ backgroundColor: theme.softBg, color: theme.primary }}>
              <th className="border border-[#16313A]/30 px-1 py-0.5">{bn ? 'নম্বর %' : 'Marks %'}</th>
              <th className="border border-[#16313A]/30 px-1 py-0.5">{bn ? 'গ্রেড' : 'Grade'}</th>
              <th className="border border-[#16313A]/30 px-1 py-0.5">GP</th>
            </tr>
          </thead>
          <tbody>
            {gradeBands.map((b, idx) => {
              const prevMin = idx === 0 ? 100 : gradeBands[idx - 1].minPercent - 1;
              return (
                <tr key={b.letter}>
                  <td className="border border-[#16313A]/30 px-1 py-0.5 text-center tabular-nums">
                    {idx === 0 ? `${b.minPercent}–100` : b.minPercent === 0 ? `< 33` : `${b.minPercent}–${prevMin}`}
                  </td>
                  <td className="border border-[#16313A]/30 px-1 py-0.5 text-center font-semibold">{b.letter}</td>
                  <td className="border border-[#16313A]/30 px-1 py-0.5 text-center tabular-nums">{b.point.toFixed(1)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 text-xs py-3.5 border-b border-[#D4DEE1] print-avoid-break">
        <div className="col-span-2"><span className="text-[#526B73]">{bn ? 'শিক্ষার্থীর নাম: ' : 'Student Name: '}</span><strong className="text-[#16313A]">{result.student.name}</strong></div>
        <div><span className="text-[#526B73]">{bn ? 'শ্রেণি: ' : 'Class: '}</span><strong>{result.student.className}</strong></div>
        <div><span className="text-[#526B73]">{bn ? 'শাখা / রোল: ' : 'Section / Roll: '}</span><strong className="font-mono">{result.student.section} / {result.student.roll}</strong></div>
        {result.student.fatherName && <div className="col-span-2"><span className="text-[#526B73]">{bn ? 'পিতার নাম: ' : "Father's Name: "}</span><span>{result.student.fatherName}</span></div>}
        {result.student.motherName && <div className="col-span-2"><span className="text-[#526B73]">{bn ? 'মাতার নাম: ' : "Mother's Name: "}</span><span>{result.student.motherName}</span></div>}
      </div>

      <div className="mt-4">
        <table className="w-full text-[11px] border border-[#16313A]/40">
          <thead>
            <tr style={{ backgroundColor: theme.primary, color: theme.headerText }}>
              <th className="border border-white/25 px-2 py-1.5 text-left">{bn ? 'বিষয়' : 'Subject'}</th>
              <th className="border border-white/25 px-1.5 py-1.5 text-right">MCQ</th>
              <th className="border border-white/25 px-1.5 py-1.5 text-right">{bn ? 'লিখিত' : 'Written'}</th>
              <th className="border border-white/25 px-1.5 py-1.5 text-right">{bn ? 'ব্যব.' : 'Prac.'}</th>
              <th className="border border-white/25 px-1.5 py-1.5 text-right">{bn ? 'পূর্ণ' : 'Full'}</th>
              <th className="border border-white/25 px-1.5 py-1.5 text-right">{bn ? 'প্রাপ্ত' : 'Obtained'}</th>
              {showHighest && <th className="border border-white/25 px-1.5 py-1.5 text-right">{bn ? 'সর্বোচ্চ' : 'Highest'}</th>}
              <th className="border border-white/25 px-1.5 py-1.5 text-center">GP</th>
              <th className="border border-white/25 px-1.5 py-1.5 text-center">{bn ? 'গ্রেড' : 'Grade'}</th>
            </tr>
          </thead>
          <tbody>
            {result.subjectResults.map((sr) => (
              <tr key={sr.subject.id} className={!sr.passed && !sr.missing ? 'bg-[#FDF2F2]' : ''}>
                <td className="border border-[#16313A]/30 px-2 py-1.5">
                  <span className="font-medium">{bn && sr.subject.nameBn ? sr.subject.nameBn : sr.subject.name}</span>
                  {sr.subject.isFourthSubject && (
                    <span className="ml-1 text-[9px]" style={{ color: theme.primary }}>
                      {bn ? '(৪র্থ / ঐচ্ছিক)' : '(4th / Optional)'}
                    </span>
                  )}
                  {sr.subject.pairedSubjectGroup && <span className="ml-1 text-[9px] text-[#526B73]">[{sr.subject.pairedSubjectGroup}]</span>}
                </td>
                <td className="border border-[#16313A]/30 px-1.5 py-1.5 text-right font-mono tabular-nums">{sr.missing || sr.absent ? '—' : sr.mcq ?? '—'}</td>
                <td className="border border-[#16313A]/30 px-1.5 py-1.5 text-right font-mono tabular-nums">{sr.missing || sr.absent ? '—' : sr.written ?? '—'}</td>
                <td className="border border-[#16313A]/30 px-1.5 py-1.5 text-right font-mono tabular-nums">{sr.missing || sr.absent ? '—' : sr.practical ?? '—'}</td>
                <td className="border border-[#16313A]/30 px-1.5 py-1.5 text-right font-mono tabular-nums text-[#526B73]">{sr.subjectFullMarks}</td>
                <td className="border border-[#16313A]/30 px-1.5 py-1.5 text-right font-mono tabular-nums font-semibold">{sr.missing ? 'INC' : sr.absent ? 'ABS' : sr.subjectObtained}</td>
                {showHighest && (
                  <td
                    className="border border-[#16313A]/30 px-1.5 py-1.5 text-right font-mono tabular-nums font-semibold"
                    style={{ color: theme.primary }}
                  >
                    {highestMarksBySubject[sr.subject.id] ?? '—'}
                  </td>
                )}
                <td className="border border-[#16313A]/30 px-1.5 py-1.5 text-center font-mono tabular-nums">{sr.missing ? '—' : sr.gradePoint.toFixed(2)}</td>
                <td className={`border border-[#16313A]/30 px-1.5 py-1.5 text-center font-semibold ${sr.passed ? '' : 'text-[#B3342F]'}`}>{sr.missing ? 'INC' : sr.absent ? 'F' : sr.letterGrade}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2 border p-3 rounded text-center print-avoid-break"
        style={{ borderColor: `${theme.primary}66`, backgroundColor: theme.softBg }}
      >
        <div><div className="text-[10px] text-[#526B73]">{bn ? 'মোট নম্বর' : 'Total Marks'}</div><div className="text-sm font-bold font-mono tabular-nums">{result.totalMarks} / {result.fullMarks}</div></div>
        <div><div className="text-[10px] text-[#526B73]">GPA</div><div className="text-sm font-bold font-mono tabular-nums" style={{ color: theme.primary }}>{result.gpa.toFixed(2)}</div></div>
        <div><div className="text-[10px] text-[#526B73]">{bn ? 'লেটার গ্রেড' : 'Letter Grade'}</div><div className="text-sm font-bold">{result.letterGrade}</div></div>
        <div><div className="text-[10px] text-[#526B73]">{bn ? 'ফলাফলের অবস্থা' : 'Result Status'}</div><div className={`text-sm font-bold ${result.status === 'Passed' ? 'text-[#1D7A4D]' : result.status === 'Failed' ? 'text-[#B3342F]' : 'text-[#E0A22A]'}`}>{statusLabel(result.status, bn)}</div></div>
        <div><div className="text-[10px] text-[#526B73]">{bn ? 'মেধাক্রম' : 'Position'}</div><div className="text-sm font-bold font-mono tabular-nums">{result.position ? `#${result.position}` : '—'}</div></div>
      </div>

      {renderVerificationStrip()}
      {renderSignatures('mt-10 pt-3', 'h-8')}
      <PrintCreditLine settings={settings} />
    </div>
  );
};
