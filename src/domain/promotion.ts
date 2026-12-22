import {
  isJuniorClass,
  sortForPromotionMerit,
} from './calculations';
import {
  GradingPolicy,
  PromotionAction,
  PromotionProposal,
  StudentExamResult,
} from './types';
import { compareRoll } from './utils';

export function getNextClassName(currentClass: string, classes: string[]): string | null {
  const idx = classes.indexOf(currentClass);
  if (idx === -1 || idx >= classes.length - 1) return null;
  return classes[idx + 1];
}

/**
 * Generate default promotion proposals for all active students in the outgoing academic year.
 * Merit scope: classes 6-8 across all sections of the class; classes 9-10 section-wise.
 */
export function buildPromotionProposals(
  results: StudentExamResult[],
  classes: string[],
  policy: GradingPolicy
): PromotionProposal[] {
  const proposals: PromotionProposal[] = [];

  // Group results by class
  const byClass = new Map<string, StudentExamResult[]>();
  for (const r of results) {
    const list = byClass.get(r.student.className) ?? [];
    list.push(r);
    byClass.set(r.student.className, list);
  }

  for (const [cls, clsResults] of byClass.entries()) {
    const junior = isJuniorClass(cls, policy);
    const nextCls = getNextClassName(cls, classes);

    if (junior) {
      // Cross-section merit for classes 6–8
      const ranked = sortForPromotionMerit(clsResults);
      ranked.forEach((r, idx) => {
        const meritRank = r.status === 'Passed' ? idx + 1 : null;
        let defaultAction: PromotionAction = 'retain';
        if (r.status === 'Passed') {
          defaultAction = nextCls ? 'promote' : 'pass_out';
        }
        const toClass = defaultAction === 'promote' && nextCls ? nextCls : cls;
        proposals.push({
          studentId: r.student.id,
          studentName: r.student.name,
          fromClass: cls,
          fromSection: r.student.section,
          fromRoll: r.student.roll,
          resultStatus: r.status,
          totalMarks: r.totalMarks,
          gpa: r.gpa,
          letterGrade: r.letterGrade,
          meritRank,
          defaultAction,
          action: defaultAction,
          toClass,
          toSection: r.student.section,
          toRoll: r.student.roll,
        });
      });
    } else {
      // Section-wise merit for classes 9–10
      const bySection = new Map<string, StudentExamResult[]>();
      for (const r of clsResults) {
        const slist = bySection.get(r.student.section) ?? [];
        slist.push(r);
        bySection.set(r.student.section, slist);
      }
      for (const [sec, secResults] of bySection.entries()) {
        const ranked = sortForPromotionMerit(secResults);
        ranked.forEach((r, idx) => {
          const meritRank = r.status === 'Passed' ? idx + 1 : null;
          let defaultAction: PromotionAction = 'retain';
          if (r.status === 'Passed') {
            defaultAction = nextCls ? 'promote' : 'pass_out';
          }
          const toClass = defaultAction === 'promote' && nextCls ? nextCls : cls;
          proposals.push({
            studentId: r.student.id,
            studentName: r.student.name,
            fromClass: cls,
            fromSection: sec,
            fromRoll: r.student.roll,
            resultStatus: r.status,
            totalMarks: r.totalMarks,
            gpa: r.gpa,
            letterGrade: r.letterGrade,
            meritRank,
            defaultAction,
            action: defaultAction,
            toClass,
            toSection: sec,
            toRoll: r.student.roll,
          });
        });
      }
    }
  }

  return assignPromotionRolls(proposals, 'merit');
}

/**
 * Assign destination rolls for students moving into the same (toClass, toSection).
 * - Merit mode: promoted students first by previous merit (total desc, GPA desc, roll asc),
 *   then retained students in previous roll order; sequential rolls starting at 1.
 * - Keep mode: preserve previous roll where possible; assign next available roll on conflict.
 */
export function assignPromotionRolls(
  proposals: PromotionProposal[],
  mode: 'merit' | 'keep'
): PromotionProposal[] {
  const result = proposals.map((p) => ({ ...p }));
  const groups = new Map<string, PromotionProposal[]>();

  for (const p of result) {
    if (p.action === 'pass_out' || p.action === 'transferred') {
      p.toRoll = p.fromRoll;
      continue;
    }
    const key = `${p.toClass}__${p.toSection}`;
    const list = groups.get(key) ?? [];
    list.push(p);
    groups.set(key, list);
  }

  for (const group of groups.values()) {
    if (mode === 'merit') {
      const promoted = group
        .filter((p) => p.action === 'promote')
        .sort((a, b) => {
          if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
          if (b.gpa !== a.gpa) return b.gpa - a.gpa;
          return compareRoll(a.fromRoll, b.fromRoll);
        });
      const retained = group
        .filter((p) => p.action === 'retain')
        .sort((a, b) => compareRoll(a.fromRoll, b.fromRoll));

      [...promoted, ...retained].forEach((p, idx) => {
        p.toRoll = String(idx + 1);
      });
    } else {
      const used = new Set<string>();
      const ordered = [...group].sort((a, b) => {
        if (a.action === 'retain' && b.action !== 'retain') return -1;
        if (a.action !== 'retain' && b.action === 'retain') return 1;
        return compareRoll(a.fromRoll, b.fromRoll);
      });

      const getNextFree = (): string => {
        let candidate = 1;
        while (used.has(String(candidate))) candidate++;
        return String(candidate);
      };

      for (const p of ordered) {
        if (p.fromRoll && !used.has(p.fromRoll)) {
          p.toRoll = p.fromRoll;
          used.add(p.fromRoll);
        } else {
          const next = getNextFree();
          p.toRoll = next;
          used.add(next);
        }
      }
    }
  }

  return result;
}
