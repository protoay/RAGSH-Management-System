import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { calculateSubjectResult, getSubjectsForClassSection } from '../../domain/calculations';
import { compareRoll, downloadTextFile, escapeCsvCell } from '../../domain/utils';
import { t } from '../../domain/i18n';

export const MarksMatrixPage: React.FC = () => {
  const { settings, students, subjects, allMarks, activeExamId, setActiveExamId, toast } = useApp();
  const lang = settings.language;
  const isBn = lang === 'bn';

  const [className, setClassName] = useState(settings.classes[0] ?? '6');
  const [section, setSection] = useState(settings.sections[0] ?? 'A');

  const roster = useMemo(
    () =>
      students
        .filter(
          (s) =>
            s.status === 'active' &&
            s.academicYear === settings.academicYear &&
            s.className === className &&
            s.section === section
        )
        .sort((a, b) => compareRoll(a.roll, b.roll)),
    [students, settings.academicYear, className, section]
  );

  const applicableSubjects = useMemo(
    () => getSubjectsForClassSection(subjects, className, section),
    [subjects, className, section]
  );

  const markLookup = useMemo(() => {
    const map = new Map<string, (typeof allMarks)[number]>();
    for (const m of allMarks) {
      if (m.academicYear === settings.academicYear && m.examId === activeExamId) {
        map.set(`${m.studentId}__${m.subjectId}`, m);
      }
    }
    return map;
  }, [allMarks, settings.academicYear, activeExamId]);

  const handleExportCsv = () => {
    const header = ['Roll', 'Student Name', ...applicableSubjects.map((s) => s.name)];
    const rows = [header.map(escapeCsvCell).join(',')];
    for (const stu of roster) {
      const cells = applicableSubjects.map((sub) => {
        const res = calculateSubjectResult(
          sub,
          markLookup.get(`${stu.id}__${sub.id}`),
          className,
          settings.monthlyCaEnabled,
          settings.gradingPolicy
        );
        if (res.missing) return 'INC';
        if (res.absent) return 'ABS';
        return `${res.subjectObtained} (${res.letterGrade})`;
      });
      rows.push([stu.roll, stu.name, ...cells].map(escapeCsvCell).join(','));
    }
    downloadTextFile(`marks-matrix-c${className}-${section}-${activeExamId}.csv`, rows.join('\n'), 'text/csv;charset=utf-8');
    toast('success', 'Marks matrix exported to CSV.');
  };

  return (
    <div className="space-y-5">
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'exam')}</label>
            <select value={activeExamId} onChange={(e) => setActiveExamId(e.target.value)} className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
              {settings.exams.map((ex) => <option key={ex.id} value={ex.id}>{isBn ? ex.nameBn || ex.name : ex.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'classLabel')}</label>
            <select value={className} onChange={(e) => setClassName(e.target.value)} className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
              {settings.classes.map((c) => <option key={c} value={c}>Class {c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">{t(lang, 'section')}</label>
            <select value={section} onChange={(e) => setSection(e.target.value)} className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
              {settings.sections.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]">
            <Download className="w-3.5 h-3.5" />
            {t(lang, 'exportCsv')}
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]">
            <Printer className="w-3.5 h-3.5" />
            {t(lang, 'print')}
          </button>
        </div>
      </div>

      <div className="print-landscape bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg overflow-hidden">
        <div className="print-only text-center py-3">
          <h2 className="text-lg font-bold">{settings.schoolNameBn || settings.schoolName}</h2>
          <p className="text-xs">All Subject Marks Matrix — Class {className} ({section}) · Year {settings.academicYear}</p>
        </div>
        <div className="overflow-auto table-scroll max-h-[70vh]">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] sticky top-0 z-20">
              <tr>
                <th className="sticky left-0 z-30 bg-[#F4F7F8] dark:bg-[#1B2E35] px-2.5 py-2.5 text-right font-semibold w-12">Roll</th>
                <th className="sticky left-12 z-30 bg-[#F4F7F8] dark:bg-[#1B2E35] px-2.5 py-2.5 text-left font-semibold min-w-[160px]">Student Name</th>
                {applicableSubjects.map((sub) => (
                  <th key={sub.id} className="px-2 py-2 text-center font-semibold min-w-[92px] border-l border-[#D4DEE1]/60 dark:border-[#274049]">
                    <div className="leading-tight">{sub.name}</div>
                    {sub.isFourthSubject && <div className="text-[10px] font-normal text-[#0E5A61] dark:text-[#7CD0D8]">4th</div>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
              {roster.length === 0 || applicableSubjects.length === 0 ? (
                <tr>
                  <td colSpan={2 + applicableSubjects.length} className="px-4 py-10 text-center text-sm text-[#526B73]">
                    No roster or subjects available for Class {className}-{section}.
                  </td>
                </tr>
              ) : (
                roster.map((stu) => (
                  <tr key={stu.id}>
                    <td className="sticky left-0 z-10 bg-white dark:bg-[#15242A] px-2.5 py-2 text-right font-mono tabular-nums font-medium border-r border-[#D4DEE1]/60 dark:border-[#274049]">
                      {stu.roll}
                    </td>
                    <td className="sticky left-12 z-10 bg-white dark:bg-[#15242A] px-2.5 py-2 font-medium truncate max-w-[180px] border-r border-[#D4DEE1]/60 dark:border-[#274049]">
                      {stu.name}
                    </td>
                    {applicableSubjects.map((sub) => {
                      const res = calculateSubjectResult(
                        sub,
                        markLookup.get(`${stu.id}__${sub.id}`),
                        className,
                        settings.monthlyCaEnabled,
                        settings.gradingPolicy
                      );
                      return (
                        <td key={sub.id} className="px-2 py-2 text-center font-mono tabular-nums border-l border-[#D4DEE1]/40 dark:border-[#274049]">
                          {res.missing ? (
                            <span className="text-[#526B73]">—</span>
                          ) : res.absent ? (
                            <span className="text-[#B3342F] font-semibold">ABS</span>
                          ) : (
                            <div className="leading-tight">
                              <div className={res.passed ? 'text-[#16313A] dark:text-[#E8F0F2]' : 'text-[#B3342F] font-semibold'}>
                                {res.subjectObtained}
                              </div>
                              <div className={`text-[10px] ${res.passed ? 'text-[#1D7A4D]' : 'text-[#B3342F]'}`}>
                                {res.letterGrade}
                              </div>
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
