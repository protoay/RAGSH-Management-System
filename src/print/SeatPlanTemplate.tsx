/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import React from 'react';
import { GraduationCap } from 'lucide-react';
import { Language, SchoolSettings } from '../domain/types';
import { SeatingAllocationResult } from '../domain/seating';
import { resolveThemeColors, SEAT_PLAN_TEMPLATES, SeatPlanTemplateId } from '../domain/printThemes';
import { toBanglaDigits } from '../domain/utils';
import { PrintCreditLine } from '../components/PrintCreditLine';

interface SeatPlanTemplateProps {
  allocation: SeatingAllocationResult;
  settings: SchoolSettings;
  examName: string;
  viewMode: 'grid' | 'notice' | 'both';
  langOverride?: Language;
  templateId?: SeatPlanTemplateId;
  primaryColor?: string;
}

/**
 * Printable Seat Plan Grid (Image 2 format) & Seat Plan Notice (Image 3 format).
 * - Grid: Top "বোর্ড / শিক্ষকের টেবিল" bar, paired seat boxes w/ seat number, class-section, roll & name,
 *   and bottom footer w/ Invigilator, Controller, and Head Teacher signatures.
 * - Notice: Summary block (Room, Class & Roll range, Total) ABOVE detailed roster table
 *   (Sl, Class-Section, Roll, Name, Room, Seat).
 * Supports 4 color-customizable themes & BN/EN toggle. No QR/barcode.
 */
