import { ExamConfig, Subject } from './types';

/**
 * Mandatory Exam Override:
 * Only Half-Yearly (অর্ধবার্ষিক) and Annual (বার্ষিক) examinations are supported.
 * Monthly/weekly tests and CA conversion are disabled by default.
 */
export const MANDATORY_EXAMS: ExamConfig[] = [
  { id: 'half-yearly', name: 'Half-Yearly Examination', nameBn: 'অর্ধবার্ষিক পরীক্ষা', order: 1, isFinal: false },
  { id: 'annual', name: 'Annual Examination', nameBn: 'বার্ষিক পরীক্ষা', order: 2, isFinal: true },
];

export type SubjectPresetKey =
  | 'standard-100'
  | 'language-100'
  | 'ict-junior-50'
  | 'ict-senior-50'
  | 'science-senior-50';

export interface SubjectPreset {
  key: SubjectPresetKey;
  label: string;
  labelBn: string;
  description: string;
  writtenMax: number;
  mcqMax: number;
  practicalMax: number;
  caMax: number;
  writtenPass: number;
  mcqPass: number;
  practicalPass: number;
  caPass: number;
}

export const SUBJECT_PRESETS: Record<SubjectPresetKey, SubjectPreset> = {
  'standard-100': {
    key: 'standard-100',
    label: 'Standard Subject (100)',
    labelBn: 'সাধারণ বিষয় (১০০)',
    description: 'Written/CQ 70 + MCQ 30 = 100 marks',
    writtenMax: 70,
    mcqMax: 30,
    practicalMax: 0,
    caMax: 0,
    writtenPass: 23.1,
    mcqPass: 9.9,
    practicalPass: 0,
    caPass: 0,
  },
  'language-100': {
    key: 'language-100',
    label: 'English / Writing (100)',
    labelBn: 'ইংরেজি / রচনামূলক (১০০)',
    description: 'Written 100 = 100 marks',
    writtenMax: 100,
    mcqMax: 0,
    practicalMax: 0,
    caMax: 0,
    writtenPass: 33,
    mcqPass: 0,
    practicalPass: 0,
    caPass: 0,
  },
  'ict-junior-50': {
    key: 'ict-junior-50',
    label: 'ICT — Classes 6–8 (50)',
    labelBn: 'তথ্য ও যোগাযোগ প্রযুক্তি — ৬ষ্ঠ–৮ম (৫০)',
    description: 'Written/CQ 10 + MCQ 15 (Theory 25) + Practical 25 = 50 marks',
    writtenMax: 10,
    mcqMax: 15,
    practicalMax: 25,
    caMax: 0,
    writtenPass: 3.3,
    mcqPass: 4.95,
    practicalPass: 8.25,
    caPass: 0,
  },
  'ict-senior-50': {
    key: 'ict-senior-50',
    label: 'ICT — Classes 9–10 (50)',
    labelBn: 'তথ্য ও যোগাযোগ প্রযুক্তি — ৯ম–১০ম (৫০)',
    description: 'No Written/CQ · MCQ 25 + Practical 25 = 50 marks',
    writtenMax: 0,
    mcqMax: 25,
    practicalMax: 25,
    caMax: 0,
    writtenPass: 0,
    mcqPass: 8.25,
    practicalPass: 8.25,
    caPass: 0,
  },
  'science-senior-50': {
    key: 'science-senior-50',
    label: 'Science / Practical — Classes 9–10 (50)',
    labelBn: 'বিজ্ঞান ও ব্যবহারিক — ৯ম–১০ম (৫০)',
    description: 'No Written/CQ · MCQ 25 + Practical 25 = 50 marks',
    writtenMax: 0,
    mcqMax: 25,
    practicalMax: 25,
    caMax: 0,
    writtenPass: 0,
    mcqPass: 8.25,
    practicalPass: 8.25,
    caPass: 0,
  },
};

export function isIctSubjectName(name: string, nameBn = ''): boolean {
  const combined = `${name} ${nameBn}`.toLowerCase();
  return (
    /\bict\b/.test(combined) ||
    combined.includes('information and communication') ||
    combined.includes('তথ্য') ||
    combined.includes('যোগাযোগ প্রযুক্তি')
  );
}

export function isSeniorScienceSubjectName(name: string, nameBn = ''): boolean {
  const combined = `${name} ${nameBn}`.toLowerCase();
  return (
    /\b(physics|chemistry|biology|science)\b/.test(combined) ||
    combined.includes('পদার্থ') ||
    combined.includes('রসায়ন') ||
    combined.includes('রসায়ন') ||
    combined.includes('জীববিজ্ঞান') ||
    combined.includes('বিজ্ঞান')
  );
}

export function isJuniorGradeClass(className: string): boolean {
  const n = className.replace(/[^0-9]/g, '');
  return n === '6' || n === '7' || n === '8';
}

export function isSeniorGradeClass(className: string): boolean {
  const n = className.replace(/[^0-9]/g, '');
  return n === '9' || n === '10';
}

/** Suggest the mandatory override mark distribution preset for a subject name & class. */
export function detectSubjectPreset(className: string, name: string, nameBn = ''): SubjectPresetKey | null {
  if (isIctSubjectName(name, nameBn)) {
    if (isJuniorGradeClass(className)) return 'ict-junior-50';
    if (isSeniorGradeClass(className)) return 'ict-senior-50';
  }
  if (isSeniorGradeClass(className) && isSeniorScienceSubjectName(name, nameBn)) {
    return 'science-senior-50';
  }
  if (/english/i.test(name) || nameBn.includes('ইংরেজি')) {
    return 'language-100';
  }
  return null;
}

/** Enforce mandatory exam policy: only Half-Yearly & Annual, monthly/CA disabled. */
export function enforceMandatoryExams(exams?: ExamConfig[]): ExamConfig[] {
  if (!exams || exams.length === 0) return MANDATORY_EXAMS.map((e) => ({ ...e }));
  const allowed = exams.filter((e) => e.id === 'half-yearly' || e.id === 'annual');
  const hasHalf = allowed.some((e) => e.id === 'half-yearly');
  const hasAnnual = allowed.some((e) => e.id === 'annual');
  if (hasHalf && hasAnnual) return allowed.sort((a, b) => a.order - b.order);
  return MANDATORY_EXAMS.map((e) => ({ ...e }));
}

/** Helper to normalize ICT/Science defaults when explicitly applying presets. */
export function applyPresetToSubjectFields(presetKey: SubjectPresetKey) {
  const p = SUBJECT_PRESETS[presetKey];
  return {
    writtenMax: p.writtenMax,
    mcqMax: p.mcqMax,
    practicalMax: p.practicalMax,
    caMax: p.caMax,
    writtenPass: p.writtenPass,
    mcqPass: p.mcqPass,
    practicalPass: p.practicalPass,
    caPass: p.caPass,
  };
}

/** Format human-readable breakdown of a subject's marks configuration. */
export function formatSubjectBreakdown(s: Pick<Subject, 'writtenMax' | 'mcqMax' | 'practicalMax'>): string {
  const parts: string[] = [];
  if (s.writtenMax > 0) parts.push(`CQ ${s.writtenMax}`);
  if (s.mcqMax > 0) parts.push(`MCQ ${s.mcqMax}`);
  if (s.practicalMax > 0) parts.push(`Prac ${s.practicalMax}`);
  const total = s.writtenMax + s.mcqMax + s.practicalMax;
  return `${parts.join(' + ')} = ${total}`;
}
