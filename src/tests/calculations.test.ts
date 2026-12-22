import assert from 'node:assert/strict';
import {
  calculateStudentResult,
  calculateSubjectResult,
  gradeFromPercentage,
  rankResultsCompetition,
  sortForPromotionMerit,
  validateMarkAgainstSubject,
} from '../domain/calculations';
import { assignPromotionRolls, buildPromotionProposals } from '../domain/promotion';
import {
  applyPresetToSubjectFields,
  detectSubjectPreset,
  enforceMandatoryExams,
  MANDATORY_EXAMS,
  SUBJECT_PRESETS,
} from '../domain/subjectPresets';
import { allocateSeatPlan } from '../domain/seating';
import {
  buildBulkFeeAssignments,
  calculateFinanceSummary,
  calculateRoomOccupancyStatus,
  formatCurrency,
  planCopyFeeStructuresToYear,
  summarizeRoomOccupancy,
} from '../domain/finance';
import {
  buildStudentFromEnquiry,
  computeEnquiryFormNetFee,
  summarizeStudentAttendance,
} from '../domain/enquiries';
import {
  calculateCombinedFinalCohort,
  groupRowsForPairedDisplay,
  normalizeCombinedWeights,
} from '../domain/combinedResults';
import { DEFAULT_GRADING_POLICY, MarkRecord, Student, Subject } from '../domain/types';
import { isValidBdMobile, normalizeDigits } from '../domain/utils';

const ts = '2026-12-22T00:00:00.000Z';

function makeSubject(overrides: Partial<Subject>): Subject {
  return {
    id: overrides.id ?? 'sub-1',
    className: overrides.className ?? '6',
    sectionScope: 'ALL',
    name: overrides.name ?? 'Test Subject',
    isFourthSubject: false,
    isCompulsory: true,
    pairedSubjectGroup: '',
    writtenMax: 100,
    mcqMax: 30,
    practicalMax: 20,
    caMax: 20,
    writtenPass: 33,
    mcqPass: 10,
    practicalPass: 7,
    caPass: 0,
    sortOrder: 1,
    createdAt: ts,
    updatedAt: ts,
    updatedBy: 'test',
    revision: 1,
    ...overrides,
  };
}

function makeStudent(overrides: Partial<Student>): Student {
  return {
    id: overrides.id ?? 'stu-1',
    academicYear: '2026',
    className: '6',
    section: 'A',
    roll: '1',
    name: 'Test Student',
    fatherName: '',
    motherName: '',
    dateOfBirth: '',
    village: '',
    postOffice: '',
    upazila: '',
    district: '',
    mobile: '',
    status: 'active',
    history: [],
    createdAt: ts,
    updatedAt: ts,
    updatedBy: 'test',
    revision: 1,
    ...overrides,
  };
}

function makeMark(overrides: Partial<MarkRecord>): MarkRecord {
  return {
    id: overrides.id ?? 'mark-1',
    academicYear: '2026',
    examId: 'annual',
    studentId: overrides.studentId ?? 'stu-1',
    subjectId: overrides.subjectId ?? 'sub-1',
    written: null,
    mcq: null,
    practical: null,
    ca: null,
    absent: false,
    enteredBy: 'test',
    enteredAt: ts,
    updatedAt: ts,
    revision: 1,
    ...overrides,
  };
}

