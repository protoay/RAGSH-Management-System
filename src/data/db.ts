/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import Dexie, { Table } from 'dexie';
import {
  AcademicArchive,
  AlumniRecord,
  AttendanceRecord,
  AuditEvent,
  BackupRecord,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_GRADING_POLICY,
  EnquiryRecord,
  ExpenseRecord,
  FeeDeletionLog,
  FeeRecord,
  FeeStructureRecord,
  HallRoomRecord,
  LocalAuthConfig,
  LocalUserRecord,
  MarkRecord,
  NoticeRecord,
  SchoolSettings,
  Student,
  Subject,
  SyncOutboxItem,
  TimetableEntry,
} from '../domain/types';
import { MANDATORY_EXAMS, enforceMandatoryExams } from '../domain/subjectPresets';
import {
  DEFAULT_DEVELOPER_CREDIT_BN,
  DEFAULT_DEVELOPER_CREDIT_EN,
  DEFAULT_INSTITUTION_PROFILE,
  LEGACY_CREDIT_BN_LIST,
  LEGACY_CREDIT_EN_LIST,
} from '../domain/credits';
import { nowIso } from '../domain/utils';

export function createDefaultSettings(): SchoolSettings {
  const ts = nowIso();
  return {
    id: 'default',
    schoolName: DEFAULT_INSTITUTION_PROFILE.schoolName,
    schoolNameBn: DEFAULT_INSTITUTION_PROFILE.schoolNameBn,
    eiin: DEFAULT_INSTITUTION_PROFILE.eiin,
    address: DEFAULT_INSTITUTION_PROFILE.address,
    email: '',
    website: '',
    phone: '',
    motto: '',
    headTeacherName: '',
    headTeacherTitle: 'Head Teacher',
    logoDataUrl: '',
    signatureDataUrl: '',
    academicYear: String(new Date().getFullYear()),
    classes: ['6', '7', '8', '9', '10'],
    sections: ['A', 'B'],
    exams: MANDATORY_EXAMS.map((e) => ({ ...e })),
    gradingPolicy: structuredClone(DEFAULT_GRADING_POLICY),
    monthlyCaEnabled: false,
    publicationSettingsByYearExam: {},
    language: 'bn',
    theme: 'light',
    timezone: 'Asia/Dhaka',
    currencySymbol: '৳',
    currencyCode: 'BDT',
    featureFlags: { ...DEFAULT_FEATURE_FLAGS },
    enquiryFormFees: {},
    boardName: '',
    combinedFinalWeights: { halfYearly: 50, annual: 50 },
    appOrgName: 'Institution Academic Office',
    appCredits: DEFAULT_DEVELOPER_CREDIT_EN,
    appCreditsBn: DEFAULT_DEVELOPER_CREDIT_BN,
    setupCompleted: false,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: ts,
    updatedAt: ts,
    updatedBy: 'system',
    revision: 1,
  };
}

export class SchoolDatabase extends Dexie {
  settings!: Table<SchoolSettings, string>;
  localAuth!: Table<LocalAuthConfig & { id: string }, string>;
  students!: Table<Student, string>;
  subjects!: Table<Subject, string>;
  marks!: Table<MarkRecord, string>;
  archives!: Table<AcademicArchive, string>;
  alumni!: Table<AlumniRecord, string>;
  auditEvents!: Table<AuditEvent, string>;
  syncOutbox!: Table<SyncOutboxItem, string>;
  backups!: Table<BackupRecord, string>;
  fees!: Table<FeeRecord, string>;
  feeStructures!: Table<FeeStructureRecord, string>;
  feeDeletionLogs!: Table<FeeDeletionLog, string>;
  expenses!: Table<ExpenseRecord, string>;
  notices!: Table<NoticeRecord, string>;
  timetable!: Table<TimetableEntry, string>;
  hallRooms!: Table<HallRoomRecord, string>;
  localUsers!: Table<LocalUserRecord, string>;
  enquiries!: Table<EnquiryRecord, string>;
  attendance!: Table<AttendanceRecord, string>;

