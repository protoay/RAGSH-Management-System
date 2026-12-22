/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import {
  DEFAULT_GRADING_POLICY,
  GradeBand,
  GradingPolicy,
  MarkRecord,
  PairedGroupResult,
  SchoolSettings,
  Student,
  StudentExamResult,
  Subject,
  SubjectMarkResult,
} from './types';
import { compareRoll, round2 } from './utils';

/** Mandatory pass ratio (33%) applied to combined marks (6–8) and every active component (9–10). */
export const PASS_THRESHOLD_RATIO = 0.33;

/** Pure 33% threshold check with floating-point tolerance (e.g. 50 * 0.33 = 16.5). */
export function meetsPassPercent(
  obtained: number,
  max: number,
  ratio: number = PASS_THRESHOLD_RATIO
): boolean {
  if (max <= 0) return true;
  return obtained >= max * ratio - 1e-9;
}

/** Resolve subjects that apply to a given class and section. */
export function getSubjectsForClassSection(
  subjects: Subject[],
  className: string,
  section: string
): Subject[] {
  return subjects
    .filter(
      (s) =>
        !s.deletedAt &&
        s.className === className &&
        (!s.sectionScope || s.sectionScope === 'ALL' || s.sectionScope === section)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

/** Detect default paired group only as a convenience helper when creating subjects. */
export function detectPairedGroupByName(name: string): string {
  const n = name.toLowerCase();
  if (
    /bangla\s*(1st|2nd|i|ii|first|second|১ম|২য়|২য়)/i.test(name) ||
    /বাংলা\s*(১ম|২য়|২য়|প্রথম|দ্বিতীয়|দ্বিতীয়)/i.test(name) ||
    n.includes('bangla 1') ||
    n.includes('bangla 2')
  ) {
    return 'BANGLA';
  }
  if (
    /english\s*(1st|2nd|i|ii|first|second|১ম|২য়|২য়)/i.test(name) ||
    /ইংরেজি\s*(১ম|২য়|২য়|প্রথম|দ্বিতীয়|দ্বিতীয়)/i.test(name) ||
    n.includes('english 1') ||
    n.includes('english 2')
  ) {
    return 'ENGLISH';
  }
  return '';
}

/** Check if class uses junior 33% raw base rule (default classes 6–8). */
export function isJuniorClass(className: string, policy: GradingPolicy): boolean {
  const normalized = className.replace(/[^0-9]/g, '');
  return (
    policy.juniorClasses.includes(className) ||
    (normalized !== '' && policy.juniorClasses.includes(normalized))
  );
}

/** Check if class uses senior component-wise pass rule (default classes 9–10). */
export function isSeniorClass(className: string, policy: GradingPolicy): boolean {
  const normalized = className.replace(/[^0-9]/g, '');
  return (
    policy.seniorClasses.includes(className) ||
    (normalized !== '' && policy.seniorClasses.includes(normalized)) ||
    !isJuniorClass(className, policy)
  );
}

/** Determine letter grade and grade point from percentage using configured policy bands. */
export function gradeFromPercentage(
  percentage: number,
  bands: GradeBand[] = DEFAULT_GRADING_POLICY.bands
): { letter: string; point: number } {
  const sorted = [...bands].sort((a, b) => b.minPercent - a.minPercent);
  for (const band of sorted) {
    if (percentage >= band.minPercent - 1e-9) {
      return { letter: band.letter, point: band.point };
    }
  }
  return { letter: 'F', point: 0.0 };
}

/** Compute overall letter grade from GPA. */
export function letterFromGpa(gpa: number, status: StudentExamResult['status']): string {
  if (status === 'Incomplete') return 'INC';
  if (status === 'NoSubjects') return '—';
  if (status === 'Failed' || gpa <= 0) return 'F';
  if (gpa >= 5.0) return 'A+';
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.0) return 'C';
  if (gpa >= 1.0) return 'D';
  return 'F';
}

/** Validate a single mark record against configured subject maxima. */
export function validateMarkAgainstSubject(
  mark: Partial<MarkRecord>,
  subject: Subject,
  monthlyCaEnabled: boolean
): string[] {
  const errors: string[] = [];
  if (mark.absent) return errors;

  const check = (label: string, val: number | null | undefined, max: number) => {
    if (max <= 0) return;
    if (val === null || val === undefined) return;
    if (Number.isNaN(val)) {
      errors.push(`${label} must be a valid number`);
    } else if (val < 0) {
      errors.push(`${label} cannot be negative`);
    } else if (val > max) {
      errors.push(`${label} (${val}) exceeds maximum (${max})`);
    }
  };

  check('Written', mark.written, subject.writtenMax);
  check('MCQ', mark.mcq, subject.mcqMax);
  check('Practical', mark.practical, subject.practicalMax);
  if (monthlyCaEnabled) {
    check('CA', mark.ca, subject.caMax);
  }
  return errors;
}

/** Check if a mark record counts as having any entered mark (distinguishing empty from 0). */
export function hasAnyMarkEntered(mark: MarkRecord | null | undefined): boolean {
  if (!mark) return false;
  if (mark.absent) return true;
  return (
    mark.written !== null ||
    mark.mcq !== null ||
    mark.practical !== null ||
    mark.ca !== null
  );
}

/**
 * C1–C4: Pure single-subject calculation.
 * Never silently treats a missing mark record as zero unless policy.treatMissingAsZero is enabled.
 */
export function calculateSubjectResult(
  subject: Subject,
  mark: MarkRecord | null | undefined,
  className: string,
  monthlyCaEnabled: boolean,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
): SubjectMarkResult {
  const baseMax = subject.writtenMax + subject.mcqMax + subject.practicalMax;
  const effectiveCaMax = monthlyCaEnabled ? subject.caMax : 0;
  const subjectFullMarks = monthlyCaEnabled ? round2(baseMax * 0.8 + effectiveCaMax) : round2(baseMax);

  const missing = !mark || !hasAnyMarkEntered(mark);
  if (missing && !policy.treatMissingAsZero) {
    return {
      subject,
      mark: mark ?? null,
      missing: true,
      absent: false,
      written: null,
      mcq: null,
      practical: null,
      ca: null,
      baseMax,
      baseObtained: 0,
      convertedBase: 0,
      subjectFullMarks,
      subjectObtained: 0,
      percentage: 0,
      passed: false,
      letterGrade: 'INC',
      gradePoint: 0,
      failReasons: ['Marks not entered'],
    };
  }

  const absent = Boolean(mark?.absent);
  const written = subject.writtenMax > 0 ? (mark?.written ?? 0) : 0;
  const mcq = subject.mcqMax > 0 ? (mark?.mcq ?? 0) : 0;
  const practical = subject.practicalMax > 0 ? (mark?.practical ?? 0) : 0;
  const ca = monthlyCaEnabled && subject.caMax > 0 ? (mark?.ca ?? 0) : 0;

  const baseObtained = round2(written + mcq + practical);
  const convertedBase = monthlyCaEnabled ? round2(baseObtained * 0.8) : round2(baseObtained);
  const subjectObtained = monthlyCaEnabled ? round2(baseObtained * 0.8 + ca) : round2(baseObtained);
  const percentage = subjectFullMarks > 0 ? round2((subjectObtained / subjectFullMarks) * 100) : 0;

  const failReasons: string[] = [];
  let passed = true;

  if (absent) {
    passed = false;
    failReasons.push('Absent');
  } else if (isJuniorClass(className, policy)) {
    // Classes 6–8 (Combined Pass): Written + MCQ + Practical (if configured) >= 33% of combined full marks
    if (baseMax > 0 && !meetsPassPercent(baseObtained, baseMax)) {
      passed = false;
      failReasons.push(`Combined ${baseObtained} < 33% (${round2(baseMax * PASS_THRESHOLD_RATIO)})`);
    }
    if (policy.enforceCaPass && monthlyCaEnabled && subject.caMax > 0 && subject.caPass > 0 && ca < subject.caPass) {
      passed = false;
      failReasons.push(`CA ${ca} < ${subject.caPass}`);
    }
  } else {
    // Classes 9–10 (Strict Component-Wise Pass): every active component (max > 0) must independently achieve >= 33%
    if (subject.writtenMax > 0 && !meetsPassPercent(written, subject.writtenMax)) {
      passed = false;
      failReasons.push(`Written ${written} < 33% (${round2(subject.writtenMax * PASS_THRESHOLD_RATIO)})`);
    }
    if (subject.mcqMax > 0 && !meetsPassPercent(mcq, subject.mcqMax)) {
      passed = false;
      failReasons.push(`MCQ ${mcq} < 33% (${round2(subject.mcqMax * PASS_THRESHOLD_RATIO)})`);
    }
    if (subject.practicalMax > 0 && !meetsPassPercent(practical, subject.practicalMax)) {
      passed = false;
      failReasons.push(`Practical ${practical} < 33% (${round2(subject.practicalMax * PASS_THRESHOLD_RATIO)})`);
    }
    if (policy.enforceCaPass && monthlyCaEnabled && subject.caMax > 0 && subject.caPass > 0 && ca < subject.caPass) {
      passed = false;
      failReasons.push(`CA ${ca} < ${subject.caPass}`);
    }
  }

  let letterGrade = 'F';
  let gradePoint = 0;

  if (passed) {
    const computed = gradeFromPercentage(percentage, policy.bands);
    if (computed.point > 0) {
      letterGrade = computed.letter;
      gradePoint = computed.point;
    } else {
      // Never award a legacy Grade D pass when overall percentage is below passing band
      passed = false;
      letterGrade = 'F';
      gradePoint = 0;
      failReasons.push(`Total ${percentage}% < 33%`);
    }
  }

  return {
    subject,
    mark: mark ?? null,
    missing: false,
    absent,
    written: subject.writtenMax > 0 ? (mark?.written ?? 0) : null,
    mcq: subject.mcqMax > 0 ? (mark?.mcq ?? 0) : null,
    practical: subject.practicalMax > 0 ? (mark?.practical ?? 0) : null,
    ca: monthlyCaEnabled && subject.caMax > 0 ? (mark?.ca ?? 0) : null,
    baseMax,
    baseObtained,
    convertedBase,
    subjectFullMarks,
    subjectObtained,
    percentage,
    passed,
    letterGrade,
    gradePoint,
    failReasons,
  };
}

/**
 * C5: Combine paired two-paper subjects (e.g. Bangla 1st+2nd, English 1st+2nd).
 * Individual papers remain visible in subjectResults; the group counts as ONE compulsory GPA unit.
 */
function calculatePairedGroup(
  groupKey: string,
  papers: SubjectMarkResult[],
  className: string,
  monthlyCaEnabled: boolean,
  policy: GradingPolicy
): PairedGroupResult {
  const combinedBaseMax = round2(papers.reduce((s, p) => s + p.baseMax, 0));
  const combinedBaseObtained = round2(papers.reduce((s, p) => s + p.baseObtained, 0));
  const combinedCaMax = round2(papers.reduce((s, p) => s + (monthlyCaEnabled ? p.subject.caMax : 0), 0));
  const combinedCaObtained = round2(papers.reduce((s, p) => s + (monthlyCaEnabled ? (p.ca ?? 0) : 0), 0));
  const combinedConvertedBase = monthlyCaEnabled
    ? round2(combinedBaseObtained * 0.8)
    : combinedBaseObtained;
  const combinedFullMarks = round2(papers.reduce((s, p) => s + p.subjectFullMarks, 0));
  const combinedObtained = round2(papers.reduce((s, p) => s + p.subjectObtained, 0));
  const combinedPercentage =
    combinedFullMarks > 0 ? round2((combinedObtained / combinedFullMarks) * 100) : 0;

  const missing = papers.some((p) => p.missing);
  const absent = papers.some((p) => p.absent);

  let passed = !missing && !absent;
  if (passed) {
    if (isJuniorClass(className, policy)) {
      // Classes 6–8: combined base obtained >= 33% of combined base max
      passed = combinedBaseMax <= 0 || meetsPassPercent(combinedBaseObtained, combinedBaseMax);
      if (passed && policy.enforceCaPass && monthlyCaEnabled) {
        const combinedCaPass = papers.reduce((s, p) => s + p.subject.caPass, 0);
        if (combinedCaPass > 0 && combinedCaObtained < combinedCaPass) {
          passed = false;
        }
      }
    } else {
      // Classes 9–10: every active combined component (max > 0) must independently achieve >= 33%
      const totalWrittenMax = papers.reduce((s, p) => s + p.subject.writtenMax, 0);
      const totalWrittenObt = papers.reduce((s, p) => s + (p.written ?? 0), 0);

      const totalMcqMax = papers.reduce((s, p) => s + p.subject.mcqMax, 0);
      const totalMcqObt = papers.reduce((s, p) => s + (p.mcq ?? 0), 0);

      const totalPracMax = papers.reduce((s, p) => s + p.subject.practicalMax, 0);
      const totalPracObt = papers.reduce((s, p) => s + (p.practical ?? 0), 0);

      if (totalWrittenMax > 0 && !meetsPassPercent(totalWrittenObt, totalWrittenMax)) passed = false;
      if (totalMcqMax > 0 && !meetsPassPercent(totalMcqObt, totalMcqMax)) passed = false;
      if (totalPracMax > 0 && !meetsPassPercent(totalPracObt, totalPracMax)) passed = false;

      if (passed && policy.enforceCaPass && monthlyCaEnabled) {
        const totalCaPass = papers.reduce((s, p) => s + p.subject.caPass, 0);
        if (totalCaPass > 0 && combinedCaObtained < totalCaPass) passed = false;
      }
    }
  }

  let letterGrade = missing ? 'INC' : 'F';
  let gradePoint = 0;

  if (passed) {
    const g = gradeFromPercentage(combinedPercentage, policy.bands);
    if (g.point > 0) {
      letterGrade = g.letter;
      gradePoint = g.point;
    } else {
      passed = false;
      letterGrade = 'F';
      gradePoint = 0;
    }
  }

  const label =
    groupKey === 'BANGLA'
      ? 'Bangla (Combined)'
      : groupKey === 'ENGLISH'
        ? 'English (Combined)'
        : `${groupKey} (Combined)`;

  return {
    groupKey,
    label,
    papers,
    combinedBaseMax,
    combinedBaseObtained,
    combinedConvertedBase,
    combinedCaMax,
    combinedCaObtained,
    combinedFullMarks,
    combinedObtained,
    combinedPercentage,
    passed,
    absent,
    missing,
    letterGrade,
    gradePoint,
  };
}

/**
 * C6–C7: Complete student overall exam result calculation.
 */
export function calculateStudentResult(
  student: Student,
  examId: string,
  subjects: Subject[],
  marks: MarkRecord[],
  monthlyCaEnabled: boolean,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
): StudentExamResult {
  const applicableSubjects = getSubjectsForClassSection(subjects, student.className, student.section);

  if (applicableSubjects.length === 0) {
    return {
      student,
      academicYear: student.academicYear,
      examId,
      subjectResults: [],
      pairedGroups: [],
      compulsoryUnitsCount: 0,
      compulsoryTotalMarks: 0,
      compulsoryFullMarks: 0,
      compulsoryGpSum: 0,
      optionalSubjectResult: null,
      optionalSurplusMarks: 0,
      optionalBonusGp: 0,
      optionalPending: false,
      totalMarks: 0,
      fullMarks: 0,
      gpa: 0,
      letterGrade: '—',
      status: 'NoSubjects',
      failedSubjects: [],
      missingSubjects: [],
      position: null,
      comment: 'No subjects configured for this class/section',
    };
  }

  const markBySubjectId = new Map<string, MarkRecord>();
  for (const m of marks) {
    if (m.studentId === student.id && m.examId === examId && m.academicYear === student.academicYear) {
      markBySubjectId.set(m.subjectId, m);
    }
  }

  const subjectResults = applicableSubjects.map((sub) =>
    calculateSubjectResult(sub, markBySubjectId.get(sub.id) ?? null, student.className, monthlyCaEnabled, policy)
  );

  const optionalSubjectResult = subjectResults.find((r) => r.subject.isFourthSubject) ?? null;
  const compulsoryRows = subjectResults.filter((r) => !r.subject.isFourthSubject);

  // Group paired papers among compulsory subjects
  const groupBuckets = new Map<string, SubjectMarkResult[]>();
  const singleCompulsory: SubjectMarkResult[] = [];

  for (const row of compulsoryRows) {
    const groupKey = (row.subject.pairedSubjectGroup || '').trim().toUpperCase();
    if (groupKey) {
      const bucket = groupBuckets.get(groupKey) ?? [];
      bucket.push(row);
      groupBuckets.set(groupKey, bucket);
    } else {
      singleCompulsory.push(row);
    }
  }

  const pairedGroups: PairedGroupResult[] = [];
  for (const [groupKey, papers] of groupBuckets.entries()) {
    if (papers.length >= 2) {
      pairedGroups.push(calculatePairedGroup(groupKey, papers, student.className, monthlyCaEnabled, policy));
    } else {
      singleCompulsory.push(...papers);
    }
  }

  const failedSubjects: string[] = [];
  const missingSubjects: string[] = [];
  let compulsoryGpSum = 0;
  let compulsoryTotalMarks = 0;
  let compulsoryFullMarks = 0;
  let compulsoryUnitsCount = 0;

  for (const row of singleCompulsory) {
    compulsoryUnitsCount++;
    compulsoryTotalMarks += row.subjectObtained;
    compulsoryFullMarks += row.subjectFullMarks;
    if (row.missing) {
      missingSubjects.push(row.subject.name);
    } else if (!row.passed) {
      failedSubjects.push(row.subject.name);
    } else {
      compulsoryGpSum += row.gradePoint;
    }
  }

  for (const grp of pairedGroups) {
    compulsoryUnitsCount++;
    compulsoryTotalMarks += grp.combinedObtained;
    compulsoryFullMarks += grp.combinedFullMarks;
    if (grp.missing) {
      missingSubjects.push(grp.label);
    } else if (!grp.passed) {
      failedSubjects.push(grp.label);
    } else {
      compulsoryGpSum += grp.gradePoint;
    }
  }

  compulsoryTotalMarks = round2(compulsoryTotalMarks);
  compulsoryFullMarks = round2(compulsoryFullMarks);

  // Fourth / optional subject bonus rules (C6)
  let optionalSurplusMarks = 0;
  let optionalBonusGp = 0;
  let optionalPending = false;

  if (optionalSubjectResult) {
    if (optionalSubjectResult.missing) {
      optionalPending = true;
      if (policy.requireOptionalForComplete) {
        missingSubjects.push(`${optionalSubjectResult.subject.name} (Optional)`);
      }
    } else {
      optionalSurplusMarks = round2(
        Math.max(optionalSubjectResult.subjectObtained - policy.fourthSubjectMarksSurplusThreshold, 0)
      );
      if (optionalSubjectResult.passed) {
        optionalBonusGp = round2(
          Math.max(optionalSubjectResult.gradePoint - policy.fourthSubjectBonusThresholdGp, 0)
        );
      }
    }
  }

  const totalMarks = round2(compulsoryTotalMarks + optionalSurplusMarks);
  const fullMarks = compulsoryFullMarks;

  let status: StudentExamResult['status'] = 'Passed';
  let gpa = 0;
  let comment = '';

  if (missingSubjects.length > 0) {
    status = 'Incomplete';
    gpa = 0;
    comment = `Missing: ${missingSubjects.join(', ')}`;
  } else if (failedSubjects.length > 0) {
    status = 'Failed';
    gpa = 0;
    comment = `Failed in ${failedSubjects.length}: ${failedSubjects.join(', ')}`;
  } else {
    status = 'Passed';
    const rawGpa =
      compulsoryUnitsCount > 0 ? (compulsoryGpSum + optionalBonusGp) / compulsoryUnitsCount : 0;
    gpa = round2(Math.min(rawGpa, policy.maxGpa));
    comment = optionalPending
      ? `Optional pending (${optionalSubjectResult?.subject.name})`
      : optionalBonusGp > 0
        ? `Includes +${optionalBonusGp.toFixed(2)} optional GP bonus`
        : 'Passed all compulsory subjects';
  }

  const letterGrade = letterFromGpa(gpa, status);

  return {
    student,
    academicYear: student.academicYear,
    examId,
    subjectResults,
    pairedGroups,
    compulsoryUnitsCount,
    compulsoryTotalMarks,
    compulsoryFullMarks,
    compulsoryGpSum: round2(compulsoryGpSum),
    optionalSubjectResult,
    optionalSurplusMarks,
    optionalBonusGp,
    optionalPending,
    totalMarks,
    fullMarks,
    gpa,
    letterGrade,
    status,
    failedSubjects,
    missingSubjects,
    position: null,
    comment,
  };
}

/**
 * C8: Competition ranking for Results module default (total marks desc; ties share position: 1, 1, 3).
 * Passed students rank ahead of Failed/Incomplete? Spec says:
 * "Result list rank default: total marks descending; equal totals share the same position (competition ranking, e.g. 1, 1, 3)."
 */
export function rankResultsCompetition(results: StudentExamResult[]): StudentExamResult[] {
  const rankable = results.filter((r) => r.status === 'Passed');
  const sortedPassed = [...rankable].sort((a, b) => {
    if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
    if (b.gpa !== a.gpa) return b.gpa - a.gpa;
    return compareRoll(a.student.roll, b.student.roll);
  });

  const posMap = new Map<string, number>();
  let lastTotal: number | null = null;
  let currentRank = 0;

  sortedPassed.forEach((item, idx) => {
    if (lastTotal === null || Math.abs(item.totalMarks - lastTotal) > 1e-9) {
      currentRank = idx + 1;
      lastTotal = item.totalMarks;
    }
    posMap.set(item.student.id, currentRank);
  });

  return results
    .map((r) => ({
      ...r,
      position: posMap.get(r.student.id) ?? null,
    }))
    .sort((a, b) => {
      if (a.status === 'Passed' && b.status !== 'Passed') return -1;
      if (a.status !== 'Passed' && b.status === 'Passed') return 1;
      if (a.status === 'Passed' && b.status === 'Passed') {
        if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
        if (b.gpa !== a.gpa) return b.gpa - a.gpa;
      }
      return compareRoll(a.student.roll, b.student.roll);
    });
}

/**
 * C8: Promotion merit comparator (total marks desc, GPA desc, roll asc).
 */
export function sortForPromotionMerit(results: StudentExamResult[]): StudentExamResult[] {
  return [...results].sort((a, b) => {
    if (a.status === 'Passed' && b.status !== 'Passed') return -1;
    if (a.status !== 'Passed' && b.status === 'Passed') return 1;
    if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
    if (b.gpa !== a.gpa) return b.gpa - a.gpa;
    return compareRoll(a.student.roll, b.student.roll);
  });
}

/** Convenience wrapper calculating ranked results for a filtered cohort. */
export function calculateCohortResults(
  students: Student[],
  subjects: Subject[],
  marks: MarkRecord[],
  examId: string,
  settings: Pick<SchoolSettings, 'monthlyCaEnabled' | 'gradingPolicy'>
): StudentExamResult[] {
  const computed = students.map((student) =>
    calculateStudentResult(student, examId, subjects, marks, settings.monthlyCaEnabled, settings.gradingPolicy)
  );
  return rankResultsCompetition(computed);
}

/** Build public-safe projection strictly omitting guardian, DOB, mobile, address, and internal IDs. */
export function buildPublicResultProjection(
  result: StudentExamResult,
  examName: string,
  settings: SchoolSettings,
  publishedAt: string,
  releaseAt: string | null,
  enabled: boolean
) {
  const safeId = `${result.academicYear}_${result.examId}_${result.student.className}_${result.student.section}_${result.student.roll}`
    .replace(/[^a-zA-Z0-9_-]/g, '_');

  return {
    id: safeId,
    academicYear: result.academicYear,
    examId: result.examId,
    examName,
    className: result.student.className,
    section: result.student.section,
    roll: result.student.roll,
    studentName: result.student.name,
    schoolName: settings.schoolName || settings.schoolNameBn,
    eiin: settings.eiin,
    logoUrl: settings.logoDataUrl || '',
    subjects: result.subjectResults.map((sr) => ({
      name: sr.subject.name,
      written: sr.written,
      mcq: sr.mcq,
      practical: sr.practical,
      ca: sr.ca,
      baseTotal: sr.baseObtained,
      convertedBase: sr.convertedBase,
      finalTotal: sr.subjectObtained,
      fullMarks: sr.subjectFullMarks,
      letter: sr.letterGrade,
      gradePoint: sr.gradePoint,
      passed: sr.passed,
      absent: sr.absent,
      missing: sr.missing,
      isFourthSubject: sr.subject.isFourthSubject,
      pairedGroup: sr.subject.pairedSubjectGroup,
    })),
    totalMarks: result.totalMarks,
    fullMarks: result.fullMarks,
    gpa: result.gpa,
    letterGrade: result.letterGrade,
    status: result.status,
    position: settings.publicationSettingsByYearExam[`${result.academicYear}__${result.examId}`]?.showPosition
      ? result.position
      : null,
    failedSubjects: result.failedSubjects,
    missingSubjects: result.missingSubjects,
    optionalBonusGp: result.optionalBonusGp,
    optionalSurplusMarks: result.optionalSurplusMarks,
    publishedAt,
    releaseAt,
    enabled,
  };
}
