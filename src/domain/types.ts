export type UserRole = 'admin' | 'teacher' | 'student' | 'viewer';

export type StudentStatus = 'active' | 'transferred' | 'passed_out' | 'archived';

export type Language = 'bn' | 'en';

export type ThemeMode = 'light' | 'dark';

export interface GradeBand {
  minPercent: number;
  letter: string;
  point: number;
}

export interface GradingPolicy {
  version: string;
  bands: GradeBand[];
  juniorClasses: string[]; // Classes using combined 33% pass rule across Written + MCQ + Practical (default ['6', '7', '8'])
  seniorClasses: string[]; // Classes using strict per-component >= 33% pass rule (default ['9', '10'])
  enforceCaPass: boolean; // Default false
  seniorMinPassGradeD: boolean; // Deprecated/ignored legacy flag — kept false for schema compatibility
  fourthSubjectBonusThresholdGp: number; // Default 2.0
  fourthSubjectMarksSurplusThreshold: number; // Default 40
  maxGpa: number; // Default 5.0
  requireOptionalForComplete: boolean; // Default false (flags optionalPending for review)
  treatMissingAsZero: boolean; // Default false (missing => Incomplete)
}

export interface ExamConfig {
  id: string;
  name: string;
  nameBn?: string;
  order: number;
  isFinal?: boolean;
}

export interface PublicationConfig {
  enabled: boolean;
  releaseAt: string | null; // ISO UTC timestamp
  showPosition: boolean;
  publishedAt?: string | null;
  publishedBy?: string | null;
}

