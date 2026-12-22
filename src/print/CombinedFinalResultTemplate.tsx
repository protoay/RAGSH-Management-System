import React from 'react';
import { GraduationCap } from 'lucide-react';
import { Language, SchoolSettings } from '../domain/types';
import { AttendanceSummary } from '../domain/enquiries';
import {
  CombinedStudentFinalResult,
  groupRowsForPairedDisplay,
} from '../domain/combinedResults';
import { REPORT_CARD_THEMES, ReportCardThemeId, resolveThemeColors } from '../domain/printThemes';
import { buildCombinedVerificationUrl } from '../domain/verification';
import { VerificationBarcodeSvg, VerificationQrSvg } from '../components/VerificationQrSvg';
import { PrintCreditLine } from '../components/PrintCreditLine';

interface CombinedFinalResultTemplateProps {
  result: CombinedStudentFinalResult;
  settings: SchoolSettings;
  highestBySubject: Record<string, number>;
  attendanceSummary?: AttendanceSummary;
  showQr?: boolean;
  showBarcode?: boolean;
  langOverride?: Language;
  themeId?: ReportCardThemeId;
  primaryColor?: string;
}

/**
 * Optional Combined Final Result Sheet (A4 Landscape).
 * Strictly combines Half-Yearly + Annual ONLY (no 3rd term, no tutorial/monthly marks).
 */
