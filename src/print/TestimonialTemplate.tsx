/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import React from 'react';
import { GraduationCap } from 'lucide-react';
import { Language, SchoolSettings, Student } from '../domain/types';
import { toBanglaDigits } from '../domain/utils';

export interface TestimonialData {
  serialNo: string;
  issueDate: string;
  examTitle: string;
  examYear: string;
  boardName: string;
  groupName: string;
  examRoll: string;
  registrationNo: string;
  session?: string;
  gpa: string;
  characterRemark: string;
  feeAmount?: string;
  feeReceiptNo?: string;
  showWatermark: boolean;
  showBismillah?: boolean;
}

interface TestimonialTemplateProps {
  student: Student;
  settings: SchoolSettings;
  data: TestimonialData;
  langOverride?: Language;
}

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

const ORDINAL_DAYS_BN = [
  '',
  'পহেলা', 'দোসরা', 'তেসরা', 'চৌঠা', 'পাঁচই', 'ছয়ই', 'সাতই', 'আটই', 'নয়ই', 'দশই',
  'এগারোই', 'বারোই', 'তেরোই', 'চৌদ্দই', 'পনেরোই', 'ষোলোই', 'সতেরোই', 'আঠারোই', 'উনিশে', 'বিশে',
  'একুশে', 'বাইশে', 'তেইশে', 'চব্বিশে', 'পঁচিশে', 'ছাব্বিশে', 'সাতাশে', 'আটাশে', 'ঊনত্রিশে', 'ত্রিশে',
  'একত্রিশে',
];

const NUM_WORDS_BN: string[] = [
  'শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
  'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ', 'বিশ',
  'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'ত্রিশ',
  'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ', 'চল্লিশ',
  'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ', 'পঞ্চাশ',
  'একান্ন', 'বাহান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট', 'ষাট',
  'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর', 'সত্তর',
  'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি', 'আশি',
  'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই', 'নব্বই',
  'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই',
];

const ONES_EN = [
  '', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth',
  'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth', 'Nineteenth',
  'Twentieth', 'Twenty-First', 'Twenty-Second', 'Twenty-Third', 'Twenty-Fourth', 'Twenty-Fifth',
  'Twenty-Sixth', 'Twenty-Seventh', 'Twenty-Eighth', 'Twenty-Ninth', 'Thirtieth', 'Thirty-First',
];

function yearToBanglaWords(year: number): string {
  if (year >= 2000 && year <= 2099) {
    const rem = year - 2000;
    return rem === 0 ? 'দুই হাজার' : `দুই হাজার ${NUM_WORDS_BN[rem]}`;
  }
  if (year >= 1900 && year <= 1999) {
    const rem = year - 1900;
    return rem === 0 ? 'উনিশশো' : `উনিশশো ${NUM_WORDS_BN[rem]}`;
  }
  return toBanglaDigits(year);
}

function formatDateDmy(isoDate: string | undefined, bn: boolean): string {
  if (!isoDate) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!m) return bn ? toBanglaDigits(isoDate) : isoDate;
  const formatted = `${m[3]}/${m[2]}/${m[1]}`;
  return bn ? toBanglaDigits(formatted) : formatted;
}

function formatDateInWords(isoDate: string | undefined, bn: boolean): string {
  if (!isoDate) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!m) return isoDate;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return isoDate;

  if (bn) {
    const dayWord = ORDINAL_DAYS_BN[day] || `${toBanglaDigits(day)}ই`;
    return `${dayWord} ${MONTHS_BN[monthIdx]}, ${yearToBanglaWords(year)}`;
  }
  const dayWord = ONES_EN[day] || String(day);
  return `${dayWord} ${MONTHS_EN[monthIdx]}, ${year}`;
}