let passed = 0;
function test(id: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS ${id}`);
}

// Digit & Mobile validation
test('STU-03: Bangla digits normalize to Latin digits', () => {
  assert.equal(normalizeDigits('০১৭১২-৩৪৫৬৭৮'), '01712-345678');
  assert.equal(normalizeDigits('১২৩'), '123');
});

test('STU-04: Bangladesh mobile validation', () => {
  assert.equal(isValidBdMobile('01711223344'), true);
  assert.equal(isValidBdMobile('০১৭১১২২৩৩৪৪'), true);
  assert.equal(isValidBdMobile(''), true);
  assert.equal(isValidBdMobile('02711223344'), false);
  assert.equal(isValidBdMobile('01711223'), false);
});

// MARK-01: Negative & over-max blocked
test('MARK-01: Negative or over-maximum marks return validation errors', () => {
  const sub = makeSubject({ writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 20 });
  assert.ok(validateMarkAgainstSubject({ written: -1, mcq: 10 }, sub, true).length > 0);
  assert.ok(validateMarkAgainstSubject({ written: 71, mcq: 10 }, sub, true).length > 0);
  assert.equal(validateMarkAgainstSubject({ written: 70, mcq: 30, ca: 20 }, sub, true).length, 0);
});

// MARK-02: Monthly/CA ON formula (exact example from spec C1)
test('MARK-02: Monthly/CA ON exact formula (150 * 0.8 + 20 = 140; 120 * 0.8 + 16 = 112)', () => {
  const sub = makeSubject({ writtenMax: 100, mcqMax: 30, practicalMax: 20, caMax: 20 });
  const mark = makeMark({ written: 80, mcq: 24, practical: 16, ca: 16 });
  const res = calculateSubjectResult(sub, mark, '6', true, DEFAULT_GRADING_POLICY);
  assert.equal(res.baseMax, 150);
  assert.equal(res.subjectFullMarks, 140);
  assert.equal(res.baseObtained, 120);
  assert.equal(res.convertedBase, 96);
  assert.equal(res.subjectObtained, 112);
  assert.equal(res.percentage, 80);
  assert.equal(res.letterGrade, 'A+');
  assert.equal(res.gradePoint, 5.0);
});

// MARK-03: Monthly/CA OFF excludes CA
test('MARK-03: Monthly/CA OFF excludes CA completely', () => {
  const sub = makeSubject({ writtenMax: 100, mcqMax: 30, practicalMax: 20, caMax: 20 });
  const mark = makeMark({ written: 80, mcq: 24, practical: 16, ca: 16 });
  const res = calculateSubjectResult(sub, mark, '6', false, DEFAULT_GRADING_POLICY);
  assert.equal(res.subjectFullMarks, 150);
  assert.equal(res.subjectObtained, 120);
  assert.equal(res.ca, null);
  assert.equal(res.percentage, 80);
});

// MARK-04: Absent fails even with positive numbers
test('MARK-04: Absent subject always fails regardless of marks', () => {
  const sub = makeSubject({ writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 20 });
  const mark = makeMark({ written: 65, mcq: 28, ca: 20, absent: true });
  const res = calculateSubjectResult(sub, mark, '6', true, DEFAULT_GRADING_POLICY);
  assert.equal(res.absent, true);
  assert.equal(res.passed, false);
  assert.equal(res.letterGrade, 'F');
  assert.equal(res.gradePoint, 0);
});

// GRADE-01: Grade boundaries
test('GRADE-01: 80, 70, 60, 50, 40, 33 boundaries produce A+, A, A-, B, C, D, F', () => {
  assert.deepEqual(gradeFromPercentage(80), { letter: 'A+', point: 5.0 });
  assert.deepEqual(gradeFromPercentage(70), { letter: 'A', point: 4.0 });
  assert.deepEqual(gradeFromPercentage(60), { letter: 'A-', point: 3.5 });
  assert.deepEqual(gradeFromPercentage(50), { letter: 'B', point: 3.0 });
  assert.deepEqual(gradeFromPercentage(40), { letter: 'C', point: 2.0 });
  assert.deepEqual(gradeFromPercentage(33), { letter: 'D', point: 1.0 });
  assert.deepEqual(gradeFromPercentage(32.99), { letter: 'F', point: 0.0 });
});

// GRADE-02: Class 6-8 raw base 33% rule ignores CA for threshold
test('GRADE-02: Classes 6-8 pass threshold checks raw base >= 33% ignoring CA', () => {
  const sub = makeSubject({ writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 20 });
  // raw base = 32 (< 33), even with CA=20 pushing final to 45.6/100 (45.6%)
  const mark = makeMark({ written: 22, mcq: 10, ca: 20 });
  const res = calculateSubjectResult(sub, mark, '6', true, DEFAULT_GRADING_POLICY);
  assert.equal(res.baseObtained, 32);
  assert.equal(res.passed, false);
  assert.equal(res.letterGrade, 'F');

  // raw base = 33 with CA=0 gives 26.4% (< 33%) => must fail (no contradictory passed:true with grade F)
  const lowFinalRes = calculateSubjectResult(sub, makeMark({ written: 23, mcq: 10, ca: 0 }), '6', true, DEFAULT_GRADING_POLICY);
  assert.equal(lowFinalRes.passed, false);
  assert.equal(lowFinalRes.letterGrade, 'F');

  // raw base = 33 (>= 33) with CA=7 gives 33.4% (>= 33%) => passes
  const passRes = calculateSubjectResult(sub, makeMark({ written: 23, mcq: 10, ca: 7 }), '6', true, DEFAULT_GRADING_POLICY);
  assert.equal(passRes.passed, true);
  assert.equal(passRes.letterGrade, 'D');

  // CA OFF: raw base = 33 (33%) => passes as D
  const passNoCa = calculateSubjectResult(sub, makeMark({ written: 23, mcq: 10 }), '6', false, DEFAULT_GRADING_POLICY);
  assert.equal(passNoCa.passed, true);
  assert.equal(passNoCa.letterGrade, 'D');
});

// GRADE-03: Class 9-10 strict component-wise 33% pass rule (no legacy Grade D fallback)
test('GRADE-03: Classes 9-10 require >= 33% in every active component; no legacy min D override', () => {
  const sub = makeSubject({
    className: '9',
    writtenMax: 50, mcqMax: 25, practicalMax: 25, caMax: 20,
    writtenPass: 16.5, mcqPass: 8.25, practicalPass: 8.25, caPass: 10,
  });
  // Fail MCQ component (8/25 = 32% < 33%) even with high written + practical
  const failMcq = calculateSubjectResult(
    sub,
    makeMark({ written: 45, mcq: 8, practical: 25, ca: 20 }),
    '9',
    true,
    DEFAULT_GRADING_POLICY
  );
  assert.equal(failMcq.passed, false);
  assert.equal(failMcq.letterGrade, 'F');
  assert.equal(failMcq.gradePoint, 0);

  // Even with a stale policy setting seniorMinPassGradeD: true, low total % (<33%) with CA ON must NOT award D
  const stalePolicy = { ...DEFAULT_GRADING_POLICY, seniorMinPassGradeD: true };
  const noLegacyD = calculateSubjectResult(
    sub,
    makeMark({ written: 17, mcq: 9, practical: 9, ca: 0 }), // raw 35 -> 35*0.8 = 28/100 (28% < 33%)
    '9',
    true,
    stalePolicy
  );
  assert.equal(noLegacyD.passed, false);
  assert.equal(noLegacyD.letterGrade, 'F');
  assert.equal(noLegacyD.gradePoint, 0);

  // With CA OFF, meeting >= 33% on every active component passes (16.5 + 8.25 + 8.25 = 33/100 -> D)
  const exactPass = calculateSubjectResult(
    sub,
    makeMark({ written: 16.5, mcq: 8.25, practical: 8.25 }),
    '9',
    false,
    stalePolicy
  );
  assert.equal(exactPass.passed, true);
  assert.equal(exactPass.letterGrade, 'D');
  assert.equal(exactPass.gradePoint, 1.0);
});

// GRADE-04 & GRADE-05: Paired Bangla & English papers
test('GRADE-04/05: Paired Bangla/English papers combine for pass/grade as one compulsory unit', () => {
  const stu = makeStudent({ className: '6' });
  const b1 = makeSubject({ id: 'b1', name: 'Bangla 1st', pairedSubjectGroup: 'BANGLA', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });
  const b2 = makeSubject({ id: 'b2', name: 'Bangla 2nd', pairedSubjectGroup: 'BANGLA', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });
  const e1 = makeSubject({ id: 'e1', name: 'English 1st', pairedSubjectGroup: 'ENGLISH', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });
  const e2 = makeSubject({ id: 'e2', name: 'English 2nd', pairedSubjectGroup: 'ENGLISH', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });
  const marks = [
    makeMark({ subjectId: 'b1', written: 80 }),
    makeMark({ subjectId: 'b2', written: 80 }),
    makeMark({ subjectId: 'e1', written: 20 }), // low individually, compensated by e2
    makeMark({ subjectId: 'e2', written: 60 }), // combined 80/200 = 40% (C, 2.00)
  ];
  const res = calculateStudentResult(stu, 'annual', [b1, b2, e1, e2], marks, false, DEFAULT_GRADING_POLICY);
  assert.equal(res.compulsoryUnitsCount, 2);
  assert.equal(res.pairedGroups.length, 2);
  assert.equal(res.status, 'Passed');
  // Bangla combined = A+ (5.0), English combined = C (2.0) => avg GPA = 3.50
  assert.equal(res.gpa, 3.5);
  assert.equal(res.totalMarks, 240);
});

// GRADE-06 & GRADE-07: Fourth/optional subject surplus & GPA bonus cap
test('GRADE-06/07: Fourth subject adds surplus above 40 and GP bonus max(GP-2,0), capped at 5.00', () => {
  const stu = makeStudent({ className: '9' });
  const math = makeSubject({ id: 'm', className: '9', name: 'Math', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0, writtenPass: 33 });
  const sci = makeSubject({ id: 's', className: '9', name: 'Science', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0, writtenPass: 33 });
  const opt = makeSubject({ id: 'o', className: '9', name: 'Higher Math', isFourthSubject: true, isCompulsory: false, writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0, writtenPass: 33 });

  const res = calculateStudentResult(
    stu,
    'annual',
    [math, sci, opt],
    [
      makeMark({ subjectId: 'm', written: 70 }), // A = 4.0
      makeMark({ subjectId: 's', written: 70 }), // A = 4.0
      makeMark({ subjectId: 'o', written: 85 }), // A+ = 5.0 -> bonus 3.0, surplus 45
    ],
    false,
    DEFAULT_GRADING_POLICY
  );
  assert.equal(res.compulsoryUnitsCount, 2);
  assert.equal(res.optionalSurplusMarks, 45);
  assert.equal(res.optionalBonusGp, 3.0);
  assert.equal(res.totalMarks, 185);
  // (4 + 4 + 3) / 2 = 5.5 -> capped at 5.0
  assert.equal(res.gpa, 5.0);

  // Failed optional does NOT fail student overall
  const resOptFail = calculateStudentResult(
    stu,
    'annual',
    [math, sci, opt],
    [
      makeMark({ subjectId: 'm', written: 70 }),
      makeMark({ subjectId: 's', written: 70 }),
      makeMark({ subjectId: 'o', written: 20 }), // F, surplus 0, bonus 0
    ],
    false,
    DEFAULT_GRADING_POLICY
  );
  assert.equal(resOptFail.status, 'Passed');
  assert.equal(resOptFail.gpa, 4.0);
  assert.equal(resOptFail.optionalBonusGp, 0);
  assert.equal(resOptFail.optionalSurplusMarks, 0);
});

// GRADE-08 & GRADE-09: Compulsory fail & Missing -> Incomplete
test('GRADE-08/09: Compulsory fail => Failed GPA 0; missing required => Incomplete GPA 0', () => {
  const stu = makeStudent({ className: '6' });
  const m = makeSubject({ id: 'm', name: 'Math', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });
  const s = makeSubject({ id: 's', name: 'Science', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });

  const inc = calculateStudentResult(stu, 'annual', [m, s], [makeMark({ subjectId: 'm', written: 80 })], false);
  assert.equal(inc.status, 'Incomplete');
  assert.equal(inc.gpa, 0);
  assert.deepEqual(inc.missingSubjects, ['Science']);

  const fail = calculateStudentResult(
    stu,
    'annual',
    [m, s],
    [makeMark({ subjectId: 'm', written: 80 }), makeMark({ subjectId: 's', written: 20 })],
    false
  );
  assert.equal(fail.status, 'Failed');
  assert.equal(fail.gpa, 0);
  assert.deepEqual(fail.failedSubjects, ['Science']);
});

// RESULT-02 & RESULT-03: Ranking tie rules
test('RESULT-02: Competition ranking shares position (1, 1, 3)', () => {
  const s1 = makeStudent({ id: '1', roll: '1', name: 'A' });
  const s2 = makeStudent({ id: '2', roll: '2', name: 'B' });
  const s3 = makeStudent({ id: '3', roll: '3', name: 'C' });
  const sub = makeSubject({ id: 'm', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });
  const r = rankResultsCompetition([
    calculateStudentResult(s1, 'annual', [sub], [makeMark({ studentId: '1', subjectId: 'm', written: 80 })], false),
    calculateStudentResult(s2, 'annual', [sub], [makeMark({ studentId: '2', subjectId: 'm', written: 80 })], false),
    calculateStudentResult(s3, 'annual', [sub], [makeMark({ studentId: '3', subjectId: 'm', written: 70 })], false),
  ]);
  assert.deepEqual(r.map((x) => x.position), [1, 1, 3]);
});

test('RESULT-03: Promotion merit tie-break is total desc, GPA desc, roll asc', () => {
  const base = calculateStudentResult(makeStudent({ id: 'a', roll: '5' }), 'annual', [makeSubject({ id: 'm', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 })], [makeMark({ studentId: 'a', subjectId: 'm', written: 80 })], false);
  const r1 = { ...base, student: makeStudent({ id: '1', roll: '5' }), totalMarks: 300, gpa: 4.0, status: 'Passed' as const };
  const r2 = { ...base, student: makeStudent({ id: '2', roll: '9' }), totalMarks: 300, gpa: 4.5, status: 'Passed' as const };
  const r3 = { ...base, student: makeStudent({ id: '3', roll: '2' }), totalMarks: 300, gpa: 4.0, status: 'Passed' as const };
  const sorted = sortForPromotionMerit([r1, r2, r3]);
  assert.deepEqual(sorted.map((x) => x.student.id), ['2', '3', '1']);
});

// PROMO-01..06
test('PROMO-01..06: Promotion defaults, merit roll ordering, and keep roll conflict resolution', () => {
  const sub6 = makeSubject({ id: 'm6', className: '6', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });
  const sub7 = makeSubject({ id: 'm7', className: '7', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });
  const sub10 = makeSubject({ id: 'm10', className: '10', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0 });
  const rPass6 = calculateStudentResult(makeStudent({ id: 'p6', className: '6', roll: '2' }), 'annual', [sub6], [makeMark({ studentId: 'p6', subjectId: 'm6', written: 85 })], false);
  const rFail7 = calculateStudentResult(makeStudent({ id: 'f7', className: '7', roll: '1' }), 'annual', [sub7], [makeMark({ studentId: 'f7', subjectId: 'm7', written: 20 })], false);
  const rPass10 = calculateStudentResult(makeStudent({ id: 'p10', className: '10', roll: '1' }), 'annual', [sub10], [makeMark({ studentId: 'p10', subjectId: 'm10', written: 80 })], false);

  const proposals = buildPromotionProposals([rPass6, rFail7, rPass10], ['6', '7', '8', '9', '10'], DEFAULT_GRADING_POLICY);
  const p6 = proposals.find((p) => p.studentId === 'p6')!;
  const f7 = proposals.find((p) => p.studentId === 'f7')!;
  const p10 = proposals.find((p) => p.studentId === 'p10')!;

  assert.equal(p6.defaultAction, 'promote');
  assert.equal(p6.toClass, '7');
  assert.equal(f7.defaultAction, 'retain');
  assert.equal(f7.toClass, '7');
  assert.equal(p10.defaultAction, 'pass_out');

  // Merit mode places promoted p6 before retained f7 in Class 7
  const meritRolls = assignPromotionRolls(proposals, 'merit');
  assert.equal(meritRolls.find((p) => p.studentId === 'p6')!.toRoll, '1');
  assert.equal(meritRolls.find((p) => p.studentId === 'f7')!.toRoll, '2');

  // Keep mode preserves f7=1 and p6=2 (no conflict)
  const keepRolls = assignPromotionRolls(proposals, 'keep');
  assert.equal(keepRolls.find((p) => p.studentId === 'f7')!.toRoll, '1');
  assert.equal(keepRolls.find((p) => p.studentId === 'p6')!.toRoll, '2');
});

test('OVR-01: Mandatory exams restricted to Half-Yearly and Annual only', () => {
  const cleaned = enforceMandatoryExams([
    { id: 'monthly-1', name: 'Monthly Test', order: 1 },
    { id: 'weekly-1', name: 'Weekly Test', order: 2 },
  ]);
  assert.equal(cleaned.length, 2);
  assert.deepEqual(cleaned.map((e) => e.id), MANDATORY_EXAMS.map((e) => e.id));
});

test('OVR-02: ICT Classes 6-8 = 50 total (Written/CQ 10 + MCQ 15 + Practical 25)', () => {
  assert.equal(detectSubjectPreset('6', 'ICT'), 'ict-junior-50');
  assert.equal(detectSubjectPreset('8', 'তথ্য ও যোগাযোগ প্রযুক্তি'), 'ict-junior-50');
  const fields = applyPresetToSubjectFields('ict-junior-50');
  assert.equal(fields.writtenMax, 10);
  assert.equal(fields.mcqMax, 15);
  assert.equal(fields.practicalMax, 25);
  assert.equal(fields.caMax, 0);
  const ictSub = makeSubject({ id: 'ict6', className: '6', name: 'ICT', ...fields });
  const res = calculateSubjectResult(ictSub, makeMark({ subjectId: 'ict6', written: 8, mcq: 12, practical: 20 }), '6', false);
  assert.equal(res.subjectFullMarks, 50);
  assert.equal(res.subjectObtained, 40);
  assert.equal(res.percentage, 80);
  assert.equal(res.letterGrade, 'A+');
  assert.equal(res.passed, true);
});

test('OVR-03: ICT & Science Classes 9-10 = 50 total (NO Written/CQ; MCQ 25 + Practical 25)', () => {
  assert.equal(detectSubjectPreset('9', 'ICT'), 'ict-senior-50');
  assert.equal(detectSubjectPreset('10', 'Physics'), 'science-senior-50');
  assert.equal(detectSubjectPreset('9', 'রসায়ন'), 'science-senior-50');
  const sciPreset = SUBJECT_PRESETS['science-senior-50'];
  assert.equal(sciPreset.writtenMax, 0);
  assert.equal(sciPreset.mcqMax, 25);
  assert.equal(sciPreset.practicalMax, 25);
  const phys = makeSubject({ id: 'phy9', className: '9', name: 'Physics', ...applyPresetToSubjectFields('science-senior-50') });
  const passRes = calculateSubjectResult(phys, makeMark({ subjectId: 'phy9', mcq: 20, practical: 22 }), '9', false);
  assert.equal(passRes.subjectFullMarks, 50);
  assert.equal(passRes.subjectObtained, 42);
  assert.equal(passRes.passed, true);
  assert.equal(passRes.letterGrade, 'A+');
  // Fail practical component (8/25 = 32% < 33%) even with full MCQ
  const failPrac = calculateSubjectResult(phys, makeMark({ subjectId: 'phy9', mcq: 25, practical: 8 }), '9', false);
  assert.equal(failPrac.passed, false);
  assert.equal(failPrac.letterGrade, 'F');
  // Pass at exact 33% per component (8.25/25 each = 16.5/50 = 33%)
  const exactPass = calculateSubjectResult(phys, makeMark({ subjectId: 'phy9', mcq: 8.25, practical: 8.25 }), '9', false);
  assert.equal(exactPass.passed, true);
  assert.equal(exactPass.letterGrade, 'D');
});

test('OVR-04: Seat plan allocates students across rooms and builds notice summary', () => {
  const students = [
    makeStudent({ id: 's1', className: '6', section: 'A', roll: '1', name: 'A1' }),
    makeStudent({ id: 's2', className: '6', section: 'A', roll: '2', name: 'A2' }),
    makeStudent({ id: 's3', className: '7', section: 'A', roll: '1', name: 'B1' }),
    makeStudent({ id: 's4', className: '7', section: 'A', roll: '2', name: 'B2' }),
  ];
  const alloc = allocateSeatPlan(
    students,
    [{ id: 'r1', roomName: 'কক্ষ-১০১', rows: 2, cols: 1, seatsPerBench: 2 }],
    'interleaved'
  );
  assert.equal(alloc.rooms[0].assignedCount, 4);
  assert.equal(alloc.unassigned.length, 0);
  assert.equal(alloc.noticeRows.length, 2);
});

test('SEAT-TRIPLE-01: Triple-Class Interleaved places 3 distinct classes per bench where possible', () => {
  const students = [
    makeStudent({ id: 'a1', className: '6', section: 'A', roll: '1', name: 'C6-1' }),
    makeStudent({ id: 'a2', className: '6', section: 'A', roll: '2', name: 'C6-2' }),
    makeStudent({ id: 'b1', className: '7', section: 'A', roll: '1', name: 'C7-1' }),
    makeStudent({ id: 'b2', className: '7', section: 'A', roll: '2', name: 'C7-2' }),
    makeStudent({ id: 'c1', className: '8', section: 'A', roll: '1', name: 'C8-1' }),
    makeStudent({ id: 'c2', className: '8', section: 'A', roll: '2', name: 'C8-2' }),
  ];
  const alloc = allocateSeatPlan(
    students,
    [{ id: 'r1', roomName: '101', rows: 1, cols: 2, seatsPerBench: 3 }],
    'triple-interleaved'
  );
  assert.equal(alloc.totalAssigned, 6);
  assert.equal(alloc.leftoverSeats, 0);
  const bench1 = alloc.rooms[0].slots.filter((s) => s.benchNumber === 1).map((s) => s.student!.className);
  const bench2 = alloc.rooms[0].slots.filter((s) => s.benchNumber === 2).map((s) => s.student!.className);
  assert.equal(new Set(bench1).size, 3);
  assert.equal(new Set(bench2).size, 3);
});

test('SEAT-Z-01: Z-Category allocates students across zig-zag row order avoiding same adjacent class', () => {
  const students = [
    makeStudent({ id: 'a1', className: '6', section: 'A', roll: '1', name: 'C6-1' }),
    makeStudent({ id: 'a2', className: '6', section: 'A', roll: '2', name: 'C6-2' }),
    makeStudent({ id: 'a3', className: '6', section: 'A', roll: '3', name: 'C6-3' }),
    makeStudent({ id: 'b1', className: '7', section: 'A', roll: '1', name: 'C7-1' }),
    makeStudent({ id: 'b2', className: '7', section: 'A', roll: '2', name: 'C7-2' }),
    makeStudent({ id: 'b3', className: '7', section: 'A', roll: '3', name: 'C7-3' }),
    makeStudent({ id: 'c1', className: '8', section: 'A', roll: '1', name: 'C8-1' }),
    makeStudent({ id: 'c2', className: '8', section: 'A', roll: '2', name: 'C8-2' }),
  ];
  const alloc = allocateSeatPlan(
    students,
    [{ id: 'r1', roomName: '102', rows: 2, cols: 2, seatsPerBench: 2 }],
    'z-category'
  );
  assert.equal(alloc.totalAssigned, 8);
  assert.equal(alloc.unassigned.length, 0);
  // Every bench of 2 should contain 2 different classes
  for (let b = 1; b <= 4; b++) {
    const classesOnBench = alloc.rooms[0].slots.filter((s) => s.benchNumber === b).map((s) => s.student!.className);
    assert.equal(new Set(classesOnBench).size, 2);
  }
});

test('SEAT-UNEVEN-01: Uneven class sizes (50 vs 60) drain smoothly and report leftover seats cleanly', () => {
  const students = [
    ...Array.from({ length: 50 }, (_, i) =>
      makeStudent({ id: `c6-${i + 1}`, className: '6', section: 'A', roll: String(i + 1), name: `C6-${i + 1}` })
    ),
    ...Array.from({ length: 60 }, (_, i) =>
      makeStudent({ id: `c7-${i + 1}`, className: '7', section: 'A', roll: String(i + 1), name: `C7-${i + 1}` })
    ),
  ];
  const alloc = allocateSeatPlan(
    students,
    [
      { id: 'r1', roomName: '101', rows: 5, cols: 4, seatsPerBench: 3 }, // 60 seats
      { id: 'r2', roomName: '102', rows: 5, cols: 4, seatsPerBench: 3 }, // 60 seats
    ],
    'triple-interleaved'
  );
  assert.equal(alloc.totalCapacity, 120);
  assert.equal(alloc.totalAssigned, 110);
  assert.equal(alloc.leftoverSeats, 10);
  assert.equal(alloc.unassigned.length, 0);
  assert.equal(alloc.rooms[1].leftoverSeats, 10);
});

test('FIN-01: Currency formatting defaults to BDT (৳) with optional Bangla digits', () => {
  assert.equal(formatCurrency(12500), '৳12,500');
  assert.equal(formatCurrency(1250.5, '৳', false), '৳1,250.50');
  assert.equal(formatCurrency(500, '৳', true), '৳৫০০');
});

test('FIN-02: Finance summary computes collected, pending dues, expenses, cash-in-hand, and excludes deleted fees', () => {
  const summary = calculateFinanceSummary(
    [
      {
        id: 'f1', receiptNo: 'RCP-1', studentId: 's1', studentName: 'A', className: '6', section: 'A', roll: '1',
        academicYear: '2026', feeType: 'Tuition Fee', amountDue: 1000, amountPaid: 700,
        paymentDate: '2026-03-10', paymentMethod: 'cash', createdAt: ts, createdBy: 'admin',
      },
      {
        id: 'f2', receiptNo: 'RCP-2', studentId: 's2', studentName: 'B', className: '6', section: 'A', roll: '2',
        academicYear: '2026', feeType: 'Exam Fee', amountDue: 500, amountPaid: 500,
        paymentDate: '2026-03-12', paymentMethod: 'bkash', createdAt: ts, createdBy: 'admin', deletedAt: ts,
      },
    ],
    [
      {
        id: 'e1', voucherNo: 'VCH-1', date: '2026-03-15', category: 'Utilities', title: 'Internet',
        amount: 200, paymentMethod: 'cash', createdAt: ts, createdBy: 'admin',
      },
    ],
    '2026'
  );
  assert.equal(summary.collectedFees, 700);
  assert.equal(summary.pendingDues, 300);
  assert.equal(summary.totalExpenses, 200);
  assert.equal(summary.cashInHand, 500);
  assert.equal(summary.topDues.length, 1);
  assert.equal(summary.topDues[0].balance, 300);
});

test('ROOM-01: Room occupancy classifies free, partial, and full rooms accurately', () => {
  assert.equal(calculateRoomOccupancyStatus(0, 24), 'free');
  assert.equal(calculateRoomOccupancyStatus(10, 24), 'partial');
  assert.equal(calculateRoomOccupancyStatus(24, 24), 'full');
  const s = summarizeRoomOccupancy([
    { id: 'r1', roomName: '101', building: 'A', capacity: 20, rows: 5, cols: 2, seatsPerBench: 2, occupiedCount: 0 },
    { id: 'r2', roomName: '102', building: 'A', capacity: 20, rows: 5, cols: 2, seatsPerBench: 2, occupiedCount: 12 },
    { id: 'r3', roomName: '103', building: 'A', capacity: 20, rows: 5, cols: 2, seatsPerBench: 2, occupiedCount: 20 },
  ]);
  assert.equal(s.freeRooms, 1);
  assert.equal(s.partialRooms, 1);
  assert.equal(s.fullRooms, 1);
  assert.equal(s.totalCapacity, 60);
  assert.equal(s.totalOccupied, 32);
  assert.equal(s.totalAvailable, 28);
});

test('FEE-STR-01: Bulk fee assignment targets active class students and skips duplicates', () => {
  const structure = {
    id: 'fs1',
    academicYear: '2026',
    className: '6',
    title: 'Monthly Tuition Fee',
    feeType: 'Tuition Fee',
    amount: 500,
    frequency: 'monthly' as const,
    active: true,
    createdAt: ts,
    updatedAt: ts,
  };
  const stu1 = makeStudent({ id: 's1', className: '6', roll: '1', status: 'active' });
  const stu2 = makeStudent({ id: 's2', className: '6', roll: '2', status: 'active' });
  const stuOtherClass = makeStudent({ id: 's3', className: '7', roll: '1', status: 'active' });
  const stuArchived = makeStudent({ id: 's4', className: '6', roll: '3', status: 'archived' });

  const first = buildBulkFeeAssignments({
    structure,
    students: [stu1, stu2, stuOtherClass, stuArchived],
    existingFees: [],
    month: '2026-04',
    receiptSeqStart: 1,
    actor: 'admin',
    timestamp: ts,
    paymentDate: '2026-04-01',
  });
  assert.equal(first.created.length, 2);
  assert.equal(first.skippedCount, 0);

  const second = buildBulkFeeAssignments({
    structure,
    students: [stu1, stu2],
    existingFees: first.created,
    month: '2026-04',
    receiptSeqStart: 3,
    actor: 'admin',
    timestamp: ts,
    paymentDate: '2026-04-01',
  });
  assert.equal(second.created.length, 0);
  assert.equal(second.skippedCount, 2);
});

test('FEE-STR-02: Copy to Next Year clones active fee heads and skips duplicates', () => {
  const existing = [
    {
      id: 'fs1', academicYear: '2026', className: '6', title: 'Tuition Fee', feeType: 'Tuition Fee',
      amount: 500, frequency: 'monthly' as const, active: true, createdAt: ts, updatedAt: ts,
    },
    {
      id: 'fs2', academicYear: '2026', className: '6', title: 'Session Fee', feeType: 'Session Fee',
      amount: 1200, frequency: 'annual' as const, active: true, createdAt: ts, updatedAt: ts,
    },
    {
      id: 'fs3', academicYear: '2027', className: '6', title: 'Tuition Fee', feeType: 'Tuition Fee',
      amount: 550, frequency: 'monthly' as const, active: true, createdAt: ts, updatedAt: ts,
    },
  ];
  const res = planCopyFeeStructuresToYear(existing, '2026', '2027', ts);
  assert.equal(res.cloned.length, 1);
  assert.equal(res.cloned[0].title, 'Session Fee');
  assert.equal(res.cloned[0].academicYear, '2027');
  assert.equal(res.skippedCount, 1);
});

test('ENQ-01: Enquiry form fee clamps discount and converts cleanly into Student record', () => {
  assert.deepEqual(computeEnquiryFormNetFee(300, 100), { formFee: 300, discountAmount: 100, netFormFee: 200 });
  assert.deepEqual(computeEnquiryFormNetFee(300, 500), { formFee: 300, discountAmount: 300, netFormFee: 0 });
  const stu = buildStudentFromEnquiry({
    enquiry: {
      id: 'enq1', enquiryNo: 'ENQ-2026-0001', academicYear: '2026',
      studentName: 'রাহুল হাসান', fatherName: 'কামাল হাসান', motherName: 'সালমা বেগম',
      mobile: '০১৭১১১২২৩৩৪', desiredClass: '6', status: 'form_issued',
      formIssued: true, formFee: 200, discountAmount: 50, netFormFee: 150,
      createdAt: ts, updatedAt: ts, createdBy: 'admin',
    },
    roll: '১২',
    section: 'A',
    admissionNo: '2026-001',
    actor: 'admin',
  });
  assert.equal(stu.roll, '12');
  assert.equal(stu.mobile, '01711122334');
  assert.equal(stu.status, 'active');
  assert.equal(stu.history[0].action, 'enrolled');
});

test('ATT-01: Student attendance summary computes present/absent/late/leave and rate percentage', () => {
  const sum = summarizeStudentAttendance([
    { id: '1', studentId: 's1', academicYear: '2026', date: '2026-04-01', status: 'present', updatedAt: ts },
    { id: '2', studentId: 's1', academicYear: '2026', date: '2026-04-02', status: 'late', updatedAt: ts },
    { id: '3', studentId: 's1', academicYear: '2026', date: '2026-04-03', status: 'absent', updatedAt: ts },
    { id: '4', studentId: 's1', academicYear: '2026', date: '2026-04-04', status: 'present', updatedAt: ts },
    { id: '5', studentId: 's1', academicYear: '2026', date: '2026-04-05', status: 'leave', updatedAt: ts },
  ]);
  assert.equal(sum.totalDays, 5);
  assert.equal(sum.present, 2);
  assert.equal(sum.late, 1);
  assert.equal(sum.absent, 1);
  assert.equal(sum.leave, 1);
  assert.equal(sum.ratePercent, 60);
});

test('COMB-01: Half-Yearly + Annual combined final weights normalize and compute exact weighted marks & paired GPA', () => {
  assert.deepEqual(normalizeCombinedWeights({ halfYearly: 40, annual: 60 }), { halfYearly: 40, annual: 60 });
  assert.deepEqual(normalizeCombinedWeights({ halfYearly: 0, annual: 0 }), { halfYearly: 50, annual: 50 });

  const stu = makeStudent({ id: 'cs1', className: '9', section: 'A', roll: '1' });
  const ban1 = makeSubject({ id: 'b1', className: '9', name: 'Bangla 1st', pairedSubjectGroup: 'BANGLA', writtenMax: 70, mcqMax: 30, practicalMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, sortOrder: 1 });
  const ban2 = makeSubject({ id: 'b2', className: '9', name: 'Bangla 2nd', pairedSubjectGroup: 'BANGLA', writtenMax: 70, mcqMax: 30, practicalMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, sortOrder: 2 });
  const opt = makeSubject({ id: 'opt', className: '9', name: 'Agriculture', isFourthSubject: true, isCompulsory: false, writtenMax: 50, mcqMax: 25, practicalMax: 25, writtenPass: 17, mcqPass: 8, practicalPass: 8, sortOrder: 3 });

  const marks: MarkRecord[] = [
    // Half-Yearly
    makeMark({ academicYear: '2026', examId: 'half-yearly', studentId: 'cs1', subjectId: 'b1', written: 50, mcq: 20, practical: null }), // 70
    makeMark({ academicYear: '2026', examId: 'half-yearly', studentId: 'cs1', subjectId: 'b2', written: 40, mcq: 20, practical: null }), // 60
    makeMark({ academicYear: '2026', examId: 'half-yearly', studentId: 'cs1', subjectId: 'opt', written: 40, mcq: 20, practical: 20 }), // 80
    // Annual
    makeMark({ academicYear: '2026', examId: 'annual', studentId: 'cs1', subjectId: 'b1', written: 60, mcq: 20, practical: null }), // 80
    makeMark({ academicYear: '2026', examId: 'annual', studentId: 'cs1', subjectId: 'b2', written: 50, mcq: 20, practical: null }), // 70
    makeMark({ academicYear: '2026', examId: 'annual', studentId: 'cs1', subjectId: 'opt', written: 45, mcq: 20, practical: 25 }), // 90
  ];

  const out = calculateCombinedFinalCohort({
    students: [stu],
    subjects: [ban1, ban2, opt],
    allMarks: marks,
    academicYear: '2026',
    settings: {
      gradingPolicy: DEFAULT_GRADING_POLICY,
      combinedFinalWeights: { halfYearly: 40, annual: 60 },
      exams: MANDATORY_EXAMS,
    },
  });

  assert.equal(out.results.length, 1);
  const res = out.results[0];
  // Bangla 1st weighted: 70*0.4 + 80*0.6 = 76; Bangla 2nd: 60*0.4 + 70*0.6 = 66 => combined = 142/200 (71% => A, GP 4.0)
  assert.equal(res.pairedGroups.length, 1);
  assert.equal(res.pairedGroups[0].combinedWeighted, 142);
  assert.equal(res.pairedGroups[0].letterGrade, 'A');
  assert.equal(res.pairedGroups[0].gradePoint, 4.0);
  // Optional weighted: 80*0.4 + 90*0.6 = 86 (A+, GP 5.0) => bonus = max(5-2, 0) = 3.0; capped GPA = 5.0
  assert.equal(res.optionalBonusGp, 3.0);
  assert.equal(res.gpa, 5.0);
  assert.equal(res.status, 'Passed');
});

test('COMB-02: Paired-paper display grouper merges Bangla 1st & 2nd into one shared GP/LG group', () => {
  const b1 = makeSubject({ id: 'b1', name: 'Bangla 1st', pairedSubjectGroup: 'BANGLA' });
  const b2 = makeSubject({ id: 'b2', name: 'Bangla 2nd', pairedSubjectGroup: 'BANGLA' });
  const math = makeSubject({ id: 'm1', name: 'Mathematics', pairedSubjectGroup: '' });
  const rows = [
    { subject: b1, gradePoint: 4.0, letterGrade: 'A', passed: true },
    { subject: math, gradePoint: 5.0, letterGrade: 'A+', passed: true },
    { subject: b2, gradePoint: 3.5, letterGrade: 'A-', passed: true },
  ];
  const grouped = groupRowsForPairedDisplay(
    rows,
    new Map([['BANGLA', { gradePoint: 4.0, letterGrade: 'A', passed: true }]])
  );
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].groupKey, 'BANGLA');
  assert.equal(grouped[0].rows.length, 2);
  assert.equal(grouped[0].pairedLetterGrade, 'A');
  assert.equal(grouped[1].groupKey, null);
});

test('PASS-68-01: Classes 6-8 combine Written + MCQ + Practical for >= 33% pass rule', () => {
  const ict6 = makeSubject({
    id: 'ict6',
    className: '6',
    name: 'ICT',
    writtenMax: 10,
    mcqMax: 15,
    practicalMax: 25,
    caMax: 0,
  });
  // Combined 0 + 0 + 16.5 = 16.5 / 50 (33%) => PASS even with 0 in Written and MCQ
  const passExact = calculateSubjectResult(
    ict6,
    makeMark({ subjectId: 'ict6', written: 0, mcq: 0, practical: 16.5 }),
    '6',
    false
  );
  assert.equal(passExact.passed, true);
  assert.equal(passExact.letterGrade, 'D');

  // Combined 5 + 5 + 6 = 16 / 50 (32% < 33%) => FAIL
  const failBelow = calculateSubjectResult(
    ict6,
    makeMark({ subjectId: 'ict6', written: 5, mcq: 5, practical: 6 }),
    '6',
    false
  );
  assert.equal(failBelow.passed, false);
  assert.equal(failBelow.letterGrade, 'F');

  // Absent => FAIL even with full marks
  const absentFail = calculateSubjectResult(
    ict6,
    makeMark({ subjectId: 'ict6', written: 10, mcq: 15, practical: 25, absent: true }),
    '6',
    false
  );
  assert.equal(absentFail.passed, false);
  assert.equal(absentFail.letterGrade, 'F');
});

test('PASS-68-02: Classes 6-8 two-component subject (70+30) checks combined >= 33%', () => {
  const math7 = makeSubject({
    id: 'math7',
    className: '7',
    name: 'Mathematics',
    writtenMax: 70,
    mcqMax: 30,
    practicalMax: 0,
    caMax: 0,
  });
  // Written 33, MCQ 0 => combined 33/100 (33%) => PASS
  assert.equal(calculateSubjectResult(math7, makeMark({ written: 33, mcq: 0 }), '7', false).passed, true);
  // Written 22.9, MCQ 10 => combined 32.9/100 (<33%) => FAIL
  assert.equal(calculateSubjectResult(math7, makeMark({ written: 22.9, mcq: 10 }), '7', false).passed, false);
});

test('PASS-910-01: Classes 9-10 strict 33% per-component edge cases (Written 70 + MCQ 30)', () => {
  const math9 = makeSubject({
    id: 'math9',
    className: '9',
    name: 'Mathematics',
    writtenMax: 70,
    mcqMax: 30,
    practicalMax: 0,
    caMax: 0,
    writtenPass: 20, // lower legacy field must NOT override strict 33% rule
    mcqPass: 8,
  });
  // Written 23/70 = 32.86% (< 33% = 23.1) => FAIL even with MCQ 30/30 (total 53%)
  const failWritten = calculateSubjectResult(math9, makeMark({ written: 23, mcq: 30 }), '9', false);
  assert.equal(failWritten.passed, false);
  assert.equal(failWritten.letterGrade, 'F');
  assert.equal(failWritten.gradePoint, 0);

  // MCQ 9/30 = 30% (< 33% = 9.9) => FAIL even with Written 70/70 (total 79%)
  const failMcq = calculateSubjectResult(math9, makeMark({ written: 70, mcq: 9 }), '9', false);
  assert.equal(failMcq.passed, false);
  assert.equal(failMcq.letterGrade, 'F');

  // Exact 33% on both: 23.1/70 and 9.9/30 => PASS (total 33/100 -> D)
  const passExact = calculateSubjectResult(math9, makeMark({ written: 23.1, mcq: 9.9 }), '9', false);
  assert.equal(passExact.passed, true);
  assert.equal(passExact.letterGrade, 'D');

  // Absent => FAIL even with full marks
  const absent = calculateSubjectResult(math9, makeMark({ written: 70, mcq: 30, absent: true }), '10', false);
  assert.equal(absent.passed, false);
  assert.equal(absent.letterGrade, 'F');
});

test('PASS-910-02: Classes 9-10 3-component subject fails if ANY active component < 33%', () => {
  const bio10 = makeSubject({
    id: 'bio10',
    className: '10',
    name: 'Biology',
    writtenMax: 50,
    mcqMax: 25,
    practicalMax: 25,
    caMax: 0,
  });
  // Fail Written only (16/50 = 32%)
  assert.equal(calculateSubjectResult(bio10, makeMark({ written: 16, mcq: 25, practical: 25 }), '10', false).passed, false);
  // Fail MCQ only (8/25 = 32%)
  assert.equal(calculateSubjectResult(bio10, makeMark({ written: 50, mcq: 8, practical: 25 }), '10', false).passed, false);
  // Fail Practical only (8/25 = 32%)
  assert.equal(calculateSubjectResult(bio10, makeMark({ written: 50, mcq: 25, practical: 8 }), '10', false).passed, false);
  // Pass all three at 33% (16.5, 8.25, 8.25)
  assert.equal(calculateSubjectResult(bio10, makeMark({ written: 16.5, mcq: 8.25, practical: 8.25 }), '10', false).passed, true);
});

test('PASS-910-03: Classes 9-10 paired subjects enforce strict 33% per combined component', () => {
  const stu = makeStudent({ className: '9' });
  const b1 = makeSubject({ id: 'b1', className: '9', name: 'Bangla 1st', pairedSubjectGroup: 'BANGLA', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0 });
  const b2 = makeSubject({ id: 'b2', className: '9', name: 'Bangla 2nd', pairedSubjectGroup: 'BANGLA', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0 });

  // Combined Written = 120/140 (85.7%), Combined MCQ = 19/60 (31.67% < 33% = 19.8) => FAIL
  const failPair = calculateStudentResult(
    stu,
    'annual',
    [b1, b2],
    [
      makeMark({ subjectId: 'b1', written: 60, mcq: 10 }),
      makeMark({ subjectId: 'b2', written: 60, mcq: 9 }),
    ],
    false
  );
  assert.equal(failPair.pairedGroups[0].passed, false);
  assert.equal(failPair.status, 'Failed');

  // Combined Written = 46.2/140 (33%), Combined MCQ = 19.8/60 (33%) => PASS
  const passPair = calculateStudentResult(
    stu,
    'annual',
    [b1, b2],
    [
      makeMark({ subjectId: 'b1', written: 23.1, mcq: 10 }),
      makeMark({ subjectId: 'b2', written: 23.1, mcq: 9.8 }),
    ],
    false
  );
  assert.equal(passPair.pairedGroups[0].passed, true);
  assert.equal(passPair.status, 'Passed');
});

test('COMB-PASS-01: Combined final result enforces Class 9-10 strict 33% per weighted component', () => {
  const stu = makeStudent({ id: 'cp1', className: '9', section: 'A', roll: '1' });
  const math = makeSubject({ id: 'm9', className: '9', name: 'Math', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0 });
  const out = calculateCombinedFinalCohort({
    students: [stu],
    subjects: [math],
    allMarks: [
      makeMark({ academicYear: '2026', examId: 'half-yearly', studentId: 'cp1', subjectId: 'm9', written: 60, mcq: 8 }),
      makeMark({ academicYear: '2026', examId: 'annual', studentId: 'cp1', subjectId: 'm9', written: 60, mcq: 10 }),
    ],
    academicYear: '2026',
    settings: {
      gradingPolicy: DEFAULT_GRADING_POLICY,
      combinedFinalWeights: { halfYearly: 50, annual: 50 },
      exams: MANDATORY_EXAMS,
    },
  });
  // Weighted Written = 60/70 (85.7%), Weighted MCQ = 9/30 (30% < 33%) => FAIL
  assert.equal(out.results[0].subjectRows[0].passed, false);
  assert.equal(out.results[0].subjectRows[0].letterGrade, 'F');
  assert.equal(out.results[0].status, 'Failed');
});

console.log(`\nALL ${passed} UNIT TESTS PASSED.`);
