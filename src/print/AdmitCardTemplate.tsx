import React from 'react';
import { GraduationCap } from 'lucide-react';
import { Language, SchoolSettings, Student } from '../domain/types';
import { toBanglaDigits } from '../domain/utils';
import { PrintCreditLine } from '../components/PrintCreditLine';

export interface RoutineRow {
  id: string;
  date: string;
  day: string;
  time: string;
  subject: string;
  code: string;
}

export type AdmitCardPreset = 'compact-4up' | 'single-detailed' | 'bordered';

interface AdmitCardTemplateProps {
  students: Student[];
  settings: SchoolSettings;
  examName: string;
  routine: RoutineRow[];
  instructions: string[];
  defaultRoom?: string;
  preset?: AdmitCardPreset;
  langOverride?: Language;
}

function chunkStudents(list: Student[], size: number): Student[][] {
  const pages: Student[][] = [];
  for (let i = 0; i < list.length; i += size) {
    pages.push(list.slice(i, i + size));
  }
  return pages;
}

/**
 * Admit Card print template (প্রবেশপত্র) — Image 8 format:
 * - Outer double/clean frame
 * - Student bio block + right passport photo
 * - Exam routine table (Date, Day, Time, Subject)
 * - Numbered instructions
 * - Bottom 3 signature slots: Class Teacher (auto-loaded by class), Exam Controller, Head Teacher
 * - Supports one-click BN ↔ EN toggle. No QR/barcode.
 */