/** Single-line dotted fill-in field used on both stub and main testimonial */
const DottedLineField: React.FC<{
  label: string;
  value?: string;
  className?: string;
  labelClassName?: string;
  valueClassName?: string;
  align?: 'center' | 'left';
}> = ({ label, value, className = '', labelClassName = '', valueClassName = '', align = 'center' }) => (
  <div className={`flex items-baseline gap-1.5 min-w-0 ${className}`}>
    <span className={`shrink-0 whitespace-nowrap ${labelClassName}`}>{label}</span>
    <span
      className={`flex-1 min-w-[28px] border-b border-dotted border-[#16313A]/85 px-1 leading-[1.25] truncate ${
        align === 'center' ? 'text-center' : 'text-left'
      } ${valueClassName}`}
    >
      {value || '\u00A0'}
    </span>
  </div>
);

/**
 * 14" x 8.5" Legal Landscape Testimonial (প্রশংসা পত্র):
 * - Smaller left counterfoil stub ("দ্বিতীয় কপি") retained by the school
 * - Larger right main certificate ("মূল কপি") handed to the student
 * - Vertical dashed cut line between the two parts
 * - Top-left corner school logo + centered faded watermark on main certificate
 * - Ornate double-bordered teal frame with notched square corners
 * - Purely dynamic school/student values; NO QR/barcode; NO OS watermarks.
 */
