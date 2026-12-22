import React from 'react';
import { GraduationCap } from 'lucide-react';
import { Language, SchoolSettings, StudentExamResult, Subject } from '../domain/types';
import { toBanglaDigits } from '../domain/utils';
import { PrintCreditLine } from '../components/PrintCreditLine';

interface TabulationSheetTemplateProps {
  results: StudentExamResult[];
  subjects: Subject[];
  settings: SchoolSettings;
  examName: string;
  year: string;
  className: string;
  section: string;
  langOverride?: Language;
}

interface SubjectColumnGroup {
  key: string;
  labelBn: string;
  labelEn: string;
  subjects: Subject[];
}

/**
 * Wide landscape Tabulation Sheet (ট্যাবুলেশন শিট) — Image 1 format:
 * Centered school header, left logo, exam badge, full-width bordered table with
 * Roll, Name, subjects (including Bangla/English 1st & 2nd combined headers),
 * Total, GPA, Grade, Result, Position, and Remarks.
 * No QR/barcode.
 */
export const TabulationSheetTemplate: React.FC<TabulationSheetTemplateProps> = ({
  results,
  subjects,
  settings,
  examName,
  year,
  className,
  section,
  langOverride,
}) => {
  const bn = (langOverride ?? settings.language) === 'bn';
  const num = (v: number | string) => (bn ? toBanglaDigits(String(v)) : String(v));
  const schoolName = bn
    ? settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম'
    : settings.schoolName || settings.schoolNameBn || 'School Name';
  const classTeacher = settings.classTeachers?.[className];

  const priorityScore = (s: Subject) => {
    const n = `${s.name} ${s.nameBn ?? ''}`.toLowerCase();
    if (n.includes('bangla') && (n.includes('1') || n.includes('১'))) return 1;
    if (n.includes('bangla') && (n.includes('2') || n.includes('২'))) return 2;
    if (n.includes('english') && (n.includes('1') || n.includes('১'))) return 3;
    if (n.includes('english') && (n.includes('2') || n.includes('২'))) return 4;
    if (n.includes('math') && !n.includes('higher')) return 5;
    if (n.includes('global') || n.includes('bgs') || n.includes('বাউবি') || n.includes('বিশ্বপরিচয়')) return 6;
    if (n.includes('religion') || n.includes('islam') || n.includes('ধর্ম')) return 7;
    if (n.includes('ict') || n.includes('তথ্য')) return 8;
    if (n.includes('agri') || n.includes('কৃষি')) return 9;
    if (n.includes('science') || n.includes('physics') || n.includes('chemistry') || n.includes('biology') || n.includes('বিজ্ঞান')) return 10;
    return 20 + s.sortOrder;
  };

  const orderedSubjects = [...subjects]
    .filter((s) => !s.deletedAt)
    .sort((a, b) => priorityScore(a) - priorityScore(b) || a.sortOrder - b.sortOrder);

  const shortSubjectLabel = (s: Subject, insideGroup = false) => {
    if (insideGroup) {
      const n = `${s.name} ${s.nameBn ?? ''}`.toLowerCase();
      if (n.includes('1') || n.includes('১') || n.includes('first')) return bn ? '১ম' : '1st';
      if (n.includes('2') || n.includes('২') || n.includes('second')) return bn ? '২য়' : '2nd';
    }
    if (bn && s.nameBn) {
      if (s.nameBn.includes('বাংলা ১ম')) return 'বাংলা ১ম';
      if (s.nameBn.includes('বাংলা ২')) return 'বাংলা ২য়';
      if (s.nameBn.includes('ইংরেজি ১ম')) return 'ইংরেজি ১ম';
      if (s.nameBn.includes('ইংরেজি ২')) return 'ইংরেজি ২য়';
      if (s.nameBn.includes('বাউবি')) return 'বাউবি';
      if (s.nameBn.includes('তথ্য')) return 'আইসিটি';
      if (s.nameBn.includes('ধর্ম')) return 'ধর্ম';
      if (s.nameBn.includes('কৃষি')) return 'কৃষি';
      return s.nameBn;
    }
    return s.name;
  };

  const detectPairKey = (s: Subject): { key: string; labelBn: string; labelEn: string } | null => {
    if (s.pairedSubjectGroup) {
      const g = s.pairedSubjectGroup.toLowerCase();
      if (g.includes('bangla') || g.includes('বাংলা')) return { key: 'bangla', labelBn: 'বাংলা', labelEn: 'Bangla' };
      if (g.includes('english') || g.includes('ইংরেজি')) return { key: 'english', labelBn: 'ইংরেজি', labelEn: 'English' };
      return { key: s.pairedSubjectGroup, labelBn: s.pairedSubjectGroup, labelEn: s.pairedSubjectGroup };
    }
    const n = `${s.name} ${s.nameBn ?? ''}`.toLowerCase();
    if (n.includes('bangla') || n.includes('বাংলা')) return { key: 'bangla', labelBn: 'বাংলা', labelEn: 'Bangla' };
    if (n.includes('english') || n.includes('ইংরেজি')) return { key: 'english', labelBn: 'ইংরেজি', labelEn: 'English' };
    return null;
  };

  // Build combined header groups (e.g., Bangla -> [1st, 2nd], English -> [1st, 2nd])
  const headerGroups: SubjectColumnGroup[] = [];
  for (const sub of orderedSubjects) {
    const pair = detectPairKey(sub);
    if (pair) {
      const prev = headerGroups[headerGroups.length - 1];
      if (prev && prev.key === pair.key && prev.subjects.length < 2) {
        prev.subjects.push(sub);
        continue;
      }
      headerGroups.push({
        key: pair.key,
        labelBn: pair.labelBn,
        labelEn: pair.labelEn,
        subjects: [sub],
      });
    } else {
      headerGroups.push({
        key: sub.id,
        labelBn: shortSubjectLabel(sub),
        labelEn: sub.name,
        subjects: [sub],
      });
    }
  }
  const hasCombinedGroup = headerGroups.some((g) => g.subjects.length > 1);

  return (
    <div className="print-landscape bg-white text-[#16313A] border-2 border-[#0E5A61] rounded-md p-4 max-w-full mx-auto">
      {/* Header: Left logo + Centered school identity + Exam badge */}
      <div className="grid grid-cols-[64px_1fr_64px] items-center gap-3 border-b-2 border-[#0E5A61] pb-2.5 mb-2.5 print-avoid-break">
        <div className="flex items-center justify-center">
          {settings.logoDataUrl ? (
            <img src={settings.logoDataUrl} alt="School Logo" className="w-14 h-14 object-contain" />
          ) : (
            <div className="w-12 h-12 rounded-full border-2 border-[#0E5A61] flex items-center justify-center text-[#0E5A61]">
              <GraduationCap className="w-7 h-7" />
            </div>
          )}
        </div>
        <div className="text-center min-w-0">
          <h2 className="text-lg sm:text-xl font-bold text-[#0E5A61] leading-tight">{schoolName}</h2>
          <p className="text-[10px] text-[#526B73]">
            {settings.address}
            {settings.eiin ? ` · EIIN: ${num(settings.eiin)}` : ''}
            {settings.boardName ? ` · ${bn ? 'বোর্ড' : 'Board'}: ${settings.boardName}` : ''}
          </p>
          <div className="mt-1 inline-block bg-[#0E5A61] text-white px-4 py-0.5 rounded-full text-[10.5px] font-bold tracking-wide">
            {bn
              ? `ট্যাবুলেশন শিট — ${examName} (${num(year)}) · শ্রেণি: ${className} (${section})`
              : `Tabulation Sheet — ${examName} (${year}) · Class: ${className} (${section})`}
          </div>
        </div>
        <div className="text-right text-[9px] font-mono text-[#526B73]">
          <div>{bn ? 'মোট:' : 'Total:'}</div>
          <div className="font-bold text-[#0E5A61] text-xs">{num(results.length)}</div>
        </div>
      </div>

      {/* Full-width bordered matrix with combined 1st/2nd paper headers */}
      <div className="overflow-x-auto table-scroll">
        <table className="w-full text-[9px] border border-[#16313A]/70 border-collapse">
          <thead>
            <tr className="bg-[#0E5A61] text-white">
              <th rowSpan={hasCombinedGroup ? 2 : 1} className="border border-white/30 px-1.5 py-1.5 text-center w-9">
                {bn ? 'রোল' : 'Roll'}
              </th>
              <th rowSpan={hasCombinedGroup ? 2 : 1} className="border border-white/30 px-2 py-1.5 text-left min-w-[125px]">
                {bn ? 'শিক্ষার্থীর নাম' : 'Student Name'}
              </th>
              {headerGroups.map((grp) =>
                grp.subjects.length > 1 ? (
                  <th
                    key={grp.key}
                    colSpan={grp.subjects.length}
                    className="border border-white/30 px-1 py-1 text-center font-bold bg-[#0A4349]"
                  >
                    {bn ? grp.labelBn : grp.labelEn}
                  </th>
                ) : (
                  <th
                    key={grp.key}
                    rowSpan={hasCombinedGroup ? 2 : 1}
                    className="border border-white/30 px-1 py-1 text-center min-w-[42px]"
                  >
                    <div className="leading-tight font-semibold">
                      {bn ? grp.labelBn : grp.labelEn}
                    </div>
                    <div className="text-[7.5px] font-normal opacity-85">
                      ({grp.subjects[0].writtenMax + grp.subjects[0].mcqMax + grp.subjects[0].practicalMax})
                      {grp.subjects[0].isFourthSubject ? (bn ? ' ৪র্থ' : ' 4th') : ''}
                    </div>
                  </th>
                )
              )}
              <th rowSpan={hasCombinedGroup ? 2 : 1} className="border border-white/30 px-1.5 py-1.5 text-center">
                {bn ? 'মোট' : 'Total'}
              </th>
              <th rowSpan={hasCombinedGroup ? 2 : 1} className="border border-white/30 px-1.5 py-1.5 text-center">
                GPA
              </th>
              <th rowSpan={hasCombinedGroup ? 2 : 1} className="border border-white/30 px-1.5 py-1.5 text-center">
                {bn ? 'গ্রেড' : 'Grade'}
              </th>
              <th rowSpan={hasCombinedGroup ? 2 : 1} className="border border-white/30 px-1.5 py-1.5 text-center">
                {bn ? 'ফলাফল' : 'Result'}
              </th>
              <th rowSpan={hasCombinedGroup ? 2 : 1} className="border border-white/30 px-1.5 py-1.5 text-center">
                {bn ? 'মেধাক্রম' : 'Position'}
              </th>
              <th rowSpan={hasCombinedGroup ? 2 : 1} className="border border-white/30 px-1.5 py-1.5 text-left min-w-[85px]">
                {bn ? 'মন্তব্য' : 'Remarks'}
              </th>
            </tr>
            {hasCombinedGroup && (
              <tr className="bg-[#E6F1F2] text-[#0A4349]">
                {headerGroups
                  .filter((g) => g.subjects.length > 1)
                  .flatMap((g) =>
                    g.subjects.map((sub) => (
                      <th key={sub.id} className="border border-[#16313A]/40 px-1 py-0.5 text-center min-w-[36px] text-[8px] font-bold">
                        <div>{shortSubjectLabel(sub, true)}</div>
                        <div className="font-normal text-[7px] text-[#526B73]">
                          ({sub.writtenMax + sub.mcqMax + sub.practicalMax})
                        </div>
                      </th>
                    ))
                  )}
              </tr>
            )}
          </thead>
          <tbody>
            {results.map((r) => {
              const bySubId = new Map(r.subjectResults.map((sr) => [sr.subject.id, sr]));
              return (
                <tr key={r.student.id} className={r.status === 'Failed' ? 'bg-[#FDF2F2]/75' : ''}>
                  <td className="border border-[#16313A]/45 px-1 py-1 text-center font-mono font-semibold">
                    {num(r.student.roll)}
                  </td>
                  <td className="border border-[#16313A]/45 px-1.5 py-1 font-medium truncate max-w-[140px]">
                    {r.student.name}
                  </td>
                  {orderedSubjects.map((sub) => {
                    const sr = bySubId.get(sub.id);
                    if (!sr || sr.missing) {
                      return <td key={sub.id} className="border border-[#16313A]/45 px-1 py-1 text-center text-[#526B73]">—</td>;
                    }
                    if (sr.absent) {
                      return <td key={sub.id} className="border border-[#16313A]/45 px-1 py-1 text-center text-[#B3342F] font-bold">ABS</td>;
                    }
                    return (
                      <td
                        key={sub.id}
                        className={`border border-[#16313A]/45 px-1 py-1 text-center font-mono tabular-nums ${
                          sr.passed ? '' : 'text-[#B3342F] font-bold'
                        }`}
                      >
                        <div>{num(sr.subjectObtained)}</div>
                        <div className="text-[7px] opacity-80">{sr.letterGrade}</div>
                      </td>
                    );
                  })}
                  <td className="border border-[#16313A]/45 px-1 py-1 text-center font-mono font-bold tabular-nums">
                    {num(r.totalMarks)}
                  </td>
                  <td className="border border-[#16313A]/45 px-1 py-1 text-center font-mono font-bold text-[#0E5A61] tabular-nums">
                    {r.gpa.toFixed(2)}
                  </td>
                  <td className="border border-[#16313A]/45 px-1 py-1 text-center font-bold">{r.letterGrade}</td>
                  <td
                    className={`border border-[#16313A]/45 px-1 py-1 text-center font-semibold ${
                      r.status === 'Passed'
                        ? 'text-[#1D7A4D]'
                        : r.status === 'Failed'
                          ? 'text-[#B3342F]'
                          : 'text-[#9A6E10]'
                    }`}
                  >
                    {bn
                      ? r.status === 'Passed' ? 'উত্তীর্ণ' : r.status === 'Failed' ? 'অকৃতকার্য' : 'অসম্পূর্ণ'
                      : r.status}
                  </td>
                  <td className="border border-[#16313A]/45 px-1 py-1 text-center font-mono font-semibold">
                    {r.position ? `#${num(r.position)}` : '—'}
                  </td>
                  <td className="border border-[#16313A]/45 px-1.5 py-1 text-[8px] text-[#526B73]">
                    {r.failedSubjects.length > 0
                      ? `${bn ? 'ফেল' : 'Fail'}: ${r.failedSubjects.join(', ')}`
                      : r.missingSubjects.length > 0
                        ? `${bn ? 'অসম্পূর্ণ' : 'Inc'}: ${r.missingSubjects.length}`
                        : r.optionalBonusGp > 0
                          ? `${bn ? '৪র্থ' : '4th'} +${r.optionalBonusGp.toFixed(2)}`
                          : bn ? 'সন্তোষজনক' : 'Satisfactory'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-8 grid grid-cols-3 gap-6 text-center text-[10px] items-end print-avoid-break">
        <div>
          <div className="h-6 flex items-end justify-center mb-0.5">
            {classTeacher?.signatureDataUrl && (
              <img src={classTeacher.signatureDataUrl} alt="Class Teacher signature" className="max-h-full mx-auto object-contain" />
            )}
          </div>
          <div className="border-t border-[#16313A] pt-1 font-medium leading-tight">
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
          <div className="border-t border-[#16313A] pt-1 font-medium">
            {bn ? 'পরীক্ষা নিয়ন্ত্রক' : 'Exam Controller'}
          </div>
        </div>
        <div>
          <div className="h-6 flex items-end justify-center mb-0.5">
            {settings.signatureDataUrl && (
              <img src={settings.signatureDataUrl} alt="Head Teacher signature" className="max-h-full mx-auto object-contain" />
            )}
          </div>
          <div className="border-t border-[#16313A] pt-1 font-medium leading-tight">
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