export interface LocalAuthConfig {
  adminName: string;
  adminUsername: string;
  passwordHash: string;
  passwordSalt: string;
  role: UserRole;
  isDefaultPassword?: boolean;
  passwordChangedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureFlags {
  feesEnabled: boolean;
  expensesEnabled: boolean;
  seatMapEnabled: boolean;
  noticesEnabled: boolean;
  timetableEnabled: boolean;
  enquiriesEnabled?: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  feesEnabled: true,
  expensesEnabled: true,
  seatMapEnabled: true,
  noticesEnabled: true,
  timetableEnabled: true,
  enquiriesEnabled: true,
};

export interface SchoolSettings {
  id: string; // 'default'
  schoolName: string;
  schoolNameBn: string;
  eiin: string;
  address: string;
  email: string;
  website: string;
  phone: string;
  motto: string;
  headTeacherName: string;
  headTeacherTitle: string;
  logoDataUrl: string;
  signatureDataUrl: string;
  academicYear: string;
  classes: string[];
  sections: string[];
  exams: ExamConfig[];
  gradingPolicy: GradingPolicy;
  monthlyCaEnabled: boolean;
  publicationSettingsByYearExam: Record<string, PublicationConfig>;
  language: Language;
  theme: ThemeMode;
  timezone: string;
  currencySymbol?: string;
  currencyCode?: string;
  featureFlags?: FeatureFlags;
  enquiryFormFees?: Record<string, number>;
  boardName?: string;
  combinedFinalWeights?: { halfYearly: number; annual: number };
  showVerificationQr?: boolean;
  examSchedules?: Record<string, ExamScheduleRow[]>;
  appOrgName: string;
  appCredits: string;
  appCreditsBn?: string;
  classTeachers?: Record<string, { name: string; signatureDataUrl?: string }>;
  setupCompleted: boolean;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  revision: number;
}

export interface ExamScheduleRow {
  id: string;
  date: string;
  day: string;
  time: string;
  subject: string;
  code: string;
  room?: string;
}

export interface StudentHistoryEntry {
  id: string;
  academicYear: string;
  className: string;
  section: string;
  roll: string;
  examId?: string;
  examName?: string;
  totalMarks?: number;
  gpa?: number;
  grade?: string;
  status?: string;
  meritPosition?: number | null;
  action: 'enrolled' | 'promoted' | 'retained' | 'passed_out' | 'transferred' | 'archived' | 'updated';
  note?: string;
  timestamp: string;
}

export interface Student {
  id: string; // UUID primary key
  institutionId?: string;
  academicYear: string;
  className: string;
  section: string;
  roll: string;
  name: string;
  fatherName: string;
  motherName: string;
  dateOfBirth: string;
  village: string;
  postOffice: string;
  upazila: string;
  district: string;
  mobile: string;
  photoDataUrl?: string;
  signatureDataUrl?: string;
  group?: string; // Science, Humanities, Business Studies
  bloodGroup?: string;
  religion?: string;
  admissionNo?: string;
  formRefNo?: string;
  previousSchool?: string;
  tcNumber?: string;
  documentDataUrl?: string;
  documentName?: string;
  registrationNo?: string;
  transportFeeEnabled?: boolean;
  transportFeeAmount?: number;
  roomLabel?: string;
  seatLabel?: string;
  status: StudentStatus;
  deletedAt?: string | null;
  history: StudentHistoryEntry[];
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  revision: number;
}

export interface Subject {
  id: string; // UUID primary key
  institutionId?: string;
  className: string;
  sectionScope: string; // 'ALL' or specific section name
  name: string;
  nameBn?: string;
  code?: string;
  isFourthSubject: boolean;
  isCompulsory: boolean;
  pairedSubjectGroup: string; // '', 'BANGLA', 'ENGLISH', or custom group id
  writtenMax: number;
  mcqMax: number;
  practicalMax: number;
  caMax: number;
  writtenPass: number;
  mcqPass: number;
  practicalPass: number;
  caPass: number;
  sortOrder: number;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  revision: number;
}

export interface MarkRecord {
  id: string; // UUID
  institutionId?: string;
  academicYear: string;
  examId: string;
  studentId: string;
  subjectId: string;
  written: number | null;
  mcq: number | null;
  practical: number | null;
  ca: number | null;
  absent: boolean;
  enteredBy: string;
  enteredAt: string;
  updatedAt: string;
  revision: number;
}

export interface AcademicArchive {
  id: string;
  academicYear: string;
  archivedAt: string;
  archivedBy: string;
  settingsSnapshot: SchoolSettings;
  studentsSnapshot: Student[];
  subjectsSnapshot: Subject[];
  marksSnapshot: MarkRecord[];
  checksum: string;
  schemaVersion: number;
  readOnly: true;
}

export interface AlumniRecord {
  id: string;
  studentId: string;
  name: string;
  fatherName: string;
  motherName: string;
  outYear: string;
  outStatus: 'passed_out' | 'transferred' | 'left';
  lastClass: string;
  lastSection: string;
  lastRoll: string;
  finalTotal?: number;
  finalGpa?: number;
  finalGrade?: string;
  history: StudentHistoryEntry[];
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  actor: string;
  action: string;
  entityType: 'settings' | 'student' | 'subject' | 'mark' | 'promotion' | 'backup' | 'publication' | 'sync' | 'fee' | 'fee_structure' | 'expense' | 'notice' | 'timetable' | 'room' | 'user' | 'enquiry' | 'attendance';
  entityId: string;
  summary: string;
  before?: unknown;
  after?: unknown;
  timestamp: string;
}

export interface SyncOutboxItem {
  id: string;
  entity: 'settings' | 'student' | 'subject' | 'mark' | 'archive' | 'alumni' | 'public_result' | 'audit';
  entityId: string;
  operation: 'upsert' | 'delete';
  payload: unknown;
  baseRevision: number;
  createdAt: string;
  retryCount: number;
  lastError: string | null;
  state: 'pending' | 'synced' | 'conflict' | 'failed';
  conflictRemotePayload?: unknown;
}

export interface BackupRecord {
  id: string;
  label: string;
  createdAt: string;
  reason: 'manual' | 'pre_promotion' | 'pre_restore' | 'pre_reset';
  academicYear: string;
  schemaVersion: number;
  counts: {
    students: number;
    subjects: number;
    marks: number;
    archives: number;
    alumni: number;
    fees?: number;
    expenses?: number;
  };
  dataJson: string;
}

export interface PublicResultProjection {
  id: string; // `${academicYear}_${examId}_${className}_${section}_${roll}`
  academicYear: string;
  examId: string;
  examName: string;
  className: string;
  section: string;
  roll: string;
  studentName: string;
  schoolName: string;
  eiin: string;
  logoUrl?: string;
  subjects: Array<{
    name: string;
    written: number | null;
    mcq: number | null;
    practical: number | null;
    ca: number | null;
    baseTotal: number;
    convertedBase: number;
    finalTotal: number;
    fullMarks: number;
    letter: string;
    gradePoint: number;
    passed: boolean;
    absent: boolean;
    missing: boolean;
    isFourthSubject: boolean;
    pairedGroup: string;
  }>;
  totalMarks: number;
  fullMarks: number;
  gpa: number;
  letterGrade: string;
  status: 'Passed' | 'Failed' | 'Incomplete' | 'NoSubjects';
  position: number | null;
  failedSubjects: string[];
  missingSubjects: string[];
  optionalBonusGp: number;
  optionalSurplusMarks: number;
  publishedAt: string;
  releaseAt: string | null;
  enabled: boolean;
}

// Calculation result types
export interface SubjectMarkResult {
  subject: Subject;
  mark: MarkRecord | null;
  missing: boolean;
  absent: boolean;
  written: number | null;
  mcq: number | null;
  practical: number | null;
  ca: number | null;
  baseMax: number;
  baseObtained: number;
  convertedBase: number;
  subjectFullMarks: number;
  subjectObtained: number;
  percentage: number;
  passed: boolean;
  letterGrade: string;
  gradePoint: number;
  failReasons: string[];
}

export interface PairedGroupResult {
  groupKey: string;
  label: string;
  papers: SubjectMarkResult[];
  combinedBaseMax: number;
  combinedBaseObtained: number;
  combinedConvertedBase: number;
  combinedCaMax: number;
  combinedCaObtained: number;
  combinedFullMarks: number;
  combinedObtained: number;
  combinedPercentage: number;
  passed: boolean;
  absent: boolean;
  missing: boolean;
  letterGrade: string;
  gradePoint: number;
}

export interface StudentExamResult {
  student: Student;
  academicYear: string;
  examId: string;
  subjectResults: SubjectMarkResult[];
  pairedGroups: PairedGroupResult[];
  compulsoryUnitsCount: number;
  compulsoryTotalMarks: number;
  compulsoryFullMarks: number;
  compulsoryGpSum: number;
  optionalSubjectResult: SubjectMarkResult | null;
  optionalSurplusMarks: number;
  optionalBonusGp: number;
  optionalPending: boolean;
  totalMarks: number;
  fullMarks: number;
  gpa: number;
  letterGrade: string;
  status: 'Passed' | 'Failed' | 'Incomplete' | 'NoSubjects';
  failedSubjects: string[];
  missingSubjects: string[];
  position: number | null;
  comment: string;
}

export type PromotionAction = 'promote' | 'retain' | 'pass_out' | 'transferred';

export interface PromotionProposal {
  studentId: string;
  studentName: string;
  fromClass: string;
  fromSection: string;
  fromRoll: string;
  resultStatus: StudentExamResult['status'];
  totalMarks: number;
  gpa: number;
  letterGrade: string;
  meritRank: number | null;
  defaultAction: PromotionAction;
  action: PromotionAction;
  toClass: string;
  toSection: string;
  toRoll: string;
}

export const DEFAULT_GRADE_BANDS: GradeBand[] = [
  { minPercent: 80, letter: 'A+', point: 5.0 },
  { minPercent: 70, letter: 'A', point: 4.0 },
  { minPercent: 60, letter: 'A-', point: 3.5 },
  { minPercent: 50, letter: 'B', point: 3.0 },
  { minPercent: 40, letter: 'C', point: 2.0 },
  { minPercent: 33, letter: 'D', point: 1.0 },
  { minPercent: 0, letter: 'F', point: 0.0 },
];

export const DEFAULT_GRADING_POLICY: GradingPolicy = {
  version: '2.1.0',
  bands: DEFAULT_GRADE_BANDS,
  juniorClasses: ['6', '7', '8'],
  seniorClasses: ['9', '10'],
  enforceCaPass: false,
  seniorMinPassGradeD: false,
  fourthSubjectBonusThresholdGp: 2.0,
  fourthSubjectMarksSurplusThreshold: 40,
  maxGpa: 5.0,
  requireOptionalForComplete: false,
  treatMissingAsZero: false,
};

export const CURRENT_SCHEMA_VERSION = 4;

// Optional feature-flagged module records
export interface FeeRecord {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  className: string;
  section: string;
  roll: string;
  academicYear: string;
  feeType: string;
  feeStructureId?: string;
  month?: string;
  amountDue: number;
  amountPaid: number;
  paymentDate: string;
  paymentMethod: 'cash' | 'bkash' | 'nagad' | 'bank' | 'other';
  note?: string;
  createdAt: string;
  createdBy: string;
  deletedAt?: string | null;
}

export type FeeFrequency = 'monthly' | 'one_time' | 'exam' | 'annual';

export interface FeeStructureRecord {
  id: string;
  academicYear: string;
  className: string;
  title: string;
  feeType: string;
  amount: number;
  frequency: FeeFrequency;
  dueDate?: string;
  active: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type EnquiryStatus = 'new' | 'form_issued' | 'follow_up' | 'converted' | 'closed';

export interface EnquiryRecord {
  id: string;
  enquiryNo: string;
  academicYear: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  mobile: string;
  desiredClass: string;
  section?: string;
  group?: string;
  dateOfBirth?: string;
  previousSchool?: string;
  address?: string;
  status: EnquiryStatus;
  formIssued: boolean;
  formFee: number;
  discountAmount: number;
  discountReason?: string;
  netFormFee: number;
  followUpDate?: string;
  notes?: string;
  convertedStudentId?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  academicYear: string;
  date: string; // YYYY-MM-DD
  status: 'present' | 'absent' | 'late' | 'leave';
  note?: string;
  updatedAt: string;
}

export interface FeeDeletionLog {
  id: string;
  feeId: string;
  receiptNo: string;
  studentName: string;
  amountPaid: number;
  reason: string;
  deletedBy: string;
  deletedAt: string;
}

export interface ExpenseRecord {
  id: string;
  voucherNo: string;
  date: string;
  category: string;
  title: string;
  amount: number;
  paymentMethod: 'cash' | 'bkash' | 'nagad' | 'bank' | 'other';
  note?: string;
  createdAt: string;
  createdBy: string;
}

export interface NoticeRecord {
  id: string;
  title: string;
  body: string;
  date: string;
  category: 'general' | 'exam' | 'holiday' | 'fee';
  createdAt: string;
}

export interface TimetableEntry {
  id: string;
  day: string;
  period: number;
  time: string;
  className: string;
  section: string;
  subject: string;
  teacher: string;
}

export interface HallRoomRecord {
  id: string;
  roomName: string;
  building: string;
  capacity: number;
  rows: number;
  cols: number;
  seatsPerBench: number;
  occupiedCount: number;
  notes?: string;
}

export type LocalUserRole = 'admin' | 'teacher' | 'student' | 'accountant' | 'viewer';

export interface LocalUserRecord {
  id: string;
  username: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: LocalUserRole;
  studentId?: string;
  active: boolean;
  passwordHash: string;
  passwordSalt: string;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  email?: string;
  role: LocalUserRole;
  studentId?: string;
  source: 'local-admin' | 'local-user' | 'server' | 'firebase';
}

export interface LoginResult {
  ok: boolean;
  user?: SessionUser;
  role?: LocalUserRole;
  redirectTo?: string;
  error?: string;
}