export const SeatPlanTemplate: React.FC<SeatPlanTemplateProps> = ({
  allocation,
  settings,
  examName,
  viewMode,
  langOverride,
  templateId = 'room-grid',
  primaryColor,
}) => {
  const lang = langOverride ?? settings.language;
  const bn = lang === 'bn';
  const theme = resolveThemeColors(SEAT_PLAN_TEMPLATES, templateId, primaryColor);
  const num = (v: number | string) => (bn ? toBanglaDigits(String(v)) : String(v));
  const schoolName = bn
    ? settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম'
    : settings.schoolName || settings.schoolNameBn || 'School Name';

  const isColorBanded = templateId === 'color-banded';
  const isFormal = templateId === 'bordered-formal';
  const isMinimal = templateId === 'compact-minimal';

  const outerBorderClass = isFormal
    ? 'border-[3px] border-double rounded-md'
    : isMinimal
      ? 'border rounded-sm'
      : 'border-2 rounded-lg';

  // Detailed roster rows for Image 3 format (Sl, Class-Section, Roll, Name, Room, Seat)
  const rosterRows = allocation.rooms.flatMap((plan) => {
    let runningSeat = 0;
    return plan.slots.flatMap((slot) => {
      runningSeat += 1;
      if (!slot.student) return [];
      return [
        {
          student: slot.student,
          roomName: plan.room.roomName,
          seatNo: runningSeat,
          benchNumber: slot.benchNumber,
        },
      ];
    });
  });

  return (
    <div className="space-y-6">
      {(viewMode === 'notice' || viewMode === 'both') && (
        <div
          className={`marksheet-page bg-white text-[#16313A] ${outerBorderClass} p-5 max-w-[210mm] mx-auto space-y-4`}
          style={{ borderColor: isMinimal ? '#18181B' : theme.primary }}
        >
          <div
            className={`flex items-center justify-center gap-3 pb-2.5 ${
              isColorBanded ? 'p-3 rounded-md -mx-1' : 'border-b-2'
            }`}
            style={
              isColorBanded
                ? { backgroundColor: theme.primary, color: theme.headerText }
                : { borderColor: theme.primary }
            }
          >
            {settings.logoDataUrl ? (
              <img
                src={settings.logoDataUrl}
                alt="Logo"
                className={`w-12 h-12 object-contain ${isColorBanded ? 'bg-white/95 rounded p-0.5' : ''}`}
              />
            ) : (
              <GraduationCap
                className="w-10 h-10"
                style={{ color: isColorBanded ? theme.headerText : theme.primary }}
              />
            )}
            <div className="text-center">
              <h2
                className="text-lg font-bold leading-tight"
                style={{ color: isColorBanded ? theme.headerText : theme.primary }}
              >
                {schoolName}
              </h2>
              <p
                className="text-[11px]"
                style={{ color: isColorBanded ? 'rgba(255,255,255,0.88)' : '#526B73' }}
              >
                {settings.address} {settings.eiin ? `· EIIN: ${num(settings.eiin)}` : ''}
              </p>
              <p
                className="text-xs font-bold mt-1 inline-block px-3 py-0.5 rounded-sm border"
                style={
                  isColorBanded
                    ? { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.45)', color: '#FFFFFF' }
                    : { backgroundColor: theme.softBg, borderColor: theme.primary, color: theme.primary }
                }
              >
                {bn
                  ? `আসন বিন্যাস নোটিশ — ${examName} (${num(settings.academicYear)})`
                  : `Seating Notice — ${examName} (${settings.academicYear})`}
              </p>
            </div>
          </div>

          {/* Summary Block (Image 3 top block: Room, Class & Roll range, Total) */}
          <div className="print-avoid-break">
            <div className="text-[10.5px] font-bold mb-1" style={{ color: isMinimal ? '#18181B' : theme.primary }}>
              {bn ? 'সারসংক্ষেপ (Summary)' : 'Room Allocation Summary'}
            </div>
            <table className="w-full text-xs border border-[#16313A]/55 border-collapse">
              <thead>
                <tr
                  style={
                    isMinimal
                      ? { backgroundColor: '#F4F4F5', color: '#18181B' }
                      : { backgroundColor: theme.primary, color: theme.headerText }
                  }
                >
                  <th className="border border-[#16313A]/35 px-2.5 py-1.5 text-left">{bn ? 'কক্ষ নং' : 'Room'}</th>
                  <th className="border border-[#16313A]/35 px-2.5 py-1.5 text-center">{bn ? 'শ্রেণি ও শাখা' : 'Class & Section'}</th>
                  <th className="border border-[#16313A]/35 px-2.5 py-1.5 text-center">{bn ? 'রোল পরিসর' : 'Roll Range'}</th>
                  <th className="border border-[#16313A]/35 px-2.5 py-1.5 text-center">{bn ? 'মোট পরীক্ষার্থী' : 'Total'}</th>
                </tr>
              </thead>
              <tbody>
                {allocation.noticeRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="border border-[#16313A]/40 px-3 py-3 text-center text-[#526B73]">
                      {bn ? 'কোনো শিক্ষার্থী বরাদ্দ হয়নি' : 'No students allocated yet'}
                    </td>
                  </tr>
                ) : (
                  allocation.noticeRows.map((row, idx) => (
                    <tr
                      key={idx}
                      style={isColorBanded && idx % 2 === 1 ? { backgroundColor: theme.softBg } : undefined}
                    >
                      <td className="border border-[#16313A]/40 px-2.5 py-1.5 font-semibold">{row.roomName}</td>
                      <td className="border border-[#16313A]/40 px-2.5 py-1.5 text-center">
                        {row.className} - {row.section}
                      </td>
                      <td className="border border-[#16313A]/40 px-2.5 py-1.5 text-center font-mono">
                        {num(row.rollFrom)} – {num(row.rollTo)}
                      </td>
                      <td className="border border-[#16313A]/40 px-2.5 py-1.5 text-center font-mono font-semibold">
                        {num(row.count)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Detailed Roster Table (Image 3 bottom block: Sl, Class-Section, Roll, Name, Room, Seat) */}
          {rosterRows.length > 0 && (
            <div>
              <div className="text-[10.5px] font-bold mb-1" style={{ color: isMinimal ? '#18181B' : theme.primary }}>
                {bn ? 'বিস্তারিত পরীক্ষার্থী তালিকা (Detailed Seat Roster)' : 'Detailed Seat Roster'}
              </div>
              <table className="w-full text-[10.5px] border border-[#16313A]/55 border-collapse">
                <thead>
                  <tr
                    style={
                      isMinimal
                        ? { backgroundColor: '#F4F4F5', color: '#18181B' }
                        : { backgroundColor: theme.softBg, color: theme.primary }
                    }
                  >
                    <th className="border border-[#16313A]/35 px-2 py-1 text-center w-10">{bn ? 'ক্র.' : 'Sl'}</th>
                    <th className="border border-[#16313A]/35 px-2 py-1 text-center w-24">{bn ? 'শ্রেণি-শাখা' : 'Class-Section'}</th>
                    <th className="border border-[#16313A]/35 px-2 py-1 text-center w-16">{bn ? 'রোল' : 'Roll'}</th>
                    <th className="border border-[#16313A]/35 px-2 py-1 text-left">{bn ? 'শিক্ষার্থীর নাম' : 'Name'}</th>
                    <th className="border border-[#16313A]/35 px-2 py-1 text-center w-24">{bn ? 'কক্ষ' : 'Room'}</th>
                    <th className="border border-[#16313A]/35 px-2 py-1 text-center w-20">{bn ? 'আসন নং' : 'Seat'}</th>
                  </tr>
                </thead>
                <tbody>
                  {rosterRows.map((entry, idx) => (
                    <tr key={`${entry.student.id}-${idx}`} className={idx % 2 === 1 ? 'bg-[#FAFBFB]' : ''}>
                      <td className="border border-[#16313A]/35 px-2 py-1 text-center font-mono">{num(idx + 1)}</td>
                      <td className="border border-[#16313A]/35 px-2 py-1 text-center font-medium">
                        {entry.student.className}-{entry.student.section}
                      </td>
                      <td className="border border-[#16313A]/35 px-2 py-1 text-center font-mono font-semibold">
                        {num(entry.student.roll)}
                      </td>
                      <td className="border border-[#16313A]/35 px-2 py-1">{entry.student.name}</td>
                      <td className="border border-[#16313A]/35 px-2 py-1 text-center">{entry.roomName}</td>
                      <td className="border border-[#16313A]/35 px-2 py-1 text-center font-mono font-semibold">
                        #{num(entry.seatNo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {allocation.unassigned.length > 0 && (
            <div className="text-xs text-[#B3342F] font-medium">
              {bn
                ? `সতর্কতা: কক্ষের ধারণক্ষমতার কারণে ${num(allocation.unassigned.length)} জন শিক্ষার্থী বরাদ্দ হয়নি। অতিরিক্ত কক্ষ যোগ করুন।`
                : `Warning: ${allocation.unassigned.length} student(s) could not be allocated due to room capacity. Please add more rooms.`}
            </div>
          )}

          <div className="pt-8 grid grid-cols-3 gap-6 text-center text-xs items-end print-avoid-break">
            <div className="border-t border-[#16313A] pt-1 font-medium">
              {bn ? 'কক্ষ পরিদর্শক' : 'Invigilator'}
            </div>
            <div className="border-t border-[#16313A] pt-1 font-medium">
              {bn ? 'পরীক্ষা নিয়ন্ত্রক' : 'Exam Controller'}
            </div>
            <div>
              {settings.signatureDataUrl && (
                <img src={settings.signatureDataUrl} alt="Head Teacher signature" className="h-6 mx-auto mb-0.5 object-contain" />
              )}
              <div className="border-t border-[#16313A] pt-1 font-medium leading-tight">
                {settings.headTeacherName ? (
                  <>
                    <div>{settings.headTeacherName}</div>
                    <div className="text-[9px] font-normal text-[#526B73]">{bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}</div>
                  </>
                ) : bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}
              </div>
            </div>
          </div>
          <PrintCreditLine settings={settings} />
        </div>
      )}

      {(viewMode === 'grid' || viewMode === 'both') &&
        allocation.rooms.map((plan) => {
          const benches = new Map<string, typeof plan.slots>();
          for (const slot of plan.slots) {
            const k = `${slot.row}-${slot.col}`;
            const list = benches.get(k) ?? [];
            list.push(slot);
            benches.set(k, list);
          }

          let runningSeatNumber = 0;

          return (
            <div
              key={plan.room.id}
              className={`seat-plan-sheet print-seat-plan-sheet bg-white text-[#16313A] ${outerBorderClass} ${isMinimal ? 'p-3' : 'p-4'} max-w-full mx-auto`}
              style={{ borderColor: isMinimal ? '#18181B' : theme.primary }}
            >
              <div
                className={`flex flex-wrap items-center justify-between mb-2.5 print-avoid-break ${
                  isColorBanded ? 'px-3 py-2 rounded-sm' : 'border-b-2 pb-2'
                }`}
                style={
                  isColorBanded
                    ? { backgroundColor: theme.primary, color: theme.headerText }
                    : { borderColor: theme.primary }
                }
              >
                <div className="flex items-center gap-2.5">
                  {settings.logoDataUrl ? (
                    <img
                      src={settings.logoDataUrl}
                      alt="Logo"
                      className={`w-9 h-9 object-contain ${isColorBanded ? 'bg-white/95 rounded p-0.5' : ''}`}
                    />
                  ) : (
                    <GraduationCap
                      className="w-8 h-8"
                      style={{ color: isColorBanded ? theme.headerText : theme.primary }}
                    />
                  )}
                  <div>
                    <h2
                      className="text-base font-bold leading-tight"
                      style={{ color: isColorBanded ? theme.headerText : theme.primary }}
                    >
                      {schoolName}
                    </h2>
                    <p
                      className="text-[10.5px]"
                      style={{ color: isColorBanded ? 'rgba(255,255,255,0.88)' : '#526B73' }}
                    >
                      {bn
                        ? `সিট প্ল্যান গ্রিড — ${examName} (${num(settings.academicYear)})`
                        : `Room Seat Plan — ${examName} (${settings.academicYear})`}
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <div
                    className="font-bold text-sm"
                    style={{ color: isColorBanded ? theme.headerText : theme.primary }}
                  >
                    {plan.room.roomName}
                  </div>
                  <div
                    className="text-[10px]"
                    style={{ color: isColorBanded ? 'rgba(255,255,255,0.88)' : '#526B73' }}
                  >
                    {bn ? 'বরাদ্দ:' : 'Assigned:'} <strong>{num(plan.assignedCount)}</strong> /{' '}
                    {bn ? 'ধারণক্ষমতা:' : 'Capacity:'} <strong>{num(plan.capacity)}</strong>{' '}
                    {bn ? 'আসন' : 'seats'}
                    {plan.leftoverSeats > 0 && (
                      <>
                        {' · '}
                        {bn ? 'ফাঁকা:' : 'Empty:'} <strong>{num(plan.leftoverSeats)}</strong>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Top "বোর্ড / শিক্ষকের টেবিল" Bar (Image 2 format) */}
              <div
                className="mb-2.5 border-2 text-center py-1.5 text-xs font-bold tracking-wide rounded-sm print-avoid-break"
                style={{
                  borderColor: isMinimal ? '#18181B' : theme.primary,
                  backgroundColor: isMinimal ? '#FFFFFF' : theme.softBg,
                  color: isMinimal ? '#18181B' : theme.primary,
                }}
              >
                {bn ? 'বোর্ড / শিক্ষকের টেবিল' : 'BOARD / TEACHER DESK'}
              </div>

              {/* Paired Seat Boxes Grid */}
              <div
                className={`grid ${isMinimal ? 'gap-1.5' : 'gap-2'}`}
                style={{ gridTemplateColumns: `repeat(${plan.room.cols}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: plan.room.rows }, (_, rIdx) =>
                  Array.from({ length: plan.room.cols }, (_, cIdx) => {
                    const key = `${rIdx + 1}-${cIdx + 1}`;
                    const benchSlots = benches.get(key) ?? [];
                    const benchNo = benchSlots[0]?.benchNumber ?? 0;
                    return (
                      <div
                        key={key}
                        className={`rounded-sm p-1.5 print-avoid-break ${
                          isFormal ? 'border-2 bg-white' : isMinimal ? 'border border-[#18181B]/60 bg-white' : 'border border-[#16313A]/60 bg-[#FAFBFB]'
                        }`}
                        style={isFormal ? { borderColor: theme.primary } : undefined}
                      >
                        <div
                          className="text-[8.5px] font-semibold border-b pb-0.5 mb-1 flex justify-between"
                          style={{
                            color: isMinimal ? '#18181B' : theme.primary,
                            borderColor: isFormal ? `${theme.primary}55` : '#D4DEE1',
                          }}
                        >
                          <span>{bn ? `বেঞ্চ #${num(benchNo)}` : `Bench #${benchNo}`}</span>
                          <span>{bn ? `সারি ${num(rIdx + 1)}` : `Row ${rIdx + 1}`}</span>
                        </div>
                        <div
                          className="grid gap-1"
                          style={{ gridTemplateColumns: `repeat(${Math.min(benchSlots.length, 3)}, minmax(0, 1fr))` }}
                        >
                          {benchSlots.map((slot) => {
                            runningSeatNumber++;
                            const seatNo = runningSeatNumber;
                            return (
                              <div
                                key={slot.seatIndex}
                                className={`px-1.5 py-1 rounded-[2px] border text-[9px] min-h-[42px] flex flex-col justify-between ${
                                  slot.student
                                    ? 'bg-white'
                                    : 'bg-[#F4F7F8] border-dashed border-[#D4DEE1] text-[#99B0B8]'
                                }`}
                                style={
                                  slot.student
                                    ? { borderColor: isMinimal ? '#3F3F46' : `${theme.primary}88` }
                                    : undefined
                                }
                              >
                                <div className="flex items-center justify-between text-[7.5px] font-mono text-[#526B73]">
                                  <span>{bn ? `আসন #${num(seatNo)}` : `Seat #${seatNo}`}</span>
                                  {slot.student && (
                                    <span
                                      className="font-bold"
                                      style={{ color: isMinimal ? '#18181B' : theme.primary }}
                                    >
                                      {slot.student.className}-{slot.student.section}
                                    </span>
                                  )}
                                </div>
                                {slot.student ? (
                                  <div className="leading-tight mt-0.5">
                                    <div className="font-bold font-mono text-[10px] text-[#16313A]">
                                      {bn ? `রোল: ${num(slot.student.roll)}` : `Roll: ${slot.student.roll}`}
                                    </div>
                                    <div className="truncate text-[8px] text-[#526B73]">{slot.student.name}</div>
                                  </div>
                                ) : (
                                  <div className="text-[8px] text-center">{bn ? 'ফাঁকা' : 'Empty'}</div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Bottom 3 Signature Blocks */}
              <div className="mt-8 pt-2 grid grid-cols-3 gap-6 text-center text-[10px] items-end print-avoid-break">
                <div>
                  <div className="h-5" />
                  <div className="border-t border-[#16313A] pt-1 font-semibold">
                    {bn ? 'কক্ষ পরিদর্শক' : 'Invigilator'}
                  </div>
                </div>
                <div>
                  <div className="h-5" />
                  <div className="border-t border-[#16313A] pt-1 font-semibold">
                    {bn ? 'পরীক্ষা নিয়ন্ত্রক' : 'Exam Controller'}
                  </div>
                </div>
                <div>
                  <div className="h-5 flex items-end justify-center">
                    {settings.signatureDataUrl && (
                      <img src={settings.signatureDataUrl} alt="Head Teacher Signature" className="h-5 object-contain" />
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
        })}
    </div>
  );
};
