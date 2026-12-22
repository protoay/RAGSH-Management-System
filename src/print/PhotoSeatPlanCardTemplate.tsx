import React from 'react';
import { GraduationCap } from 'lucide-react';
import { Language, SchoolSettings, Student } from '../domain/types';
import { toBanglaDigits } from '../domain/utils';
import { PrintCreditLine } from '../components/PrintCreditLine';

interface PhotoSeatPlanCardTemplateProps {
  students: Student[];
  settings: SchoolSettings;
  examName: string;
  defaultRoom?: string;
  langOverride?: Language;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/**
 * Multi-card Photo Seat Plan print sheet featuring school logo, ribbon badge,
 * student photo, name, class, section, group, roll, and admission/ID number.
 * Supports BN ↔ EN toggle. No QR/barcode.
 */
export const PhotoSeatPlanCardTemplate: React.FC<PhotoSeatPlanCardTemplateProps> = ({
  students,
  settings,
  examName,
  defaultRoom = '—',
  langOverride,
}) => {
  const bn = (langOverride ?? settings.language) === 'bn';
  const num = (v: number | string) => (bn ? toBanglaDigits(String(v)) : String(v));
  const schoolName = bn
    ? settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম'
    : settings.schoolName || settings.schoolNameBn || 'School Name';
  const schoolSub = bn
    ? settings.schoolNameBn && settings.schoolName ? settings.schoolName : ''
    : settings.schoolName && settings.schoolNameBn ? settings.schoolNameBn : '';
  const pages = chunk(students, 8);

  return (
    <div className="space-y-6">
      <div className="no-print text-xs text-[#526B73] bg-[#F4F7F8] dark:bg-[#1B2E35] border border-[#D4DEE1] dark:border-[#274049] rounded-lg px-3.5 py-2">
        {bn
          ? <>ফটো সিট প্ল্যান কার্ড: প্রতি পেজে <strong>৮টি কার্ড (২×৪ গ্রিড)</strong> · মোট শিক্ষার্থী: <strong>{num(students.length)}</strong> জন · মোট পেজ: <strong>{num(pages.length)}</strong> টি।</>
          : <>Photo Seat Plan Cards: <strong>8 cards per page (2×4 grid)</strong> · Total students: <strong>{students.length}</strong> · Pages: <strong>{pages.length}</strong>.</>}
      </div>

      {pages.map((pageStudents, pageIdx) => (
        <div
          key={`photo-seat-${pageIdx}`}
          className="bg-white text-[#16313A] mx-auto w-full max-w-[210mm] p-3 print:p-0"
          style={pageIdx < pages.length - 1 ? { pageBreakAfter: 'always' } : undefined}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-3">
            {pageStudents.map((stu) => {
              const idLabel = stu.admissionNo || stu.registrationNo || stu.id.slice(0, 8).toUpperCase();
              return (
                <article
                  key={stu.id}
                  className="print-avoid-break relative border-2 border-[#0E5A61] rounded-md overflow-hidden bg-white"
                >
                  <div className="bg-[#0A4349] text-white px-2.5 py-1.5 flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center shrink-0 overflow-hidden">
                      {settings.logoDataUrl ? (
                        <img src={settings.logoDataUrl} alt="Logo" className="w-6 h-6 object-contain" />
                      ) : (
                        <GraduationCap className="w-4 h-4 text-[#0E5A61]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-center">
                      <div className="text-[10.5px] font-bold leading-tight truncate">{schoolName}</div>
                      {schoolSub && (
                        <div className="text-[7px] text-white/80 leading-tight truncate">{schoolSub}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-center -mt-px">
                    <div className="relative bg-[#C68A19] text-white text-[8px] font-bold tracking-wide px-4 py-[2px] rounded-b-md shadow-sm">
                      {bn ? 'সিট প্ল্যান কার্ড' : 'Seat Plan Card'} · {examName} ({num(stu.academicYear)})
                    </div>
                  </div>

                  <div className="p-2.5 grid grid-cols-[62px_1fr] gap-2.5 items-center">
                    <div className="w-[62px] h-[74px] border-2 border-[#0E5A61]/40 rounded overflow-hidden bg-[#F4F7F8] flex items-center justify-center text-[8px] text-[#526B73]">
                      {stu.photoDataUrl ? (
                        <img src={stu.photoDataUrl} alt={stu.name} className="w-full h-full object-cover" />
                      ) : (
                        <span>{bn ? 'ছবি' : 'Photo'}</span>
                      )}
                    </div>

                    <div className="min-w-0 space-y-[3px] text-[9px] leading-tight">
                      <div className="text-[11px] font-bold text-[#0E5A61] truncate">{stu.name}</div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-[2px]">
                        <div>
                          <span className="text-[#526B73]">{bn ? 'শ্রেণি:' : 'Class:'} </span>
                          <strong>{num(stu.className)}</strong>
                        </div>
                        <div>
                          <span className="text-[#526B73]">{bn ? 'শাখা:' : 'Sec:'} </span>
                          <strong>{stu.section}</strong>
                        </div>
                        <div>
                          <span className="text-[#526B73]">{bn ? 'বিভাগ:' : 'Group:'} </span>
                          <strong className="truncate">{stu.group || (bn ? 'সাধারণ' : 'General')}</strong>
                        </div>
                        <div>
                          <span className="text-[#526B73]">{bn ? 'রোল:' : 'Roll:'} </span>
                          <strong className="text-[11px] font-mono text-[#0A4349]">{num(stu.roll)}</strong>
                        </div>
                      </div>
                      <div className="pt-0.5 flex items-center justify-between gap-1 border-t border-dashed border-[#CBD5D9]">
                        <span className="font-mono text-[8px] text-[#526B73] truncate">
                          ID: <strong className="text-[#16313A]">{idLabel}</strong>
                        </span>
                        <span className="text-[8px] font-semibold bg-[#E6F1F2] text-[#0E5A61] px-1.5 py-[1px] rounded shrink-0">
                          {stu.roomLabel || defaultRoom}{stu.seatLabel ? ` (${stu.seatLabel})` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <PrintCreditLine settings={settings} compact />
        </div>
      ))}
    </div>
  );
};