  constructor() {
    super('SchoolManagementSystemDB');
    this.version(1).stores({
      settings: 'id',
      localAuth: 'id',
      students: 'id, academicYear, className, section, roll, status, [academicYear+className+section], updatedAt',
      subjects: 'id, className, sectionScope, sortOrder, pairedSubjectGroup, isFourthSubject',
      marks: 'id, academicYear, examId, studentId, subjectId, [academicYear+examId+studentId+subjectId], [academicYear+examId], updatedAt',
      archives: 'id, academicYear, archivedAt',
      alumni: 'id, studentId, outYear, outStatus',
      auditEvents: 'id, timestamp, entityType, entityId',
      syncOutbox: 'id, state, entity, entityId, createdAt',
      backups: 'id, createdAt, reason',
    });
    this.version(2).stores({
      settings: 'id',
      localAuth: 'id',
      students: 'id, academicYear, className, section, roll, status, [academicYear+className+section], updatedAt',
      subjects: 'id, className, sectionScope, sortOrder, pairedSubjectGroup, isFourthSubject',
      marks: 'id, academicYear, examId, studentId, subjectId, [academicYear+examId+studentId+subjectId], [academicYear+examId], updatedAt',
      archives: 'id, academicYear, archivedAt',
      alumni: 'id, studentId, outYear, outStatus',
      auditEvents: 'id, timestamp, entityType, entityId',
      syncOutbox: 'id, state, entity, entityId, createdAt',
      backups: 'id, createdAt, reason',
      fees: 'id, receiptNo, studentId, academicYear, paymentDate, deletedAt',
      feeDeletionLogs: 'id, feeId, receiptNo, deletedAt',
      expenses: 'id, voucherNo, date, category',
      notices: 'id, date, category, createdAt',
      timetable: 'id, day, className, section, period',
      hallRooms: 'id, roomName, building',
    });
    this.version(3).stores({
      settings: 'id',
      localAuth: 'id',
      students: 'id, academicYear, className, section, roll, status, [academicYear+className+section], updatedAt',
      subjects: 'id, className, sectionScope, sortOrder, pairedSubjectGroup, isFourthSubject',
      marks: 'id, academicYear, examId, studentId, subjectId, [academicYear+examId+studentId+subjectId], [academicYear+examId], updatedAt',
      archives: 'id, academicYear, archivedAt',
      alumni: 'id, studentId, outYear, outStatus',
      auditEvents: 'id, timestamp, entityType, entityId',
      syncOutbox: 'id, state, entity, entityId, createdAt',
      backups: 'id, createdAt, reason',
      fees: 'id, receiptNo, studentId, academicYear, paymentDate, deletedAt',
      feeDeletionLogs: 'id, feeId, receiptNo, deletedAt',
      expenses: 'id, voucherNo, date, category',
      notices: 'id, date, category, createdAt',
      timetable: 'id, day, className, section, period',
      hallRooms: 'id, roomName, building',
      localUsers: 'id, username, role, active',
    });
    this.version(4).stores({
      settings: 'id',
      localAuth: 'id',
      students: 'id, academicYear, className, section, roll, status, [academicYear+className+section], updatedAt',
      subjects: 'id, className, sectionScope, sortOrder, pairedSubjectGroup, isFourthSubject',
      marks: 'id, academicYear, examId, studentId, subjectId, [academicYear+examId+studentId+subjectId], [academicYear+examId], updatedAt',
      archives: 'id, academicYear, archivedAt',
      alumni: 'id, studentId, outYear, outStatus',
      auditEvents: 'id, timestamp, entityType, entityId',
      syncOutbox: 'id, state, entity, entityId, createdAt',
      backups: 'id, createdAt, reason',
      fees: 'id, receiptNo, studentId, feeStructureId, academicYear, paymentDate, deletedAt',
      feeStructures: 'id, academicYear, className, feeType, active',
      feeDeletionLogs: 'id, feeId, receiptNo, deletedAt',
      expenses: 'id, voucherNo, date, category',
      notices: 'id, date, category, createdAt',
      timetable: 'id, day, className, section, period',
      hallRooms: 'id, roomName, building',
      localUsers: 'id, username, role, active',
      enquiries: 'id, enquiryNo, academicYear, desiredClass, status, createdAt',
      attendance: 'id, studentId, academicYear, date, [studentId+date]',
    });
  }
}

