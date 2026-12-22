import React from 'react';
import { Language, SchoolSettings } from '../domain/types';
import { SeatingAllocationResult, SeatSlot } from '../domain/seating';
import { toBanglaDigits } from '../domain/utils';

interface BenchCardTemplateProps {
  allocation: SeatingAllocationResult;
  settings: SchoolSettings;
  examName: string;
  colsPerPage?: 2 | 3;
  langOverride?: Language;
}

interface NumberedSeatSlot {
  slot: SeatSlot;
  seatNo: number;
}

function chunkSlots(list: NumberedSeatSlot[], size: number): NumberedSeatSlot[][] {
  const pages: NumberedSeatSlot[][] = [];
  for (let i = 0; i < list.length; i += size) {
    pages.push(list.slice(i, i + size));
  }
  return pages;
}

/**
 * Printable Desk / Bench Labels (Image 4 format):
 * Dashed cut lines, 2-column default grid of compact cards showing school, exam,
 * student name, and a 4-column mini-grid (Class, Roll, Room, Seat).
 * Supports BN ↔ EN toggle. No QR/barcode.
 */
export const BenchCardTemplate: React.FC<BenchCardTemplateProps> = ({
  allocation,
  settings,
  examName,
  colsPerPage = 2,
  langOverride,
}) => {
  const bn = (langOverride ?? settings.language) === 'bn';
  const num = (v: number | string) => (bn ? toBanglaDigits(String(v)) : String(v));
  const schoolName = bn
    ? settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম'
    : settings.schoolName || settings.schoolNameBn || 'School Name';

  const assignedSlots: NumberedSeatSlot[] = allocation.rooms.flatMap((r) => {
    let runningSeat = 0;
    return r.slots.flatMap((s) => {
      runningSeat += 1;
      if (!s.student) return [];
      return [{ slot: s, seatNo: runningSeat }];
    });
  });

  const cardsPerPage = colsPerPage === 2 ? 12 : 18;
  const pages = chunkSlots(assignedSlots, cardsPerPage);

  return (
    <div className="space-y-4">
      <div className="no-print text-xs text-[#526B73] bg-[#F4F7F8] dark:bg-[#1B2E35] border border-[#D4DEE1] dark:border-[#274049] rounded-lg px-3.5 py-2">
        {bn
          ? <>মোট ডেস্ক/বেঞ্চ লেবেল: <strong>{num(assignedSlots.length)}</strong> টি · প্রতি পেজে: <strong>{num(cardsPerPage)}</strong> টি ({num(colsPerPage)} কলাম) · মোট পেজ: <strong>{num(pages.length)}</strong> টি (ড্যাশ লাইন বরাবর কেটে বেঞ্চে লাগানোর উপযোগী)।</>
          : <>Total Desk/Bench Labels: <strong>{assignedSlots.length}</strong> · Per page: <strong>{cardsPerPage}</strong> ({colsPerPage}-column grid) · Pages: <strong>{pages.length}</strong> (dashed cut lines).</>}
      </div>

      {pages.map((pageSlots, pIdx) => (
        <div
          key={`bench-page-${pIdx}`}
          className="bench-sheet print-bench-sheet bg-white text-[#16313A] p-3 rounded-lg max-w-[210mm] mx-auto"
        >
          <div
            className="grid gap-0 border-t border-l border-dashed border-[#16313A]/70"
            style={{ gridTemplateColumns: `repeat(${colsPerPage}, minmax(0, 1fr))` }}
          >
            {pageSlots.map(({ slot, seatNo }, idx) => {
              const stu = slot.student!;
              return (
                <div
                  key={`${slot.roomId}-${slot.benchNumber}-${slot.seatIndex}-${idx}`}
                  className="border-r border-b border-dashed border-[#16313A]/70 p-2.5 print-avoid-break bg-white flex flex-col justify-between"
                >
                  <div className="text-center border-b border-[#0E5A61]/45 pb-1 mb-1.5">
                    <div className="text-[10px] font-bold text-[#0E5A61] truncate leading-tight">{schoolName}</div>
                    <div className="text-[8px] text-[#526B73] truncate">
                      {examName} ({num(settings.academicYear)})
                    </div>
                  </div>

                  <div className="text-center mb-1.5 px-1">
                    <div className="text-[10.5px] font-bold text-[#16313A] truncate">{stu.name}</div>
                  </div>

                  {/* 4-column mini-grid: Class | Roll | Room | Seat */}
                  <div className="grid grid-cols-4 border border-[#0E5A61]/60 rounded-[2px] overflow-hidden text-center">
                    <div className="border-r border-[#0E5A61]/40">
                      <div className="bg-[#E6F1F2] text-[7px] font-bold text-[#0E5A61] py-[2px]">
                        {bn ? 'শ্রেণি' : 'Class'}
                      </div>
                      <div className="text-[9.5px] font-bold py-1 leading-none">
                        {stu.className}-{stu.section}
                      </div>
                    </div>
                    <div className="border-r border-[#0E5A61]/40">
                      <div className="bg-[#E6F1F2] text-[7px] font-bold text-[#0E5A61] py-[2px]">
                        {bn ? 'রোল' : 'Roll'}
                      </div>
                      <div className="text-[10px] font-extrabold font-mono text-[#0A4349] py-1 leading-none">
                        {num(stu.roll)}
                      </div>
                    </div>
                    <div className="border-r border-[#0E5A61]/40">
                      <div className="bg-[#E6F1F2] text-[7px] font-bold text-[#0E5A61] py-[2px]">
                        {bn ? 'কক্ষ' : 'Room'}
                      </div>
                      <div className="text-[8.5px] font-semibold py-1 leading-none truncate px-0.5">
                        {slot.roomName}
                      </div>
                    </div>
                    <div>
                      <div className="bg-[#E6F1F2] text-[7px] font-bold text-[#0E5A61] py-[2px]">
                        {bn ? 'আসন' : 'Seat'}
                      </div>
                      <div className="text-[9.5px] font-bold font-mono py-1 leading-none">
                        #{num(seatNo)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