export const CombinedFinalResultTemplate: React.FC<CombinedFinalResultTemplateProps> = ({
  result,
  settings,
  highestBySubject,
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

  const gradeBands = [...settings.gradingPolicy.bands].sort((a, b) => b.minPercent - a.minPercent);
  const compulsoryRows = result.subjectRows.filter((r) => !r.subject.isFourthSubject);
  const optionalRow = result.optionalRow;

  const pairedLookup = new Map<string, { gradePoint: number; letterGrade: string; passed: boolean }>();
  for (const g of result.pairedGroups) {
    pairedLookup.set(g.groupKey, {
      gradePoint: g.gradePoint,
      letterGrade: g.letterGrade,
      passed: g.passed,
    });
  }
  const groupedCompulsory = groupRowsForPairedDisplay(compulsoryRows, pairedLookup);

  const contactLine = [
    settings.phone ? `${bn ? 'ফোন' : 'Tel'}: ${settings.phone}` : '',
    settings.email || '',
    settings.website || '',
  ]
    .filter(Boolean)
    .join(' · ');

  const verify = buildCombinedVerificationUrl(
    result,
    settings,
    bn ? 'সম্মিলিত চূড়ান্ত ফলাফল' : 'Combined Final Result'
  );

  return (
    <div
      className="marksheet-page print-landscape bg-white text-[#16313A] border-2 rounded-md p-5 max-w-[297mm] mx-auto"
      style={{ borderColor: theme.primary }}
    >
      {/* Landscape Header */}
      <div
        className="grid grid-cols-[64px_1fr_auto] gap-3 items-start border-b-2 pb-2.5 print-avoid-break"
        style={{ borderColor: theme.primary }}
      >
        <div className="flex flex-col items-center gap-1">
          {settings.logoDataUrl ? (
            <img src={settings.logoDataUrl} alt="School logo" className="w-12 h-12 object-contain" />
          ) : (
            <div
              className="w-12 h-12 rounded-full border-2 flex items-center justify-center"
              style={{ borderColor: theme.primary, color: theme.primary }}
            >
              <GraduationCap className="w-7 h-7" />
            </div>
          )}
          {showQr && <VerificationQrSvg value={verify.url} size={46} label={bn ? 'যাচাই' : 'Verify'} />}
        </div>

        <div className="text-center">
          <h2 className="text-lg font-bold leading-tight" style={{ color: theme.primary }}>
            {primarySchoolName}
          </h2>
          {secondarySchoolName && <div className="text-xs font-semibold">{secondarySchoolName}</div>}
          <div className="text-[10px] text-[#526B73]">
            {settings.address}
            {settings.eiin ? ` · EIIN: ${settings.eiin}` : ''}
            {settings.boardName ? ` · ${bn ? 'বোর্ড' : 'Board'}: ${settings.boardName}` : ''}
            {contactLine ? ` · ${contactLine}` : ''}
          </div>
          <div
            className="mt-1 inline-block px-4 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide"
            style={{ backgroundColor: theme.primary, color: theme.headerText }}
          >
            {bn
              ? `সম্মিলিত চূড়ান্ত ফলাফল — অর্ধবার্ষিক (${result.weights.halfYearly}%) + বার্ষিক (${result.weights.annual}%) · ${result.academicYear}`
              : `Combined Final Result — Half-Yearly (${result.weights.halfYearly}%) + Annual (${result.weights.annual}%) · ${result.academicYear}`}
          </div>
        </div>

        <div className="flex items-start gap-2">
          <div
            className="w-[46px] h-[58px] border rounded-[2px] overflow-hidden bg-[#F4F7F8] flex items-center justify-center text-[7px] text-[#526B73]"
            style={{ borderColor: theme.primary }}
          >
            {result.student.photoDataUrl ? (
              <img src={result.student.photoDataUrl} alt={result.student.name} className="w-full h-full object-cover" />
            ) : (
              <span>{bn ? 'ছবি' : 'Photo'}</span>
            )}
          </div>
          <table className="text-[7.5px] border border-[#16313A]/50 border-collapse leading-tight w-[98px]">
            <thead>
              <tr className="font-bold" style={{ backgroundColor: theme.softBg, color: theme.primary }}>
                <th className="border border-[#16313A]/30 px-1 py-[1px]">{bn ? 'নম্বর %' : 'Range'}</th>
                <th className="border border-[#16313A]/30 px-1 py-[1px]">LG</th>
                <th className="border border-[#16313A]/30 px-1 py-[1px]">GP</th>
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

      {/* Student Metadata */}
      <div className="grid grid-cols-4 gap-x-4 gap-y-0.5 text-[10px] py-2 border-b border-[#D4DEE1] print-avoid-break">
        <div><span className="text-[#526B73]">{bn ? 'নাম: ' : 'Name: '}</span><strong style={{ color: theme.primary }}>{result.student.name}</strong></div>
        <div><span className="text-[#526B73]">{bn ? 'পিতা: ' : 'Father: '}</span>{result.student.fatherName || '—'}</div>
        <div><span className="text-[#526B73]">{bn ? 'শ্রেণি / শাখা: ' : 'Class / Sec: '}</span><strong>{result.student.className} / {result.student.section}</strong></div>
        <div className="text-right"><span className="text-[#526B73]">{bn ? 'রোল: ' : 'Roll: '}</span><strong className="font-mono" style={{ color: theme.primary }}>{result.student.roll}</strong></div>
      </div>

      {/* Multi-Term Table: STRICTLY Half-Yearly + Annual = Final Result */}
      <div className="mt-2.5">
        <table className="w-full text-[9.5px] border border-[#16313A]/55 border-collapse">
          <thead>
            <tr style={{ backgroundColor: theme.primary, color: theme.headerText }}>
              <th rowSpan={2} className="border border-white/25 px-2 py-1 text-left">{bn ? 'বিষয়' : 'Subject'}</th>
              <th colSpan={3} className="border border-white/25 px-1 py-0.5 text-center">
                {bn ? `অর্ধবার্ষিক (${result.weights.halfYearly}%)` : `Half-Yearly (${result.weights.halfYearly}%)`}
              </th>
              <th colSpan={3} className="border border-white/25 px-1 py-0.5 text-center">
                {bn ? `বার্ষিক (${result.weights.annual}%)` : `Annual (${result.weights.annual}%)`}
              </th>
              <th colSpan={4} className="border border-white/25 px-1 py-0.5 text-center bg-black/20">
                {bn ? 'সম্মিলিত চূড়ান্ত ফলাফল' : 'Combined Final Result'}
              </th>
            </tr>
            <tr className="font-semibold" style={{ backgroundColor: theme.softBg, color: theme.primary }}>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-right">{bn ? 'নম্বর' : 'Marks'}</th>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-center">GP</th>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-center">LG</th>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-right">{bn ? 'নম্বর' : 'Marks'}</th>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-center">GP</th>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-center">LG</th>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-right">{bn ? 'ওয়েটেড' : 'Weighted'}</th>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-right">{bn ? 'সর্বোচ্চ' : 'Highest'}</th>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-center">GP</th>
              <th className="border border-[#16313A]/35 px-1 py-0.5 text-center">LG</th>
            </tr>
          </thead>
          <tbody>
            {groupedCompulsory.map((grp) => {
              const isPaired = grp.rows.length > 1 && grp.pairedGradePoint !== undefined;
              return grp.rows.map((row, rowIdx) => (
                <tr key={row.subject.id} className={!row.passed && !row.missing && !isPaired ? 'bg-[#FDF2F2]' : ''}>
                  <td className="border border-[#16313A]/35 px-2 py-1 font-medium">
                    {bn && row.subject.nameBn ? row.subject.nameBn : row.subject.name}
                    {row.subject.code && <span className="ml-1 text-[8.5px] font-mono text-[#526B73]">({row.subject.code})</span>}
                  </td>
                  {/* Half-Yearly */}
                  <td className="border border-[#16313A]/35 px-1 py-1 text-right font-mono tabular-nums">
                    {!row.halfYearly || row.halfYearly.missing ? '—' : row.halfYearly.absent ? 'ABS' : row.halfYearly.subjectObtained}
                  </td>
                  <td className="border border-[#16313A]/35 px-1 py-1 text-center font-mono tabular-nums">
                    {!row.halfYearly || row.halfYearly.missing ? '—' : row.halfYearly.gradePoint.toFixed(2)}
                  </td>
                  <td className="border border-[#16313A]/35 px-1 py-1 text-center font-semibold">
                    {!row.halfYearly || row.halfYearly.missing ? '—' : row.halfYearly.absent ? 'F' : row.halfYearly.letterGrade}
                  </td>
                  {/* Annual */}
                  <td className="border border-[#16313A]/35 px-1 py-1 text-right font-mono tabular-nums">
                    {!row.annual || row.annual.missing ? '—' : row.annual.absent ? 'ABS' : row.annual.subjectObtained}
                  </td>
                  <td className="border border-[#16313A]/35 px-1 py-1 text-center font-mono tabular-nums">
                    {!row.annual || row.annual.missing ? '—' : row.annual.gradePoint.toFixed(2)}
                  </td>
                  <td className="border border-[#16313A]/35 px-1 py-1 text-center font-semibold">
                    {!row.annual || row.annual.missing ? '—' : row.annual.absent ? 'F' : row.annual.letterGrade}
                  </td>
                  {/* Combined */}
                  <td className="border border-[#16313A]/35 px-1 py-1 text-right font-mono tabular-nums font-bold">
                    {row.missing ? 'INC' : row.weightedMarks.toFixed(1)}
                  </td>
                  <td
                    className="border border-[#16313A]/35 px-1 py-1 text-right font-mono tabular-nums"
                    style={{ color: theme.primary }}
                  >
                    {highestBySubject[row.subject.id]?.toFixed(1) ?? '—'}
                  </td>
                  {isPaired ? (
                    rowIdx === 0 ? (
                      <>
                        <td
                          rowSpan={grp.rows.length}
                          className={`border border-[#16313A]/45 px-1 py-1 text-center font-mono font-bold align-middle bg-[#F4F7F8] ${
                            grp.pairedPassed === false ? 'text-[#B3342F]' : ''
                          }`}
                          style={grp.pairedPassed === false ? undefined : { color: theme.primary }}
                        >
                          {grp.pairedGradePoint!.toFixed(2)}
                        </td>
                        <td
                          rowSpan={grp.rows.length}
                          className={`border border-[#16313A]/45 px-1 py-1 text-center font-bold align-middle bg-[#F4F7F8] ${
                            grp.pairedPassed === false ? 'text-[#B3342F]' : ''
                          }`}
                        >
                          {grp.pairedLetterGrade}
                        </td>
                      </>
                    ) : null
                  ) : (
                    <>
                      <td className="border border-[#16313A]/35 px-1 py-1 text-center font-mono tabular-nums font-semibold">
                        {row.missing ? '—' : row.gradePoint.toFixed(2)}
                      </td>
                      <td className={`border border-[#16313A]/35 px-1 py-1 text-center font-bold ${row.passed ? '' : 'text-[#B3342F]'}`}>
                        {row.missing ? 'INC' : row.letterGrade}
                      </td>
                    </>
                  )}
                </tr>
              ));
            })}
          </tbody>
        </table>

        {optionalRow && (
          <div
            className="mt-2 border rounded px-2.5 py-1.5 text-[9.5px] flex flex-wrap items-center justify-between gap-2 print-avoid-break"
            style={{ borderColor: `${theme.primary}66`, backgroundColor: theme.softBg }}
          >
            <div>
              <strong style={{ color: theme.primary }}>{bn ? 'ঐচ্ছিক / ৪র্থ বিষয়:' : 'Optional / 4th Subject:'}</strong>{' '}
              {bn && optionalRow.subject.nameBn ? optionalRow.subject.nameBn : optionalRow.subject.name} — {bn ? 'ওয়েটেড:' : 'Weighted:'}{' '}
              <strong className="font-mono">{optionalRow.missing ? 'INC' : `${optionalRow.weightedMarks.toFixed(1)}/${optionalRow.fullMarks}`}</strong> · GP:{' '}
              <strong className="font-mono">{optionalRow.gradePoint.toFixed(2)}</strong> ({optionalRow.letterGrade})
            </div>
            <div>
              {bn ? 'বোনাস নিয়ম:' : 'Bonus Rule:'} <strong>max(GP - 2.00, 0)</strong> ={' '}
              <strong className="font-mono" style={{ color: theme.primary }}>+{result.optionalBonusGp.toFixed(2)}</strong> ·{' '}
              {bn ? 'অতিরিক্ত' : 'Surplus'} (&gt;40): <strong className="font-mono">{result.optionalSurplusMarks}</strong>
            </div>
          </div>
        )}
      </div>

      {/* Summary + Attendance + Progress */}
      <div className="mt-2.5 grid grid-cols-1 md:grid-cols-[1.4fr_1fr_1fr] gap-2.5 text-[9.5px] print-avoid-break">
        <div
          className="grid grid-cols-5 gap-1.5 border rounded p-2 text-center"
          style={{ borderColor: `${theme.primary}66`, backgroundColor: theme.softBg }}
        >
          <div><div className="text-[8px] text-[#526B73]">{bn ? 'মোট' : 'Total'}</div><div className="font-bold font-mono">{result.totalMarks.toFixed(1)}/{result.fullMarks}</div></div>
          <div><div className="text-[8px] text-[#526B73]">{bn ? 'চূড়ান্ত GPA' : 'Final GPA'}</div><div className="font-bold font-mono text-xs" style={{ color: theme.primary }}>{result.gpa.toFixed(2)}</div></div>
          <div><div className="text-[8px] text-[#526B73]">{bn ? 'গ্রেড' : 'Grade'}</div><div className="font-bold text-xs">{result.letterGrade}</div></div>
          <div><div className="text-[8px] text-[#526B73]">{bn ? 'মেধাক্রম' : 'Merit'}</div><div className="font-bold font-mono">{result.position ? `#${result.position}` : '—'}</div></div>
          <div><div className="text-[8px] text-[#526B73]">{bn ? 'ফেল' : 'Failed'}</div><div className={`font-bold font-mono ${result.failedSubjects.length > 0 ? 'text-[#B3342F]' : ''}`}>{result.failedSubjects.length}</div></div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 border border-[#16313A]/30 rounded p-2 text-center font-mono">
          <div><div className="text-[8px] text-[#526B73] font-sans">{bn ? 'কর্মদিবস' : 'Academic Days'}</div><div className="font-bold">{attendanceSummary?.totalDays ?? 0}</div></div>
          <div><div className="text-[8px] text-emerald-700 font-sans">{bn ? 'উপস্থিত' : 'Present'}</div><div className="font-bold text-emerald-700">{attendanceSummary?.present ?? 0}</div></div>
          <div><div className="text-[8px] text-rose-700 font-sans">{bn ? 'অনুপস্থিত' : 'Absent'}</div><div className="font-bold text-rose-700">{attendanceSummary?.absent ?? 0}</div></div>
        </div>

        <div className="border border-[#16313A]/30 rounded p-2 flex flex-col justify-center">
          <div className="text-[8.5px] font-bold mb-1" style={{ color: theme.primary }}>{bn ? 'অগ্রগতি' : 'Progress'}</div>
          <div className="flex flex-wrap gap-3">
            <span className="inline-flex items-center gap-1"><span className="inline-block w-3 h-3 border border-[#16313A]" /> {bn ? 'ভালো' : 'Good'}</span>
            <span className="inline-flex items-center gap-1"><span className="inline-block w-3 h-3 border border-[#16313A]" /> {bn ? 'উন্নতি প্রয়োজন' : 'Need Improvement'}</span>
            <span className="inline-flex items-center gap-1"><span className="inline-block w-3 h-3 border border-[#16313A]" /> {bn ? 'দুর্বল' : 'Bad'}</span>
          </div>
        </div>
      </div>

      {showBarcode && (
        <div className="mt-2 pt-1.5 border-t border-dashed border-[#CBD5E1] flex items-center justify-between gap-2 print-avoid-break">
          <span className="text-[8px] text-[#526B73]">
            {bn ? 'যাচাইকরণ কোড (স্ক্যান করে সত্যতা যাচাই করুন)' : 'Scan QR code or verify ID to confirm authenticity'}
          </span>
          <VerificationBarcodeSvg value={verify.id} height={18} />
        </div>
      )}

      {/* 3 Signatures: Class Teacher, Guardian, Head Teacher */}
      <div className="mt-7 pt-2 grid grid-cols-3 gap-10 text-center text-[10px] items-end print-avoid-break">
        <div>
          <div className="h-6 flex items-end justify-center mb-0.5">
            {classTeacher?.signatureDataUrl && (
              <img src={classTeacher.signatureDataUrl} alt="Class Teacher signature" className="max-h-full mx-auto object-contain" />
            )}
          </div>
          <div className="border-t border-[#16313A] pt-1 font-semibold leading-tight">
            {classTeacher?.name ? (
              <>
                <div>{classTeacher.name}</div>
                <div className="text-[8.5px] font-normal text-[#526B73]">{bn ? 'শ্রেণি শিক্ষক' : 'Class Teacher'}</div>
              </>
            ) : bn ? 'শ্রেণি শিক্ষক' : 'Class Teacher'}
          </div>
        </div>
        <div>
          <div className="h-6 mb-0.5" />
          <div className="border-t border-[#16313A] pt-1 font-semibold leading-tight">
            {bn ? 'অভিভাবক' : 'Guardian'}
          </div>
        </div>
        <div>
          <div className="h-6 flex items-end justify-center mb-0.5">
            {settings.signatureDataUrl && (
              <img src={settings.signatureDataUrl} alt="Head Teacher signature" className="max-h-full mx-auto object-contain" />
            )}
          </div>
          <div className="border-t border-[#16313A] pt-1 font-semibold leading-tight">
            {settings.headTeacherName ? (
              <>
                <div>{settings.headTeacherName}</div>
                <div className="text-[8.5px] font-normal text-[#526B73]">{bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}</div>
              </>
            ) : bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}
          </div>
        </div>
      </div>
      <PrintCreditLine settings={settings} compact />
    </div>
  );
};