export const db = new SchoolDatabase();

/** Explicit schema upgrade hook — always preserves existing data while enforcing mandatory exam rules & backfilling defaults. */
export async function runMigrations(): Promise<void> {
  const existing = await db.settings.get('default');
  if (!existing) {
    await db.settings.put(createDefaultSettings());
    return;
  }

  const normalizedExams = enforceMandatoryExams(existing.exams);
  const trimmedEn = existing.appCredits?.trim() ?? '';
  const trimmedBn = existing.appCreditsBn?.trim() ?? '';
  const isLegacyEn = !trimmedEn || LEGACY_CREDIT_EN_LIST.includes(trimmedEn);
  const isLegacyBn = !trimmedBn || LEGACY_CREDIT_BN_LIST.includes(trimmedBn);
  const needsProfileBackfill =
    !existing.schoolName?.trim() &&
    !existing.schoolNameBn?.trim() &&
    !existing.eiin?.trim();

  const needsHeadTitleCleanup = existing.headTeacherTitle?.trim() === 'Head Teacher / Principal';

  const needsUpdate =
    existing.monthlyCaEnabled !== false ||
    existing.gradingPolicy?.seniorMinPassGradeD === true ||
    isLegacyEn ||
    isLegacyBn ||
    needsProfileBackfill ||
    needsHeadTitleCleanup ||
    existing.exams.length !== normalizedExams.length ||
    existing.exams.some((e, i) => e.id !== normalizedExams[i]?.id) ||
    !existing.currencySymbol ||
    !existing.featureFlags ||
    (existing.schemaVersion ?? 0) < CURRENT_SCHEMA_VERSION;

  if (needsUpdate) {
    await db.settings.put({
      ...createDefaultSettings(),
      ...existing,
      headTeacherTitle: needsHeadTitleCleanup ? 'Head Teacher' : existing.headTeacherTitle || 'Head Teacher',
      schoolName: existing.schoolName?.trim() || DEFAULT_INSTITUTION_PROFILE.schoolName,
      schoolNameBn: existing.schoolNameBn?.trim() || DEFAULT_INSTITUTION_PROFILE.schoolNameBn,
      eiin: existing.eiin?.trim() || DEFAULT_INSTITUTION_PROFILE.eiin,
      address: existing.address?.trim() || DEFAULT_INSTITUTION_PROFILE.address,
      appCredits: isLegacyEn ? DEFAULT_DEVELOPER_CREDIT_EN : existing.appCredits,
      appCreditsBn: isLegacyBn ? DEFAULT_DEVELOPER_CREDIT_BN : existing.appCreditsBn,
      exams: normalizedExams,
      monthlyCaEnabled: false,
      currencySymbol: existing.currencySymbol || '৳',
      currencyCode: existing.currencyCode || 'BDT',
      featureFlags: {
        ...DEFAULT_FEATURE_FLAGS,
        ...(existing.featureFlags ?? {}),
      },
      enquiryFormFees: existing.enquiryFormFees ?? {},
      gradingPolicy: {
        ...DEFAULT_GRADING_POLICY,
        ...(existing.gradingPolicy ?? {}),
        enforceCaPass: false,
        seniorMinPassGradeD: false,
      },
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: nowIso(),
    });
  }
}