export const AdmitCardTemplate: React.FC<AdmitCardTemplateProps> = ({
  students,
  settings,
  examName,
  routine,
  instructions,
  defaultRoom = '—',
  preset = 'compact-4up',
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

  const renderSignatures = (
    stu: Student,
    wrapperClass: string,
    imgBoxClass: string,
    borderClass = 'pt-1'
  ) => {
    const classTeacher = settings.classTeachers?.[stu.className];
    return (
      <div className={wrapperClass}>
        <div>
          <div className={`${imgBoxClass} flex items-end justify-center`}>
            {classTeacher?.signatureDataUrl && (
              <img src={classTeacher.signatureDataUrl} alt="Class Teacher Signature" className="max-h-full object-contain" />
            )}
          </div>
          <div className={`border-t border-[#16313A] ${borderClass} font-semibold leading-tight truncate`}>
            {classTeacher?.name ? classTeacher.name : bn ? 'শ্রেণি শিক্ষক' : 'Class Teacher'}
          </div>
          {classTeacher?.name && (
            <div className="text-[0.85em] text-[#526B73] leading-tight">
              {bn ? 'শ্রেণি শিক্ষক' : 'Class Teacher'}
            </div>
          )}
        </div>
        <div>
          <div className={imgBoxClass} />
          <div className={`border-t border-[#16313A] ${borderClass} font-semibold leading-tight`}>
            {bn ? 'পরীক্ষা নিয়ন্ত্রক' : 'Exam Controller'}
          </div>
        </div>
        <div>
          <div className={`${imgBoxClass} flex items-end justify-center`}>
            {settings.signatureDataUrl && (
              <img src={settings.signatureDataUrl} alt="Head Teacher Signature" className="max-h-full object-contain" />
            )}
          </div>
          <div className={`border-t border-[#16313A] ${borderClass} font-semibold leading-tight truncate`}>
            {settings.headTeacherName || (bn ? 'প্রধান শিক্ষক' : 'Head Teacher')}
          </div>
          {settings.headTeacherName && (
            <div className="text-[0.85em] text-[#526B73] leading-tight">
              {bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}
            </div>
          )}
        </div>
      </div>
    );
  };

  // 1. Detailed Single-Page (Image 8 exact layout)
  if (preset === 'single-detailed') {
    return (
      <div className="space-y-6">
        <div className="no-print text-xs text-[#526B73] bg-[#F4F7F8] dark:bg-[#1B2E35] border border-[#D4DEE1] dark:border-[#274049] rounded-lg px-3.5 py-2">
          {bn
            ? <>প্রিন্ট প্রিসেট: <strong>বিস্তারিত একক-পৃষ্ঠা প্রবেশপত্র (ডাবল ফ্রেম)</strong> · প্রতি পেজে ১টি · মোট শিক্ষার্থী: <strong>{num(students.length)}</strong> জন।</>
            : <>Print preset: <strong>Detailed Single-Page Admit Card (Double Frame)</strong> · 1 per page · Total students: <strong>{students.length}</strong>.</>}
        </div>
        {students.map((stu, idx) => (
          <article
            key={stu.id}
            className="print-avoid-break bg-white text-[#16313A] mx-auto w-full max-w-[210mm] border-[3px] border-double border-[#0A4349] rounded-md p-6 sm:p-8 space-y-5"
            style={idx < students.length - 1 ? { pageBreakAfter: 'always' } : undefined}
          >
            {/* Header */}
            <div className="grid grid-cols-[72px_1fr_84px] gap-4 items-center border-b-2 border-[#0A4349] pb-4">
              <div className="flex flex-col items-center">
                {settings.logoDataUrl ? (
                  <img src={settings.logoDataUrl} alt="Logo" className="w-16 h-16 object-contain" />
                ) : (
                  <div className="w-16 h-16 rounded-full border-2 border-[#0A4349] flex items-center justify-center text-[#0A4349]">
                    <GraduationCap className="w-8 h-8" />
                  </div>
                )}
              </div>
              <div className="text-center">
                <h2 className="text-2xl font-bold text-[#0A4349] leading-tight">{schoolName}</h2>
                {schoolSub && <div className="text-xs font-semibold text-[#16313A]">{schoolSub}</div>}
                <div className="text-xs text-[#526B73] mt-0.5">
                  {settings.address}
                  {settings.eiin ? ` · EIIN: ${num(settings.eiin)}` : ''}
                </div>
                <div className="mt-2 inline-block bg-[#0A4349] text-[#FDE68A] px-5 py-1 rounded-full text-xs font-bold tracking-wide">
                  {bn
                    ? `প্রবেশপত্র — ${examName} (${num(stu.academicYear)})`
                    : `ADMIT CARD — ${examName} (${stu.academicYear})`}
                </div>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className="w-[76px] h-[92px] border-2 border-[#0A4349] rounded overflow-hidden bg-[#F4F7F8] flex items-center justify-center text-[9px] text-[#526B73]">
                  {stu.photoDataUrl ? (
                    <img src={stu.photoDataUrl} alt={stu.name} className="w-full h-full object-cover" />
                  ) : (
                    <span>{bn ? 'ছবি' : 'Photo'}</span>
                  )}
                </div>
                <div className="w-[76px] h-[22px] border border-[#16313A]/40 rounded-[2px] bg-white flex items-center justify-center text-[7px] text-[#526B73] overflow-hidden">
                  {stu.signatureDataUrl ? (
                    <img src={stu.signatureDataUrl} alt="Student signature" className="h-full object-contain" />
                  ) : (
                    <span>{bn ? 'স্বাক্ষর' : 'Signature'}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Student Bio Block */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs bg-[#F4F7F8] border border-[#D4DEE1] rounded-md p-4">
              <div className="col-span-2">{bn ? 'শিক্ষার্থীর নাম:' : 'Student Name:'} <strong className="text-sm text-[#0A4349]">{stu.name}</strong></div>
              <div>{bn ? 'রোল নং:' : 'Roll No:'} <strong className="font-mono text-sm text-[#0A4349]">{num(stu.roll)}</strong></div>
              <div>{bn ? 'পিতার নাম:' : 'Father:'} <span>{stu.fatherName || '—'}</span></div>
              <div>{bn ? 'মাতার নাম:' : 'Mother:'} <span>{stu.motherName || '—'}</span></div>
              <div>{bn ? 'শ্রেণি / শাখা:' : 'Class / Sec:'} <strong>{stu.className} / {stu.section}</strong></div>
              <div>{bn ? 'বিভাগ:' : 'Group:'} <span>{stu.group || (bn ? 'সাধারণ' : 'General')}</span></div>
              <div>{bn ? 'ভর্তি / রেজি. নং:' : 'Adm / Reg No:'} <span className="font-mono">{stu.admissionNo || stu.registrationNo || '—'}</span></div>
              <div>{bn ? 'কক্ষ / আসন:' : 'Room / Seat:'} <strong>{stu.roomLabel || defaultRoom}{stu.seatLabel ? ` (${stu.seatLabel})` : ''}</strong></div>
            </div>

            {/* Exam Routine Table (Date, Day, Time, Subject) */}
            <div>
              <h3 className="text-xs font-bold text-[#0A4349] uppercase tracking-wider mb-1.5">
                {bn ? 'পরীক্ষার সময়সূচি' : 'Exam Schedule'}
              </h3>
              <table className="w-full text-[11px] border border-[#16313A]/50 border-collapse">
                <thead>
                  <tr className="bg-[#E6F1F2] text-[#0A4349]">
                    <th className="border border-[#16313A]/35 px-2.5 py-1.5 text-left w-[20%]">{bn ? 'তারিখ' : 'Date'}</th>
                    <th className="border border-[#16313A]/35 px-2.5 py-1.5 text-left w-[18%]">{bn ? 'বার' : 'Day'}</th>
                    <th className="border border-[#16313A]/35 px-2.5 py-1.5 text-left w-[20%]">{bn ? 'সময়' : 'Time'}</th>
                    <th className="border border-[#16313A]/35 px-2.5 py-1.5 text-left">{bn ? 'বিষয়' : 'Subject'}</th>
                  </tr>
                </thead>
                <tbody>
                  {routine.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="border border-[#16313A]/35 px-2 py-3 text-center text-[#526B73]">
                        {bn ? 'পরীক্ষার রুটিন যোগ করুন' : 'Add exam routine rows'}
                      </td>
                    </tr>
                  ) : (
                    routine.map((row) => (
                      <tr key={row.id}>
                        <td className="border border-[#16313A]/35 px-2.5 py-1.5 tabular-nums">{row.date}</td>
                        <td className="border border-[#16313A]/35 px-2.5 py-1.5">{row.day}</td>
                        <td className="border border-[#16313A]/35 px-2.5 py-1.5 tabular-nums">{row.time}</td>
                        <td className="border border-[#16313A]/35 px-2.5 py-1.5 font-medium">
                          {row.subject}
                          {row.code ? <span className="ml-1.5 text-[9.5px] font-mono text-[#526B73]">({row.code})</span> : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Numbered Instructions */}
            {instructions.length > 0 && (
              <div className="border border-[#D4DEE1] rounded-md p-3.5 text-xs space-y-1">
                <div className="font-bold text-[#0A4349]">
                  {bn ? 'পরীক্ষার্থীদের জন্য নির্দেশাবলি:' : 'Instructions for Examinees:'}
                </div>
                <ol className="list-decimal list-inside space-y-0.5 text-[#526B73]">
                  {instructions.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ol>
              </div>
            )}

            {/* 3 Signatures */}
            {renderSignatures(stu, 'pt-8 grid grid-cols-3 gap-8 text-center text-xs items-start', 'h-8 mb-0.5')}
            <PrintCreditLine settings={settings} />
          </article>
        ))}
      </div>
    );
  }

  // 2. Decorative Double-Bordered (2 per page)
  if (preset === 'bordered') {
    const borderedPages = chunkStudents(students, 2);
    return (
      <div className="space-y-6">
        <div className="no-print text-xs text-[#526B73] bg-[#F4F7F8] dark:bg-[#1B2E35] border border-[#D4DEE1] dark:border-[#274049] rounded-lg px-3.5 py-2">
          {bn
            ? <>প্রিন্ট প্রিসেট: <strong>বর্ডারযুক্ত প্রবেশপত্র</strong> · প্রতি পেজে ২টি কার্ড · মোট শিক্ষার্থী: <strong>{num(students.length)}</strong> জন · মোট পেজ: <strong>{num(borderedPages.length)}</strong> টি।</>
            : <>Print preset: <strong>Decorative Bordered Admit Card</strong> · 2 per page · Total students: <strong>{students.length}</strong> · Pages: <strong>{borderedPages.length}</strong>.</>}
        </div>
        {borderedPages.map((pageStudents, pageIdx) => (
          <div
            key={`bordered-admit-${pageIdx}`}
            className="bg-white text-[#16313A] mx-auto w-full max-w-[210mm] space-y-4 print:space-y-3"
            style={pageIdx < borderedPages.length - 1 ? { pageBreakAfter: 'always' } : undefined}
          >
            {pageStudents.map((stu) => (
              <article
                key={stu.id}
                className="print-avoid-break relative p-1.5 bg-white border-[3px] border-double border-[#0A4349] rounded-md"
              >
                <div className="border border-[#C68A19] rounded-sm p-3.5 space-y-2.5">
                  <div className="grid grid-cols-[56px_1fr_68px] gap-3 items-center border-b-2 border-[#0E5A61] pb-2">
                    <div className="flex items-center justify-center">
                      {settings.logoDataUrl ? (
                        <img src={settings.logoDataUrl} alt="Logo" className="w-12 h-12 object-contain" />
                      ) : (
                        <div className="w-12 h-12 rounded-full border-2 border-[#0E5A61] flex items-center justify-center text-[#0E5A61]">
                          <GraduationCap className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div className="text-center min-w-0">
                      <h2 className="text-base font-bold text-[#0A4349] leading-tight truncate">{schoolName}</h2>
                      {schoolSub && <div className="text-[10px] font-semibold text-[#16313A] truncate">{schoolSub}</div>}
                      <div className="text-[9px] text-[#526B73] truncate">
                        {settings.address}
                        {settings.eiin ? ` · EIIN: ${num(settings.eiin)}` : ''}
                      </div>
                      <div className="mt-1 inline-block px-4 py-0.5 bg-[#0A4349] text-[#FDE68A] rounded-full text-[9.5px] font-bold tracking-wide">
                        {bn ? 'প্রবেশপত্র' : 'ADMIT CARD'} · {examName} ({num(stu.academicYear)})
                      </div>
                    </div>
                    <div className="w-[64px] h-[76px] border-2 border-[#0E5A61] rounded overflow-hidden bg-[#F4F7F8] flex items-center justify-center text-[8px] text-[#526B73]">
                      {stu.photoDataUrl ? (
                        <img src={stu.photoDataUrl} alt={stu.name} className="w-full h-full object-cover" />
                      ) : (
                        <span>{bn ? 'ছবি' : 'Photo'}</span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-[10px]">
                    <div className="col-span-2">{bn ? 'শিক্ষার্থীর নাম:' : 'Student:'} <strong className="text-[11px]">{stu.name}</strong></div>
                    <div className="text-right">{bn ? 'রোল নং:' : 'Roll:'} <strong className="font-mono text-[#0A4349] text-[12px]">{num(stu.roll)}</strong></div>
                    <div className="col-span-2">{bn ? 'পিতার নাম:' : 'Father:'} <span>{stu.fatherName || '—'}</span></div>
                    <div className="text-right">{bn ? 'শ্রেণি/শাখা:' : 'Class/Sec:'} <strong>{stu.className}/{stu.section}</strong></div>
                    <div className="col-span-2">{bn ? 'মাতার নাম:' : 'Mother:'} <span>{stu.motherName || '—'}</span></div>
                    <div className="text-right">{bn ? 'কক্ষ/আসন:' : 'Room/Seat:'} <strong>{stu.roomLabel || defaultRoom}{stu.seatLabel ? ` (${stu.seatLabel})` : ''}</strong></div>
                  </div>

                  <table className="w-full text-[9px] border border-[#16313A]/40 border-collapse">
                    <thead>
                      <tr className="bg-[#E6F1F2] text-[#0A4349]">
                        <th className="border border-[#16313A]/30 px-1.5 py-0.5 text-left">{bn ? 'তারিখ' : 'Date'}</th>
                        <th className="border border-[#16313A]/30 px-1.5 py-0.5 text-left">{bn ? 'বার' : 'Day'}</th>
                        <th className="border border-[#16313A]/30 px-1.5 py-0.5 text-left">{bn ? 'সময়' : 'Time'}</th>
                        <th className="border border-[#16313A]/30 px-1.5 py-0.5 text-left">{bn ? 'বিষয়' : 'Subject'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {routine.slice(0, 8).map((row) => (
                        <tr key={row.id}>
                          <td className="border border-[#16313A]/30 px-1.5 py-0.5">{row.date}</td>
                          <td className="border border-[#16313A]/30 px-1.5 py-0.5">{row.day}</td>
                          <td className="border border-[#16313A]/30 px-1.5 py-0.5">{row.time}</td>
                          <td className="border border-[#16313A]/30 px-1.5 py-0.5 font-medium">
                            {row.subject}{row.code ? ` (${row.code})` : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {instructions.length > 0 && (
                    <ol className="list-decimal list-inside text-[8px] text-[#526B73] leading-snug space-y-[1px]">
                      {instructions.slice(0, 3).map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ol>
                  )}

                  {renderSignatures(stu, 'pt-3 grid grid-cols-3 gap-5 text-center text-[9px] items-start', 'h-5 mb-0.5', 'pt-0.5')}
                </div>
              </article>
            ))}
            <PrintCreditLine settings={settings} compact />
          </div>
        ))}
      </div>
    );
  }

  // 3. Default 4-up (2x2 grid) A4 Landscape
  const pages = chunkStudents(students, 4);
  const compactRoutine = routine.slice(0, 8);
  const compactNote = instructions[0] || '';

  return (
    <div className="space-y-6">
      <div className="no-print text-xs text-[#526B73] bg-[#F4F7F8] dark:bg-[#1B2E35] border border-[#D4DEE1] dark:border-[#274049] rounded-lg px-3.5 py-2">
        {bn
          ? <>প্রিন্ট লেআউট: <strong>প্রতি পেজে ৪টি প্রবেশপত্র (২×২ গ্রিড — ডিফল্ট)</strong> · মোট শিক্ষার্থী: <strong>{num(students.length)}</strong> জন · মোট পেজ: <strong>{num(pages.length)}</strong> টি (A4 Landscape, অটো পেজ-ব্রেক)।</>
          : <>Print layout: <strong>4-up Admit Cards (2×2 Grid — Default)</strong> · Total students: <strong>{students.length}</strong> · Pages: <strong>{pages.length}</strong> (A4 Landscape).</>}
      </div>

      {pages.map((pageStudents, pageIdx) => (
        <div
          key={`admit-page-${pageIdx}`}
          className="admit-sheet print-admit-sheet bg-white text-[#16313A] mx-auto w-full max-w-[297mm]"
        >
          <div className="admit-grid grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-2.5">
            {pageStudents.map((stu) => (
              <article
                key={stu.id}
                className="admit-card print-avoid-break bg-white border-[1.5px] border-[#0E5A61] rounded-sm p-2.5 flex flex-col justify-between"
              >
                {/* Top: School Header + Photo Box */}
                <div className="grid grid-cols-[38px_1fr_46px] gap-2 items-center border-b border-[#0E5A61] pb-1.5">
                  <div className="flex items-center justify-center">
                    {settings.logoDataUrl ? (
                      <img src={settings.logoDataUrl} alt="School Logo" className="w-9 h-9 object-contain" />
                    ) : (
                      <div className="w-9 h-9 rounded-full border border-[#0E5A61] flex items-center justify-center text-[#0E5A61]">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  <div className="text-center min-w-0">
                    <h2 className="text-[11.5px] font-bold text-[#0E5A61] leading-tight truncate">{schoolName}</h2>
                    {schoolSub && (
                      <div className="text-[8px] font-semibold text-[#16313A] leading-tight truncate">{schoolSub}</div>
                    )}
                    <div className="text-[7.5px] text-[#526B73] leading-tight truncate">
                      {settings.address}
                      {settings.eiin ? ` · EIIN: ${num(settings.eiin)}` : ''}
                    </div>
                    <div className="mt-0.5 inline-block border border-[#0E5A61] bg-[#E6F1F2] px-2 py-[1px] text-[8px] font-bold text-[#0E5A61] leading-tight">
                      {bn ? 'প্রবেশপত্র' : 'ADMIT CARD'} — {examName} ({num(stu.academicYear)})
                    </div>
                  </div>

                  <div className="w-[44px] h-[52px] border border-[#16313A]/60 rounded-[2px] overflow-hidden flex items-center justify-center bg-[#F4F7F8] text-[6.5px] text-[#526B73] text-center leading-tight">
                    {stu.photoDataUrl ? (
                      <img src={stu.photoDataUrl} alt={stu.name} className="w-full h-full object-cover" />
                    ) : (
                      <span>{bn ? 'ছবি' : 'Photo'}</span>
                    )}
                  </div>
                </div>

                {/* Student Metadata */}
                <div className="grid grid-cols-3 gap-x-2 gap-y-[3px] py-1.5 text-[8.5px] leading-tight border-b border-[#D4DEE1]">
                  <div className="col-span-2 truncate">
                    <span className="text-[#526B73]">{bn ? 'নাম:' : 'Name:'} </span>
                    <strong className="text-[9.5px] text-[#16313A]">{stu.name}</strong>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-[#526B73]">{bn ? 'রোল:' : 'Roll:'} </span>
                    <strong className="text-[10px] text-[#0E5A61]">{num(stu.roll)}</strong>
                  </div>
                  <div className="col-span-2 truncate">
                    <span className="text-[#526B73]">{bn ? 'পিতা:' : 'Father:'} </span>
                    <span>{stu.fatherName || '—'}</span>
                  </div>
                  <div className="text-right truncate">
                    <span className="text-[#526B73]">{bn ? 'শ্রেণি:' : 'Class:'} </span>
                    <strong>{stu.className}/{stu.section}</strong>
                  </div>
                  <div className="col-span-2 truncate">
                    <span className="text-[#526B73]">{bn ? 'মাতা:' : 'Mother:'} </span>
                    <span>{stu.motherName || '—'}</span>
                  </div>
                  <div className="text-right truncate">
                    <span className="text-[#526B73]">{bn ? 'কক্ষ/আসন:' : 'Room:'} </span>
                    <strong>{stu.roomLabel || defaultRoom}{stu.seatLabel ? ` (${stu.seatLabel})` : ''}</strong>
                  </div>
                </div>

                {/* Compact Exam Schedule Table */}
                <div className="mt-1.5 flex-1">
                  <table className="w-full text-[7.5px] border border-[#16313A]/45 border-collapse leading-tight">
                    <thead>
                      <tr className="bg-[#E6F1F2] text-[#16313A]">
                        <th className="border border-[#16313A]/35 px-1 py-[2px] text-left w-[22%]">{bn ? 'তারিখ' : 'Date'}</th>
                        <th className="border border-[#16313A]/35 px-1 py-[2px] text-left w-[17%]">{bn ? 'বার' : 'Day'}</th>
                        <th className="border border-[#16313A]/35 px-1 py-[2px] text-left w-[18%]">{bn ? 'সময়' : 'Time'}</th>
                        <th className="border border-[#16313A]/35 px-1 py-[2px] text-left">{bn ? 'বিষয়' : 'Subject'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {compactRoutine.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="border border-[#16313A]/35 px-1 py-1 text-center text-[#526B73]">
                            {bn ? 'পরীক্ষার রুটিন যোগ করুন' : 'Add exam routine'}
                          </td>
                        </tr>
                      ) : (
                        compactRoutine.map((row) => (
                          <tr key={row.id}>
                            <td className="border border-[#16313A]/35 px-1 py-[1.5px] tabular-nums">{row.date}</td>
                            <td className="border border-[#16313A]/35 px-1 py-[1.5px] truncate">{row.day}</td>
                            <td className="border border-[#16313A]/35 px-1 py-[1.5px] tabular-nums">{row.time}</td>
                            <td className="border border-[#16313A]/35 px-1 py-[1.5px] font-medium truncate max-w-[125px]">
                              {row.subject}{row.code ? ` (${row.code})` : ''}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  {compactNote && (
                    <div className="mt-1 text-[6.8px] text-[#526B73] leading-tight line-clamp-2">
                      <strong>{bn ? 'নির্দেশনা:' : 'Note:'}</strong> {compactNote}
                    </div>
                  )}
                </div>

                {/* 3 Signatures */}
                {renderSignatures(stu, 'mt-2 pt-1 grid grid-cols-3 gap-3 text-center text-[7.5px] items-start', 'h-4 mb-[2px]', 'pt-[2px]')}
              </article>
            ))}
          </div>
          <PrintCreditLine settings={settings} compact className="mt-1 pt-0.5 text-[6px]" />
        </div>
      ))}
    </div>
  );
};
