import { z } from 'zod';
import { isValidBdMobile, normalizeDigits } from '../../domain/utils';

export const StudentFormSchema = z.object({
  academicYear: z.string().trim().min(4, 'Academic year is required').max(20),
  className: z.string().trim().min(1, 'Class is required').max(30),
  section: z.string().trim().min(1, 'Section is required').max(30),
  roll: z
    .string()
    .trim()
    .min(1, 'Roll is required')
    .max(20)
    .transform((v) => normalizeDigits(v)),
  name: z.string().trim().min(1, 'Student name is required').max(150),
  fatherName: z.string().trim().max(150).default(''),
  motherName: z.string().trim().max(150).default(''),
  dateOfBirth: z.string().trim().max(30).default(''),
  village: z.string().trim().max(120).default(''),
  postOffice: z.string().trim().max(120).default(''),
  upazila: z.string().trim().max(120).default(''),
  district: z.string().trim().max(120).default(''),
  mobile: z
    .string()
    .trim()
    .default('')
    .transform((v) => normalizeDigits(v).replace(/[\s-]/g, ''))
    .refine((v) => isValidBdMobile(v), 'Invalid Bangladesh mobile number (expected 01 followed by 9 digits)'),
  photoDataUrl: z.string().optional().default(''),
  signatureDataUrl: z.string().optional().default(''),
  group: z.string().trim().max(40).optional().default(''),
  bloodGroup: z.string().trim().max(10).optional().default(''),
  religion: z.string().trim().max(40).optional().default(''),
  admissionNo: z
    .string()
    .trim()
    .max(40)
    .optional()
    .default('')
    .transform((v) => normalizeDigits(v)),
  formRefNo: z
    .string()
    .trim()
    .max(60)
    .optional()
    .default('')
    .transform((v) => normalizeDigits(v)),
  previousSchool: z.string().trim().max(160).optional().default(''),
  tcNumber: z
    .string()
    .trim()
    .max(60)
    .optional()
    .default('')
    .transform((v) => normalizeDigits(v)),
  documentDataUrl: z.string().optional().default(''),
  documentName: z.string().trim().max(160).optional().default(''),
  registrationNo: z.string().trim().max(40).optional().default(''),
  transportFeeEnabled: z.boolean().optional().default(false),
  transportFeeAmount: z.number().min(0).max(100000).optional().default(0),
  roomLabel: z.string().trim().max(40).optional().default(''),
  seatLabel: z.string().trim().max(40).optional().default(''),
  status: z.enum(['active', 'transferred', 'passed_out', 'archived']).default('active'),
});

export const SubjectFormSchema = z
  .object({
    className: z.string().trim().min(1, 'Class is required').max(30),
    sectionScope: z.string().trim().min(1).max(30).default('ALL'),
    name: z.string().trim().min(1, 'Subject name is required').max(120),
    nameBn: z.string().trim().max(120).default(''),
    code: z.string().trim().max(20).default(''),
    isFourthSubject: z.boolean().default(false),
    isCompulsory: z.boolean().default(true),
    pairedSubjectGroup: z.string().trim().max(40).default(''),
    writtenMax: z.number().min(0).max(500),
    mcqMax: z.number().min(0).max(500),
    practicalMax: z.number().min(0).max(500),
    caMax: z.number().min(0).max(500).default(0),
    writtenPass: z.number().min(0).max(500),
    mcqPass: z.number().min(0).max(500),
    practicalPass: z.number().min(0).max(500),
    caPass: z.number().min(0).max(500).default(0),
    sortOrder: z.number().int().min(0).max(999).default(1),
  })
  .refine((d) => d.writtenPass <= d.writtenMax, {
    message: 'Written pass mark cannot exceed written full mark',
    path: ['writtenPass'],
  })
  .refine((d) => d.mcqPass <= d.mcqMax, {
    message: 'MCQ pass mark cannot exceed MCQ full mark',
    path: ['mcqPass'],
  })
  .refine((d) => d.practicalPass <= d.practicalMax, {
    message: 'Practical pass mark cannot exceed practical full mark',
    path: ['practicalPass'],
  })
  .refine((d) => d.caPass <= d.caMax, {
    message: 'CA pass mark cannot exceed CA full mark',
    path: ['caPass'],
  });

export const BackupFileSchema = z.object({
  format: z.literal('school-management-system-backup'),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string().min(1),
  settings: z.record(z.string(), z.unknown()),
  students: z.array(z.record(z.string(), z.unknown())),
  subjects: z.array(z.record(z.string(), z.unknown())),
  marks: z.array(z.record(z.string(), z.unknown())),
  archives: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  alumni: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  auditEvents: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  fees: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  feeDeletionLogs: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  expenses: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  notices: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  timetable: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  hallRooms: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  localUsers: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  feeStructures: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  enquiries: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  attendance: z.array(z.record(z.string(), z.unknown())).optional().default([]),
});
