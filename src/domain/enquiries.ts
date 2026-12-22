import { AttendanceRecord, EnquiryRecord, Student } from './types';
import { generateId, normalizeDigits, nowIso } from './utils';

export function computeEnquiryFormNetFee(
  formFee: number,
  discountAmount: number
): { formFee: number; discountAmount: number; netFormFee: number } {
  const safeFee = Math.max(0, Math.round((Number(formFee) || 0) * 100) / 100);
  const safeDiscount = Math.max(0, Math.min(safeFee, Math.round((Number(discountAmount) || 0) * 100) / 100));
  const netFormFee = Math.max(0, Math.round((safeFee - safeDiscount) * 100) / 100);
  return { formFee: safeFee, discountAmount: safeDiscount, netFormFee };
}

export function buildStudentFromEnquiry(params: {
  enquiry: EnquiryRecord;
  roll: string;
  section: string;
  admissionNo?: string;
  actor: string;
}): Student {
  const { enquiry, roll, section, admissionNo, actor } = params;
  const ts = nowIso();
  const normalizedRoll = normalizeDigits(roll.trim()) || '1';
  return {
    id: generateId(),
    academicYear: enquiry.academicYear,
    className: enquiry.desiredClass,
    section: section || enquiry.section || 'A',
    roll: normalizedRoll,
    name: enquiry.studentName.trim(),
    fatherName: enquiry.fatherName.trim(),
    motherName: enquiry.motherName.trim(),
    dateOfBirth: enquiry.dateOfBirth || '',
    village: enquiry.address || '',
    postOffice: '',
    upazila: '',
    district: '',
    mobile: normalizeDigits(enquiry.mobile).replace(/[\s-]/g, ''),
    group: enquiry.group || '',
    admissionNo: normalizeDigits(admissionNo || '').trim(),
    previousSchool: enquiry.previousSchool || '',
    status: 'active',
    history: [
      {
        id: generateId(),
        academicYear: enquiry.academicYear,
        className: enquiry.desiredClass,
        section: section || enquiry.section || 'A',
        roll: normalizedRoll,
        action: 'enrolled',
        note: `Converted from Enquiry ${enquiry.enquiryNo}`,
        timestamp: ts,
      },
    ],
    createdAt: ts,
    updatedAt: ts,
    updatedBy: actor,
    revision: 1,
  };
}

export interface AttendanceSummary {
  totalDays: number;
  present: number;
  absent: number;
  late: number;
  leave: number;
  ratePercent: number;
}

export function summarizeStudentAttendance(records: AttendanceRecord[]): AttendanceSummary {
  let present = 0;
  let absent = 0;
  let late = 0;
  let leave = 0;
  for (const r of records) {
    if (r.status === 'present') present++;
    else if (r.status === 'absent') absent++;
    else if (r.status === 'late') late++;
    else if (r.status === 'leave') leave++;
  }
  const totalDays = present + absent + late + leave;
  const ratePercent = totalDays > 0 ? Math.round(((present + late) / totalDays) * 1000) / 10 : 0;
  return { totalDays, present, absent, late, leave, ratePercent };
}
