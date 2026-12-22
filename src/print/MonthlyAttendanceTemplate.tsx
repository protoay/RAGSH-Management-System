import React from 'react';
import { SchoolSettings, Student } from '../domain/types';
import { toBanglaDigits } from '../domain/utils';

export type DailyMark = '' | 'P' | 'A' | 'L' | 'H';

interface MonthlyAttendanceTemplateProps {
  students: Student[];
  settings: SchoolSettings;
  className: string;
  section: string;
  monthLabel: string;
  year: string;
  records: Record<string, Record<number, DailyMark>>;
  interactive?: boolean;
  onToggleCell?: (studentId: string, day: number) => void;
}

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

export const MonthlyAttendanceTemplate: React.FC<MonthlyAttendanceTemplateProps> = ({
  students,
  settings,
  className,
  section,
  monthLabel,
  year,
  records,
  interactive = false,
  onToggleCell,
}) => {
  const schoolBn = settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম';

  return (
    <div className="print-landscape bg-white text-[#16313A] border border-[#16313A]/30 rounded-lg p-4 max-w-full mx-auto">
      <div className="text-center border-b-2 border-[#0E5A61] pb-2 mb-2.5">
        <h2 className="text-lg font-bold text-[#0E5A61]">{schoolBn}</h2>
        <p className="text-[11px] text-[#526B73]">
          {settings.address} {settings.eiin ? `· EIIN: ${toBanglaDigits(settings.eiin)}` : ''}
        </p>
        <p className="text-xs font-bold mt-0.5">
          মাসিক হাজিরা রেজিস্টার (Monthly Attendance Register) — {monthLabel} {toBanglaDigits(year)} · শ্রেণি: {className} ({section})
        </p>
      </div>

      <div className="overflow-x-auto table-scroll">
        <table className="w-full text-[9px] border border-[#16313A]/60 border-collapse">
          <thead>
            <tr className="bg-[#E6F1F2]">
              <th className="border border-[#16313A]/50 px-1 py-1 text-center w-8">রোল</th>
              <th className="border border-[#16313A]/50 px-1.5 py-1 text-left min-w-[125px]">শিক্ষার্থীর নাম</th>
              {DAYS.map((d) => (
                <th key={d} className="border border-[#16313A]/45 px-0.5 py-1 text-center w-5 font-mono">
                  {d}
                </th>
              ))}
              <th className="border border-[#16313A]/50 px-1 py-1 text-center bg-[#D9ECE2] w-8">উপঃ</th>
              <th className="border border-[#16313A]/50 px-1 py-1 text-center bg-[#F7DFDE] w-8">অনুঃ</th>
              <th className="border border-[#16313A]/50 px-1 py-1 text-center w-9">%</th>
            </tr>
          </thead>
          <tbody>
            {students.map((stu) => {
              const rowMap = records[stu.id] ?? {};
              let present = 0;
              let absent = 0;
              for (const d of DAYS) {
                const v = rowMap[d];
                if (v === 'P' || v === 'L') present++;
                if (v === 'A') absent++;
              }
              const working = present + absent;
              const pct = working > 0 ? Math.round((present / working) * 100) : null;

              return (
                <tr key={stu.id}>
                  <td className="border border-[#16313A]/45 px-1 py-1 text-center font-mono font-semibold">
                    {stu.roll}
                  </td>
                  <td className="border border-[#16313A]/45 px-1.5 py-1 font-medium truncate max-w-[140px]">
                    {stu.name}
                  </td>
                  {DAYS.map((d) => {
                    const val = rowMap[d] ?? '';
                    const colorClass =
                      val === 'P'
                        ? 'text-[#1D7A4D] font-bold'
                        : val === 'A'
                          ? 'text-[#B3342F] font-bold bg-[#FDF2F2]'
                          : val === 'L'
                            ? 'text-[#9A6E10] font-bold'
                            : val === 'H'
                              ? 'bg-[#E9EEF0] text-[#526B73]'
                              : '';
                    return (
                      <td
                        key={d}
                        onClick={interactive && onToggleCell ? () => onToggleCell(stu.id, d) : undefined}
                        className={`border border-[#16313A]/40 px-0.5 py-1 text-center font-mono select-none ${colorClass} ${
                          interactive ? 'cursor-pointer hover:bg-[#E6F1F2]' : ''
                        }`}
                      >
                        {val}
                      </td>
                    );
                  })}
                  <td className="border border-[#16313A]/45 px-1 py-1 text-center font-mono font-semibold text-[#1D7A4D]">
                    {working > 0 ? present : ''}
                  </td>
                  <td className="border border-[#16313A]/45 px-1 py-1 text-center font-mono font-semibold text-[#B3342F]">
                    {working > 0 ? absent : ''}
                  </td>
                  <td className="border border-[#16313A]/45 px-1 py-1 text-center font-mono">
                    {pct !== null ? `${pct}%` : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-2.5 flex flex-wrap justify-between items-end text-[10px] text-[#526B73]">
        <div>নির্দেশিকা: P = উপস্থিত, A = অনুপস্থিত, L = বিলম্ব/ছুটি, H = বন্ধ (ক্লিক করে পরিবর্তন করুন)</div>
        <div className="grid grid-cols-2 gap-10 text-center text-[#16313A] pt-6">
          <div className="border-t border-[#16313A] pt-1 px-4">শ্রেণি শিক্ষক</div>
          <div className="border-t border-[#16313A] pt-1 px-4">{settings.headTeacherName || 'প্রধান শিক্ষক'}</div>
        </div>
      </div>
    </div>
  );
};
