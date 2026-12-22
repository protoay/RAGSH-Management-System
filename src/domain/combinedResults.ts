import {
  DEFAULT_GRADING_POLICY,
  GradingPolicy,
  MarkRecord,
  PairedGroupResult,
  SchoolSettings,
  Student,
  StudentExamResult,
  Subject,
  SubjectMarkResult,
} from './types';
import {
  calculateCohortResults,
  gradeFromPercentage,
  isJuniorClass,
  letterFromGpa,
  meetsPassPercent,
} from './calculations';
import { round2 } from './utils';

export interface CombinedFinalWeights {
  halfYearly: number;
  annual: number;
}

/**
 * Normalize Half-Yearly + Annual weights so they are non-negative and sum to 100.
 * Strictly two terms only (no 3rd term, no monthly/tutorial CA).
 */
export function normalizeCombinedWeights(
  weights?: Partial<CombinedFinalWeights>
): CombinedFinalWeights {
  const hy = Math.max(0, Number(weights?.halfYearly ?? 50));
  const an = Math.max(0, Number(weights?.annual ?? 50));
  const total = hy + an;
  if (total <= 0) return { halfYearly: 50, annual: 50 };
  const normHy = round2((hy / total) * 100);
  const normAn = round2(100 - normHy);
  return { halfYearly: normHy, annual: normAn };
}

export interface CombinedSubjectRow {
  subject: Subject;
  halfYearly: SubjectMarkResult | null;
  annual: SubjectMarkResult | null;
  fullMarks: number;
  weightedMarks: number;
  weightedWritten: number;
  weightedMcq: number;
  weightedPractical: number;
  absent: boolean;
  percentage: number;
  passed: boolean;
  missing: boolean;
  letterGrade: string;
  gradePoint: number;
}

export interface CombinedStudentFinalResult {
  student: Student;
  academicYear: string;
  weights: CombinedFinalWeights;
  halfYearlyResult: StudentExamResult | null;
  annualResult: StudentExamResult | null;
  subjectRows: CombinedSubjectRow[];
  pairedGroups: Array<{
    groupKey: string;
    label: string;
    subjectIds: string[];
    combinedFull: number;
    combinedWeighted: number;
    combinedPercentage: number;
    passed: boolean;
    missing: boolean;
    letterGrade: string;
    gradePoint: number;
  }>;
  optionalRow: CombinedSubjectRow | null;
  optionalSurplusMarks: number;
  optionalBonusGp: number;
  totalMarks: number;
  fullMarks: number;
  gpa: number;
  letterGrade: string;
  status: 'Passed' | 'Failed' | 'Incomplete' | 'NoSubjects';
  failedSubjects: string[];
  missingSubjects: string[];
  position: number | null;
}

/**
 * Group adjacent subject rows so paired papers (e.g., Bangla 1st & 2nd, English 1st & 2nd)
 * render as separate mark rows sharing one merged Grade Point & Letter Grade cell.
 */
export interface DisplayRowGroup<T> {
  groupKey: string | null;
  rows: T[];
  pairedGradePoint?: number;
  pairedLetterGrade?: string;
  pairedPassed?: boolean;
}

export function groupRowsForPairedDisplay<T extends { subject: Subject; gradePoint: number; letterGrade: string; passed: boolean }>(
  rows: T[],
  pairedLookup: Map<string, { gradePoint: number; letterGrade: string; passed: boolean }>
): DisplayRowGroup<T>[] {
  const result: DisplayRowGroup<T>[] = [];
  const emittedGroups = new Set<string>();

  for (const row of rows) {
    const gk = (row.subject.pairedSubjectGroup || '').trim();
    if (!gk) {
      result.push({ groupKey: null, rows: [row] });
      continue;
    }
    if (emittedGroups.has(gk)) continue;
    emittedGroups.add(gk);

    const groupRows = rows.filter((r) => (r.subject.pairedSubjectGroup || '').trim() === gk);
    const meta = pairedLookup.get(gk);
    if (groupRows.length > 1 && meta) {
      result.push({
        groupKey: gk,
        rows: groupRows,
        pairedGradePoint: meta.gradePoint,
        pairedLetterGrade: meta.letterGrade,
        pairedPassed: meta.passed,
      });
    } else {
      for (const single of groupRows) {
        result.push({ groupKey: null, rows: [single] });
      }
    }
  }
  return result;
}

