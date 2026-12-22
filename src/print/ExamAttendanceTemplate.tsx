import React from 'react';
import { GraduationCap } from 'lucide-react';
import { SchoolSettings, Student } from '../domain/types';
import { toBanglaDigits } from '../domain/utils';

export interface AttendanceDateColumn {
  id: string;
  dateLabel: string;
  subjectLabel: string;
}

interface ExamAttendanceTemplateProps {
  students: Student[];
  settings: SchoolSettings;
  examName: string;
  className: string;
  section: string;
  roomName: string;
  columns: AttendanceDateColumn[];
}

export const ExamAttendanceTemplate: React.FC<ExamAttendanceTemplateProps> = ({
  students,
  settings,
  examName,
  className,
  section,
  roomName,
  columns,
}) => {
  const schoolBn = settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম';

  return (
    <div className="print-landscape bg-white text-[#16313A] border border-[#16313A]/30 rounded-lg p-5 max-w-full mx-auto">
      <div className="flex items-center justify-center gap-3 border-b-2 border-[#0E5A61] pb-2.5 mb-3">
        {settings.logoDataUrl ? (
          <img src={settings.logoDataUrl} alt="Logo" className="w-12 h-12 object-contain" />
        ) : (
          <GraduationCap className="w-10 h-10 text-[#0E5A61]" />
        )}
        <div className="text-center">
          <h2 className="text-lg font-bold text-[#0E5A61]">{schoolBn}</h2>
          <p className="text-[11px] text-[#526B73]">
            {settings.address}
            {settings.eiin ? ` · EIIN: ${toBanglaDigits(settings.eiin)}` : ''}
          </p>
          <p className="text-xs font-bold mt-0.5 text-[#16313A]">
            পরীক্ষার হাজিরা শিট (Exam Attendance Sheet) — {examName} ({toBanglaDigits(settings.academicYear)})
          </p>
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-2 text-xs mb-2.5 font-medium">
        <span>শ্রেণি: <strong>{className}</strong></span>
        <span>শাখা: <strong>{section}</strong></span>
        <span>কক্ষ নং: <strong>{roomName || '—'}</strong></span>
        <span>মোট পরীক্ষার্থী: <strong>{toBanglaDigits(students.length)} জন</strong></span>
      </div>

      <table className="w-full text-[11px] border border-[#16313A]/60 border-collapse">
        <thead>
          <tr className="bg-[#E6F1F2]">
            <th className="border border-[#16313A]/50 px-1.5 py-1.5 w-10 text-center">ক্রঃ</th>
            <th className="border border-[#16313A]/50 px-1.5 py-1.5 w-14 text-center">রোল</th>
            <th className="border border-[#16313A]/50 px-2 py-1.5 text-left min-w-[160px]">শিক্ষার্থীর নাম</th>
            {columns.map((col) => (
              <th key={col.id} className="border border-[#16313A]/50 px-1 py-1 text-center min-w-[76px]">
                <div className="text-[10px] font-bold">{col.dateLabel || 'তারিখ'}</div>
                <div className="text-[9px] font-normal text-[#526B73]">{col.subjectLabel || 'স্বাক্ষর'}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {students.map((stu, idx) => (
            <tr key={stu.id}>
              <td className="border border-[#16313A]/45 px-1.5 py-2 text-center font-mono tabular-nums">
                {toBanglaDigits(idx + 1)}
              </td>
              <td className="border border-[#16313A]/45 px-1.5 py-2 text-center font-mono tabular-nums font-semibold">
                {toBanglaDigits(stu.roll)}
              </td>
              <td className="border border-[#16313A]/45 px-2 py-2 font-medium">{stu.name}</td>
              {columns.map((col) => (
                <td key={col.id} className="border border-[#16313A]/45 px-1 py-2 text-center text-[10px] text-[#526B73]" />
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-[#F4F7F8] text-[10px] font-semibold">
            <td colSpan={3} className="border border-[#16313A]/45 px-2 py-1.5 text-right">মোট উপস্থিত (Present):</td>
            {columns.map((col) => <td key={col.id} className="border border-[#16313A]/45 px-1 py-1.5" />)}
          </tr>
          <tr className="bg-[#F4F7F8] text-[10px] font-semibold">
            <td colSpan={3} className="border border-[#16313A]/45 px-2 py-1.5 text-right">মোট অনুপস্থিত (Absent):</td>
            {columns.map((col) => <td key={col.id} className="border border-[#16313A]/45 px-1 py-1.5" />)}
          </tr>
          <tr className="bg-[#F4F7F8] text-[10px] font-semibold">
            <td colSpan={3} className="border border-[#16313A]/45 px-2 py-2 text-right">কক্ষ পরিদর্শকের স্বাক্ষর:</td>
            {columns.map((col) => <td key={col.id} className="border border-[#16313A]/45 px-1 py-2" />)}
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