export const TestimonialTemplate: React.FC<TestimonialTemplateProps> = ({
  student,
  settings,
  data,
  langOverride,
}) => {
  const bn = (langOverride ?? settings.language) === 'bn';
  const num = (v: number | string) => (bn ? toBanglaDigits(String(v)) : String(v));
  const schoolName = bn
    ? settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম'
    : settings.schoolName || settings.schoolNameBn || 'School Name';

  const dobDmy = formatDateDmy(student.dateOfBirth, bn);
  const dobInWords = formatDateInWords(student.dateOfBirth, bn);
  const issueDateDmy = formatDateDmy(data.issueDate, bn);
  const serialDisplay = data.serialNo ? num(data.serialNo) : '';
  const rollDisplay = num(data.examRoll || student.roll || '');
  const regDisplay = data.registrationNo || student.registrationNo ? num(data.registrationNo || student.registrationNo || '') : '';
  const sessionDisplay = data.session ? num(data.session) : '';
  const gpaDisplay = data.gpa ? num(data.gpa) : '';
  const examYearDisplay = data.examYear ? num(data.examYear) : '';
  const boardDisplay = data.boardName || settings.boardName || (bn ? '........' : '........');
  const groupDisplay = data.groupName || student.group || (bn ? 'সাধারণ' : 'General');
  const feeAmountDisplay = data.feeAmount ? num(data.feeAmount) : '';
  const feeReceiptDisplay = data.feeReceiptNo ? num(data.feeReceiptNo) : '';
  const showBismillah = data.showBismillah !== false;
  const classTeacher = settings.classTeachers?.[student.className];
  const teal = '#0E5A61';

  return (
    <div className="mx-auto w-full max-w-[14in] shadow-sm border border-[#CBD5D8] bg-white overflow-hidden print:border-0 print:shadow-none print:max-w-none print:overflow-visible">
      <div className="print-testimonial bg-white text-[#111827] w-full aspect-[14/8.5] min-h-[7.2in] grid grid-cols-[29%_71%] relative overflow-hidden">
        {/* ==================== LEFT STUB: দ্বিতীয় কপি (kept by institution) ==================== */}
        <div
          className="border-r-[1.5px] border-dashed px-5 pt-9 pb-5 flex flex-col justify-between bg-white relative"
          style={{ borderRightColor: `${teal}CC` }}
        >
          <div>
            {/* Top pill badge: দ্বিতীয় কপি */}
            <div className="text-center">
              <span
                className="inline-block rounded-full border px-3 py-0.5 text-[10.5px] font-bold leading-tight"
                style={{ borderColor: teal, color: teal }}
              >
                {bn ? 'দ্বিতীয় কপি' : 'Second Copy'}
              </span>
              <h3
                className="mt-1.5 text-[14.5px] font-extrabold leading-snug tracking-tight"
                style={{ color: teal }}
              >
                {schoolName}
              </h3>
              <p className="text-[9.5px] text-[#334155] leading-tight mt-0.5">
                {settings.address}
              </p>
            </div>

            {/* Serial Row */}
            <div className="mt-3 text-[11px]">
              <DottedLineField
                label={bn ? 'ক্রমিক নং-' : 'Serial No-'}
                value={serialDisplay}
                labelClassName="font-semibold text-[#111827]"
                valueClassName="font-semibold text-[#111827]"
              />
            </div>

            {/* Oval Title Pill: প্রশংসা পত্র */}
            <div className="text-center mt-2.5 mb-3">
              <span
                className="inline-block rounded-full border-[1.5px] px-4 py-0.5 text-[13.5px] font-bold leading-tight"
                style={{ borderColor: teal, color: teal }}
              >
                {bn ? 'প্রশংসা পত্র' : 'Testimonial'}
              </span>
            </div>

            {/* 12 Compact Dotted-Line Student Details */}
            <div className="space-y-2 text-[11px] leading-snug">
              <DottedLineField
                label={bn ? 'ছাত্রীর নামঃ' : 'Student Name:'}
                value={student.name}
                valueClassName="font-medium"
              />
              <DottedLineField
                label={bn ? 'পিতার নামঃ' : 'Father Name:'}
                value={student.fatherName}
              />
              <DottedLineField
                label={bn ? 'মাতার নামঃ' : 'Mother Name:'}
                value={student.motherName}
              />
              <DottedLineField
                label={bn ? 'গ্রামঃ' : 'Village:'}
                value={student.village}
              />
              <DottedLineField
                label={bn ? 'ডাকঘরঃ' : 'Post Office:'}
                value={student.postOffice}
              />
              <DottedLineField
                label={bn ? 'উপজেলাঃ' : 'Upazila:'}
                value={student.upazila}
              />
              <DottedLineField
                label={bn ? 'জেলাঃ' : 'District:'}
                value={student.district}
              />
              <DottedLineField
                label={bn ? 'রোল নংঃ' : 'Roll No:'}
                value={rollDisplay}
              />
              <DottedLineField
                label={bn ? 'রেজিস্ট্রেশন নম্বরঃ' : 'Reg. No:'}
                value={regDisplay}
              />
              <DottedLineField
                label={bn ? 'সেশনঃ' : 'Session:'}
                value={sessionDisplay}
              />
              <DottedLineField
                label={bn ? 'প্রাপ্ত জি.পি.এঃ' : 'GPA Obtained:'}
                value={gpaDisplay}
                valueClassName="font-semibold"
              />
              <DottedLineField
                label={bn ? 'জন্ম তারিখঃ' : 'Date of Birth:'}
                value={dobDmy}
              />
            </div>

            {/* Fee Amount / Receipt / Date Section */}
            <div className="mt-8 space-y-2 text-[10.5px]">
              <DottedLineField
                label={bn ? 'টাকার পরিমাণঃ' : 'Amount (BDT):'}
                value={feeAmountDisplay}
              />
              <div className="grid grid-cols-2 gap-2">
                <DottedLineField
                  label={bn ? 'রশিদ নংঃ' : 'Receipt:'}
                  value={feeReceiptDisplay}
                />
                <DottedLineField
                  label={bn ? 'তারিখঃ' : 'Date:'}
                  value={issueDateDmy}
                />
              </div>
            </div>
          </div>

          {/* Bottom-right Head Teacher signature on stub */}
          <div className="pt-8 flex justify-end">
            <div className="text-center min-w-[120px]">
              <div className="h-7 flex items-end justify-center mb-0.5">
                {settings.signatureDataUrl && (
                  <img
                    src={settings.signatureDataUrl}
                    alt="Head Teacher Signature"
                    className="max-h-full object-contain"
                  />
                )}
              </div>
              <div className="text-[10.5px] font-bold text-[#111827] leading-tight">
                {bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}
              </div>
              <div className="text-[8.5px] text-[#334155] leading-tight mt-0.5">
                {schoolName}
              </div>
            </div>
          </div>
        </div>

        {/* ==================== RIGHT MAIN CERTIFICATE: মূল কপি (handed to student) ==================== */}
        <div className="p-4 sm:p-5 bg-white flex flex-col">
          {/* Outer Ornate Teal Border */}
          <div
            className="relative flex-1 border-[1.5px] p-[5px] flex flex-col"
            style={{ borderColor: teal }}
          >
            {/* 4 Corner Square Notches matching sample frame */}
            <span
              className="pointer-events-none absolute -top-[1.5px] -left-[1.5px] w-3 h-3 border-r-[1.5px] border-b-[1.5px] bg-white"
              style={{ borderColor: teal }}
            />
            <span
              className="pointer-events-none absolute -top-[1.5px] -right-[1.5px] w-3 h-3 border-l-[1.5px] border-b-[1.5px] bg-white"
              style={{ borderColor: teal }}
            />
            <span
              className="pointer-events-none absolute -bottom-[1.5px] -left-[1.5px] w-3 h-3 border-r-[1.5px] border-t-[1.5px] bg-white"
              style={{ borderColor: teal }}
            />
            <span
              className="pointer-events-none absolute -bottom-[1.5px] -right-[1.5px] w-3 h-3 border-l-[1.5px] border-t-[1.5px] bg-white"
              style={{ borderColor: teal }}
            />

            {/* Inner Teal Border */}
            <div
              className="relative flex-1 border px-7 pt-6 pb-5 flex flex-col justify-between overflow-hidden"
              style={{ borderColor: teal }}
            >
              {/* Centered Semi-Transparent Logo Watermark */}
              {data.showWatermark && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.09] z-0">
                  {settings.logoDataUrl ? (
                    <img
                      src={settings.logoDataUrl}
                      alt=""
                      className="w-[330px] h-[330px] object-contain"
                    />
                  ) : (
                    <GraduationCap
                      className="w-[310px] h-[310px]"
                      style={{ color: teal }}
                    />
                  )}
                </div>
              )}

              {/* Top Content Layer */}
              <div className="relative z-10">
                {/* Header Area with Top-Left Corner School Logo */}
                <div className="relative flex flex-col items-center text-center pt-1 pb-2">
                  {/* School Logo anchored cleanly in top-left corner */}
                  <div className="absolute left-0 top-2 w-[82px] h-[82px] flex items-center justify-center">
                    {settings.logoDataUrl ? (
                      <img
                        src={settings.logoDataUrl}
                        alt="School Logo"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div
                        className="w-[72px] h-[72px] rounded-full border-2 flex items-center justify-center bg-white/80"
                        style={{ borderColor: teal, color: teal }}
                      >
                        <GraduationCap className="w-10 h-10" />
                      </div>
                    )}
                  </div>

                  {bn && showBismillah && (
                    <div className="text-[12px] text-[#1F2937] font-medium mb-1">
                      বিসমিল্লাহির রাহমানির রাহিম
                    </div>
                  )}

                  <span
                    className="inline-block rounded-full border px-3.5 py-0.5 text-[11px] font-bold leading-tight mb-1"
                    style={{ borderColor: teal, color: teal }}
                  >
                    {bn ? 'মূল কপি' : 'Original Copy'}
                  </span>

                  <h1
                    className="text-[28px] font-extrabold leading-tight tracking-tight px-20"
                    style={{ color: teal }}
                  >
                    {schoolName}
                  </h1>
                  <p className="text-[12.5px] text-[#1F2937] mt-0.5 px-20">
                    {settings.address}
                  </p>
                </div>

                {/* Serial (left) + Oval Title Pill (center) */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center mt-5 mb-5 gap-3">
                  <div className="max-w-[210px] text-[13.5px]">
                    <DottedLineField
                      label={bn ? 'ক্রমিক নং-' : 'Serial No-'}
                      value={serialDisplay}
                      labelClassName="font-semibold text-[#111827]"
                      valueClassName="font-semibold text-[#111827]"
                    />
                  </div>
                  <div
                    className="rounded-full border-[1.8px] px-10 py-1.5 text-[24px] font-extrabold leading-none tracking-wide bg-white/60"
                    style={{ borderColor: teal, color: teal }}
                  >
                    {bn ? 'প্রশংসা পত্র' : 'TESTIMONIAL'}
                  </div>
                  <div />
                </div>

                {/* Dotted-Line Fill-In Body */}
                {bn ? (
                  <div className="space-y-3.5 text-[14px] leading-[1.6] text-[#111827]">
                    {/* Row 1: Student Name */}
                    <DottedLineField
                      label="এই মর্মে সার্টিফিকেট প্রদান করিতেছি যে,"
                      value={student.name}
                      valueClassName="font-bold text-[15px]"
                    />

                    {/* Row 2: Father / Mother */}
                    <div className="grid grid-cols-2 gap-6">
                      <DottedLineField label="পিতাঃ" value={student.fatherName} />
                      <DottedLineField label="মাতাঃ" value={student.motherName} />
                    </div>

                    {/* Row 3: Village / Post Office */}
                    <div className="grid grid-cols-2 gap-6">
                      <DottedLineField label="গ্রামঃ" value={student.village} />
                      <DottedLineField label="ডাকঘরঃ" value={student.postOffice} />
                    </div>

                    {/* Row 4: Upazila / District */}
                    <div className="grid grid-cols-2 gap-6">
                      <DottedLineField label="উপজেলাঃ" value={student.upazila} />
                      <DottedLineField label="জেলাঃ" value={student.district} />
                    </div>

                    {/* Row 5: Passing Statement Paragraph */}
                    <p className="pt-2 text-justify leading-[1.9] text-[13.8px]">
                      সে অত্র বিদ্যালয়ের ছাত্রী ছিল। সে{' '}
                      <strong className="font-semibold">{boardDisplay}</strong> শিক্ষা বোর্ডের অধীনে{' '}
                      <strong className="font-semibold">{schoolName}</strong> হইতে{' '}
                      <strong className="font-semibold">{examYearDisplay || '......'}</strong> খ্রিঃ সালে অনুষ্ঠিত{' '}
                      <strong className="font-semibold">{groupDisplay}</strong> বিভাগে{' '}
                      <strong className="font-semibold">{data.examTitle}</strong> পরীক্ষায় অংশগ্রহণ করিয়া জি.পি.এ{' '}
                      <strong className="font-bold">{gpaDisplay || '......'}</strong> গ্রেডে উত্তীর্ণ হয়েছে।
                    </p>

                    {/* Row 6: Roll / Reg / Session */}
                    <div className="grid grid-cols-3 gap-5 pt-1">
                      <DottedLineField label="তার রোল নংঃ" value={rollDisplay} />
                      <DottedLineField label="নিবন্ধন সংখ্যাঃ" value={regDisplay} />
                      <DottedLineField label="সেশনঃ" value={sessionDisplay} />
                    </div>

                    {/* Row 7: DOB / In Words */}
                    <div className="grid grid-cols-[36%_64%] gap-5">
                      <DottedLineField label="জন্ম তারিখঃ" value={dobDmy} />
                      <DottedLineField label="কথায়ঃ" value={dobInWords} />
                    </div>

                    {/* Row 8: Closing Character Statements */}
                    <div className="pt-3 space-y-2 text-[13.6px] leading-[1.75]">
                      <p>
                        বিদ্যালয়ে অধ্যয়নরত অবস্থায় সে নিয়ম-শৃঙ্খলা পরিপন্থী এবং রাষ্ট্রদ্রোহী কোন কার্যকলাপে লিপ্ত হন নাই। তার চরিত্র{' '}
                        {data.characterRemark ? data.characterRemark : 'ভাল'}।
                      </p>
                      <p>আমি তাহার জীবনের সর্বাঙ্গীণ উন্নতি কামনা করি।</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3.5 text-[13.8px] leading-[1.6] text-[#111827]">
                    <DottedLineField
                      label="This is to certify that"
                      value={student.name}
                      valueClassName="font-bold text-[15px]"
                    />
                    <div className="grid grid-cols-2 gap-6">
                      <DottedLineField label="Father:" value={student.fatherName} />
                      <DottedLineField label="Mother:" value={student.motherName} />
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      <DottedLineField label="Village:" value={student.village} />
                      <DottedLineField label="Post Office:" value={student.postOffice} />
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      <DottedLineField label="Upazila:" value={student.upazila} />
                      <DottedLineField label="District:" value={student.district} />
                    </div>
                    <p className="pt-2 text-justify leading-[1.9]">
                      was a regular student of this institution. She appeared at the{' '}
                      <strong>{data.examTitle}</strong> Examination of{' '}
                      <strong>{examYearDisplay || '......'}</strong> under{' '}
                      <strong>{boardDisplay}</strong> Education Board from{' '}
                      <strong>{schoolName}</strong> in <strong>{groupDisplay}</strong> group and
                      passed with GPA <strong>{gpaDisplay || '......'}</strong>.
                    </p>
                    <div className="grid grid-cols-3 gap-5 pt-1">
                      <DottedLineField label="Roll No:" value={rollDisplay} />
                      <DottedLineField label="Reg. No:" value={regDisplay} />
                      <DottedLineField label="Session:" value={sessionDisplay} />
                    </div>
                    <div className="grid grid-cols-[36%_64%] gap-5">
                      <DottedLineField label="Date of Birth:" value={dobDmy} />
                      <DottedLineField label="In Words:" value={dobInWords} />
                    </div>
                    <div className="pt-3 space-y-2 text-[13.5px] leading-[1.75]">
                      <p>
                        While studying at this school, she did not take part in any activity against
                        discipline or the state. Her moral character is{' '}
                        {data.characterRemark || 'good'}.
                      </p>
                      <p>I wish her every success in life.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Signature Row */}
              <div className="relative z-10 flex items-end justify-between pt-8">
                {/* Left: Issuer Signature + Date */}
                <div className="w-[215px]">
                  <div className="h-9 flex items-end justify-center mb-0.5">
                    {classTeacher?.signatureDataUrl && (
                      <img
                        src={classTeacher.signatureDataUrl}
                        alt="Issuer Signature"
                        className="max-h-full object-contain"
                      />
                    )}
                  </div>
                  <div className="text-center text-[13px] font-bold text-[#111827] mb-1.5">
                    {bn ? 'ইস্যুকারীর স্বাক্ষর' : "Issuer's Signature"}
                  </div>
                  <DottedLineField
                    label={bn ? 'তারিখঃ' : 'Date:'}
                    value={issueDateDmy}
                    className="text-[12.5px]"
                    valueClassName="font-medium"
                  />
                </div>

                {/* Right: Head Teacher Signature + School Name */}
                <div className="text-center min-w-[200px]">
                  <div className="h-11 flex items-end justify-center mb-1">
                    {settings.signatureDataUrl && (
                      <img
                        src={settings.signatureDataUrl}
                        alt="Head Teacher Signature"
                        className="max-h-full object-contain"
                      />
                    )}
                  </div>
                  <div className="text-[13.5px] font-bold text-[#111827] leading-tight">
                    {bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}
                  </div>
                  <div className="text-[12px] text-[#1F2937] leading-tight mt-0.5">
                    {schoolName}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