export function pairedLookupFromSingleResult(pairedGroups: PairedGroupResult[]) {
  const map = new Map<string, { gradePoint: number; letterGrade: string; passed: boolean }>();
  for (const g of pairedGroups) {
    map.set(g.groupKey, {
      gradePoint: g.gradePoint,
      letterGrade: g.letterGrade,
      passed: g.passed,
    });
  }
  return map;
}

/**
 * Pure Half-Yearly + Annual combined final result calculator.
 * Preserves locked 2-exam policy, paired-paper combined pass/GPA, and 4th-subject bonus max(GP - 2.00, 0).
 */
export function calculateCombinedFinalCohort(params: {
  students: Student[];
  subjects: Subject[];
  allMarks: MarkRecord[];
  academicYear: string;
  settings: Pick<SchoolSettings, 'gradingPolicy' | 'combinedFinalWeights' | 'exams'>;
}): {
  results: CombinedStudentFinalResult[];
  highestBySubject: Record<string, number>;
  weights: CombinedFinalWeights;
} {
  const { students, subjects, allMarks, academicYear, settings } = params;
  const policy: GradingPolicy = settings.gradingPolicy ?? DEFAULT_GRADING_POLICY;
  const weights = normalizeCombinedWeights(settings.combinedFinalWeights);
  const wHy = weights.halfYearly / 100;
  const wAn = weights.annual / 100;

  const halfExam =
    settings.exams.find((e) => /half/i.test(e.id) || /half/i.test(e.name)) ?? settings.exams[0];
  const annualExam =
    settings.exams.find((e) => e.isFinal || /annual/i.test(e.id) || /annual/i.test(e.name)) ??
    settings.exams[1] ??
    settings.exams[0];

  const halfMarks = halfExam
    ? allMarks.filter((m) => m.academicYear === academicYear && m.examId === halfExam.id)
    : [];
  const annualMarks = annualExam
    ? allMarks.filter((m) => m.academicYear === academicYear && m.examId === annualExam.id)
    : [];

  const halfCohort = halfExam
    ? calculateCohortResults(students, subjects, halfMarks, halfExam.id, {
        monthlyCaEnabled: false,
        gradingPolicy: policy,
      })
    : [];
  const annualCohort = annualExam
    ? calculateCohortResults(students, subjects, annualMarks, annualExam.id, {
        monthlyCaEnabled: false,
        gradingPolicy: policy,
      })
    : [];

  const halfByStu = new Map(halfCohort.map((r) => [r.student.id, r]));
  const annualByStu = new Map(annualCohort.map((r) => [r.student.id, r]));

  const highestBySubject: Record<string, number> = {};

  const combined: CombinedStudentFinalResult[] = students.map((student) => {
    const hyRes = halfByStu.get(student.id) ?? null;
    const anRes = annualByStu.get(student.id) ?? null;

    const refSubs = (anRes?.subjectResults ?? hyRes?.subjectResults ?? []).map((sr) => sr.subject);
    if (refSubs.length === 0) {
      return {
        student,
        academicYear,
        weights,
        halfYearlyResult: hyRes,
        annualResult: anRes,
        subjectRows: [],
        pairedGroups: [],
        optionalRow: null,
        optionalSurplusMarks: 0,
        optionalBonusGp: 0,
        totalMarks: 0,
        fullMarks: 0,
        gpa: 0,
        letterGrade: '—',
        status: 'NoSubjects',
        failedSubjects: [],
        missingSubjects: [],
        position: null,
      };
    }

    const hySubMap = new Map((hyRes?.subjectResults ?? []).map((sr) => [sr.subject.id, sr]));
    const anSubMap = new Map((anRes?.subjectResults ?? []).map((sr) => [sr.subject.id, sr]));

    const junior = isJuniorClass(student.className, policy);

    const subjectRows: CombinedSubjectRow[] = refSubs.map((sub) => {
      const hy = hySubMap.get(sub.id) ?? null;
      const an = anSubMap.get(sub.id) ?? null;
      const fullMarks = round2(an?.subjectFullMarks ?? hy?.subjectFullMarks ?? (sub.writtenMax + sub.mcqMax + sub.practicalMax));

      const hyMissing = !hy || hy.missing;
      const anMissing = !an || an.missing;
      const missing = hyMissing && anMissing;
      const absent =
        !missing &&
        ((hyMissing ? true : hy.absent) && (anMissing ? true : an.absent));

      const combineComp = (hyVal: number | null | undefined, anVal: number | null | undefined) => {
        if (!hyMissing && !anMissing) return round2((hyVal ?? 0) * wHy + (anVal ?? 0) * wAn);
        if (!anMissing) return round2(anVal ?? 0);
        if (!hyMissing) return round2(hyVal ?? 0);
        return 0;
      };

      const weightedWritten = sub.writtenMax > 0 ? combineComp(hy?.written, an?.written) : 0;
      const weightedMcq = sub.mcqMax > 0 ? combineComp(hy?.mcq, an?.mcq) : 0;
      const weightedPractical = sub.practicalMax > 0 ? combineComp(hy?.practical, an?.practical) : 0;

      let weightedMarks = 0;
      if (!hyMissing && !anMissing) {
        weightedMarks = round2(hy.subjectObtained * wHy + an.subjectObtained * wAn);
      } else if (!anMissing) {
        weightedMarks = round2(an.subjectObtained);
      } else if (!hyMissing) {
        weightedMarks = round2(hy.subjectObtained);
      }

      const percentage = fullMarks > 0 ? round2((weightedMarks / fullMarks) * 100) : 0;
      let passed = !missing && !absent;
      if (passed) {
        if (junior) {
          passed = fullMarks <= 0 || meetsPassPercent(weightedMarks, fullMarks);
        } else {
          if (sub.writtenMax > 0 && !meetsPassPercent(weightedWritten, sub.writtenMax)) passed = false;
          if (sub.mcqMax > 0 && !meetsPassPercent(weightedMcq, sub.mcqMax)) passed = false;
          if (sub.practicalMax > 0 && !meetsPassPercent(weightedPractical, sub.practicalMax)) passed = false;
        }
      }

      const rawGrade = missing
        ? { letter: 'INC', point: 0 }
        : passed
          ? gradeFromPercentage(percentage, policy.bands)
          : { letter: 'F', point: 0 };
      if (!missing && passed && rawGrade.point === 0) {
        passed = false;
      }

      if (!missing) {
        const prevHigh = highestBySubject[sub.id];
        if (prevHigh === undefined || weightedMarks > prevHigh) {
          highestBySubject[sub.id] = weightedMarks;
        }
      }

      return {
        subject: sub,
        halfYearly: hy,
        annual: an,
        fullMarks,
        weightedMarks,
        weightedWritten,
        weightedMcq,
        weightedPractical,
        absent,
        percentage,
        passed,
        missing,
        letterGrade: rawGrade.letter,
        gradePoint: rawGrade.point,
      };
    });

    const compulsoryRows = subjectRows.filter((r) => !r.subject.isFourthSubject);
    const optionalRow = subjectRows.find((r) => r.subject.isFourthSubject) ?? null;

    const pairedGroups: CombinedStudentFinalResult['pairedGroups'] = [];
    const seenGroups = new Set<string>();
    const standaloneCompulsory: CombinedSubjectRow[] = [];

    for (const row of compulsoryRows) {
      const gk = (row.subject.pairedSubjectGroup || '').trim();
      if (!gk) {
        standaloneCompulsory.push(row);
        continue;
      }
      if (seenGroups.has(gk)) continue;
      seenGroups.add(gk);
      const members = compulsoryRows.filter((r) => (r.subject.pairedSubjectGroup || '').trim() === gk);
      if (members.length < 2) {
        standaloneCompulsory.push(...members);
        continue;
      }
      const combinedFull = round2(members.reduce((s, m) => s + m.fullMarks, 0));
      const combinedWeighted = round2(members.reduce((s, m) => s + m.weightedMarks, 0));
      const missing = members.some((m) => m.missing);
      const absent = members.some((m) => m.absent);
      const combinedPercentage = combinedFull > 0 ? round2((combinedWeighted / combinedFull) * 100) : 0;

      let passed = !missing && !absent;
      if (passed) {
        if (junior) {
          passed = combinedFull <= 0 || meetsPassPercent(combinedWeighted, combinedFull);
        } else {
          const totalWrittenMax = members.reduce((s, m) => s + m.subject.writtenMax, 0);
          const totalWrittenObt = members.reduce((s, m) => s + m.weightedWritten, 0);
          const totalMcqMax = members.reduce((s, m) => s + m.subject.mcqMax, 0);
          const totalMcqObt = members.reduce((s, m) => s + m.weightedMcq, 0);
          const totalPracMax = members.reduce((s, m) => s + m.subject.practicalMax, 0);
          const totalPracObt = members.reduce((s, m) => s + m.weightedPractical, 0);

          if (totalWrittenMax > 0 && !meetsPassPercent(totalWrittenObt, totalWrittenMax)) passed = false;
          if (totalMcqMax > 0 && !meetsPassPercent(totalMcqObt, totalMcqMax)) passed = false;
          if (totalPracMax > 0 && !meetsPassPercent(totalPracObt, totalPracMax)) passed = false;
        }
      }

      const g = missing
        ? { letter: 'INC', point: 0 }
        : passed
          ? gradeFromPercentage(combinedPercentage, policy.bands)
          : { letter: 'F', point: 0 };
      if (!missing && passed && g.point === 0) {
        passed = false;
      }

      pairedGroups.push({
        groupKey: gk,
        label: gk === 'BANGLA' ? 'Bangla (1st + 2nd)' : gk === 'ENGLISH' ? 'English (1st + 2nd)' : gk,
        subjectIds: members.map((m) => m.subject.id),
        combinedFull,
        combinedWeighted,
        combinedPercentage,
        passed,
        missing,
        letterGrade: g.letter,
        gradePoint: g.point,
      });
    }

    const failedSubjects: string[] = [];
    const missingSubjects: string[] = [];
    let compulsoryGpSum = 0;
    let compulsoryUnitsCount = 0;

    for (const pg of pairedGroups) {
      compulsoryUnitsCount++;
      compulsoryGpSum += pg.gradePoint;
      if (pg.missing) missingSubjects.push(pg.label);
      else if (!pg.passed) failedSubjects.push(pg.label);
    }
    for (const row of standaloneCompulsory) {
      compulsoryUnitsCount++;
      compulsoryGpSum += row.gradePoint;
      if (row.missing) missingSubjects.push(row.subject.name);
      else if (!row.passed) failedSubjects.push(row.subject.name);
    }

    const compulsoryTotal = round2(compulsoryRows.reduce((s, r) => s + r.weightedMarks, 0));
    const compulsoryFull = round2(compulsoryRows.reduce((s, r) => s + r.fullMarks, 0));

    let optionalSurplusMarks = 0;
    let optionalBonusGp = 0;
    if (optionalRow && !optionalRow.missing) {
      const thresh = policy.fourthSubjectMarksSurplusThreshold ?? 40;
      const gpThresh = policy.fourthSubjectBonusThresholdGp ?? 2.0;
      optionalSurplusMarks = round2(Math.max(0, optionalRow.weightedMarks - thresh));
      optionalBonusGp = round2(Math.max(0, optionalRow.gradePoint - gpThresh));
    }

    const totalMarks = round2(compulsoryTotal + optionalSurplusMarks);
    const fullMarks = compulsoryFull;

    let status: CombinedStudentFinalResult['status'];
    let gpa = 0;
    if (missingSubjects.length > 0) {
      status = 'Incomplete';
      gpa = 0;
    } else if (failedSubjects.length > 0) {
      status = 'Failed';
      gpa = 0;
    } else if (compulsoryUnitsCount > 0) {
      status = 'Passed';
      gpa = round2(Math.min(policy.maxGpa ?? 5.0, (compulsoryGpSum + optionalBonusGp) / compulsoryUnitsCount));
    } else {
      status = 'NoSubjects';
      gpa = 0;
    }

    return {
      student,
      academicYear,
      weights,
      halfYearlyResult: hyRes,
      annualResult: anRes,
      subjectRows,
      pairedGroups,
      optionalRow,
      optionalSurplusMarks,
      optionalBonusGp,
      totalMarks,
      fullMarks,
      gpa,
      letterGrade: letterFromGpa(gpa, status),
      status,
      failedSubjects,
      missingSubjects,
      position: null,
    };
  });

  // Competition ranking among Passed students
  const passedSorted = combined
    .filter((r) => r.status === 'Passed')
    .sort((a, b) => b.totalMarks - a.totalMarks || b.gpa - a.gpa);

  let prevScore = '';
  let prevRank = 0;
  passedSorted.forEach((r, idx) => {
    const key = `${r.totalMarks.toFixed(2)}_${r.gpa.toFixed(2)}`;
    if (key === prevScore) {
      r.position = prevRank;
    } else {
      r.position = idx + 1;
      prevRank = idx + 1;
      prevScore = key;
    }
  });

  return { results: combined, highestBySubject, weights };
}
