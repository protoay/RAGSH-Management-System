import { ExpenseRecord, FeeRecord, FeeStructureRecord, HallRoomRecord, Student } from './types';
import { generateId, toBanglaDigits } from './utils';

export function formatCurrency(
  amount: number,
  symbol = '৳',
  useBanglaDigits = false
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs);
  const digits = useBanglaDigits ? toBanglaDigits(formatted) : formatted;
  return safe < 0 ? `-${symbol}${digits}` : `${symbol}${digits}`;
}

export interface MonthlyFeePoint {
  monthKey: string; // YYYY-MM
  label: string;
  collected: number;
  expenses: number;
}

export interface DueSummaryRow {
  studentId: string;
  studentName: string;
  className: string;
  section: string;
  roll: string;
  totalDue: number;
  totalPaid: number;
  balance: number;
}

export interface FinanceSummary {
  collectedFees: number;
  pendingDues: number;
  totalExpenses: number;
  cashInHand: number;
  monthlySeries: MonthlyFeePoint[];
  topDues: DueSummaryRow[];
  recentPayments: FeeRecord[];
}

const MONTH_NAMES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function calculateFinanceSummary(
  fees: FeeRecord[],
  expenses: ExpenseRecord[],
  yearFilter?: string
): FinanceSummary {
  const activeFees = fees.filter((f) => !f.deletedAt);
  const scopedFees = yearFilter ? activeFees.filter((f) => f.academicYear === yearFilter) : activeFees;
  const scopedExpenses = yearFilter
    ? expenses.filter((e) => e.date.startsWith(yearFilter))
    : expenses;

  let collectedFees = 0;
  let pendingDues = 0;
  const duesByStudent = new Map<string, DueSummaryRow>();
  const monthlyMap = new Map<string, { collected: number; expenses: number }>();

  for (const fee of scopedFees) {
    const due = Math.max(0, Number(fee.amountDue) || 0);
    const paid = Math.max(0, Number(fee.amountPaid) || 0);
    collectedFees += paid;
    pendingDues += Math.max(0, due - paid);

    const existing = duesByStudent.get(fee.studentId);
    if (existing) {
      existing.totalDue += due;
      existing.totalPaid += paid;
      existing.balance = Math.max(0, existing.totalDue - existing.totalPaid);
    } else {
      duesByStudent.set(fee.studentId, {
        studentId: fee.studentId,
        studentName: fee.studentName,
        className: fee.className,
        section: fee.section,
        roll: fee.roll,
        totalDue: due,
        totalPaid: paid,
        balance: Math.max(0, due - paid),
      });
    }

    const monthKey = (fee.paymentDate || fee.createdAt || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(monthKey)) {
      const m = monthlyMap.get(monthKey) ?? { collected: 0, expenses: 0 };
      m.collected += paid;
      monthlyMap.set(monthKey, m);
    }
  }

  let totalExpenses = 0;
  for (const exp of scopedExpenses) {
    const amt = Math.max(0, Number(exp.amount) || 0);
    totalExpenses += amt;
    const monthKey = (exp.date || exp.createdAt || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(monthKey)) {
      const m = monthlyMap.get(monthKey) ?? { collected: 0, expenses: 0 };
      m.expenses += amt;
      monthlyMap.set(monthKey, m);
    }
  }

  const cashInHand = collectedFees - totalExpenses;

  const targetYear = yearFilter || String(new Date().getFullYear());
  const monthlySeries: MonthlyFeePoint[] = [];
  for (let i = 1; i <= 12; i++) {
    const mm = String(i).padStart(2, '0');
    const monthKey = `${targetYear}-${mm}`;
    const entry = monthlyMap.get(monthKey) ?? { collected: 0, expenses: 0 };
    monthlySeries.push({
      monthKey,
      label: MONTH_NAMES_EN[i - 1],
      collected: Math.round(entry.collected * 100) / 100,
      expenses: Math.round(entry.expenses * 100) / 100,
    });
  }

  const topDues = Array.from(duesByStudent.values())
    .filter((r) => r.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 6);

  const recentPayments = [...scopedFees]
    .filter((f) => (Number(f.amountPaid) || 0) > 0)
    .sort((a, b) => (b.paymentDate || b.createdAt).localeCompare(a.paymentDate || a.createdAt))
    .slice(0, 6);

  return {
    collectedFees: Math.round(collectedFees * 100) / 100,
    pendingDues: Math.round(pendingDues * 100) / 100,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    cashInHand: Math.round(cashInHand * 100) / 100,
    monthlySeries,
    topDues,
    recentPayments,
  };
}

export type OccupancyStatus = 'free' | 'partial' | 'full';

export function calculateRoomOccupancyStatus(occupied: number, capacity: number): OccupancyStatus {
  const safeCap = Math.max(0, Number(capacity) || 0);
  const safeOcc = Math.max(0, Number(occupied) || 0);
  if (safeCap === 0 || safeOcc === 0) return 'free';
  if (safeOcc >= safeCap) return 'full';
  return 'partial';
}

export function summarizeRoomOccupancy(rooms: HallRoomRecord[]) {
  let totalCapacity = 0;
  let totalOccupied = 0;
  let freeRooms = 0;
  let partialRooms = 0;
  let fullRooms = 0;
  for (const r of rooms) {
    const cap = Math.max(0, Number(r.capacity) || 0);
    const occ = Math.max(0, Math.min(cap, Number(r.occupiedCount) || 0));
    totalCapacity += cap;
    totalOccupied += occ;
    const st = calculateRoomOccupancyStatus(occ, cap);
    if (st === 'free') freeRooms++;
    else if (st === 'partial') partialRooms++;
    else fullRooms++;
  }
  return {
    totalCapacity,
    totalOccupied,
    totalAvailable: Math.max(0, totalCapacity - totalOccupied),
    freeRooms,
    partialRooms,
    fullRooms,
  };
}

export function buildBulkFeeAssignments(params: {
  structure: FeeStructureRecord;
  students: Student[];
  existingFees: FeeRecord[];
  month?: string;
  receiptSeqStart: number;
  actor: string;
  timestamp: string;
  paymentDate: string;
}): { created: FeeRecord[]; skippedCount: number } {
  const { structure, students, existingFees, month, receiptSeqStart, actor, timestamp, paymentDate } = params;
  const activeInClass = students.filter(
    (s) =>
      !s.deletedAt &&
      s.status === 'active' &&
      s.academicYear === structure.academicYear &&
      s.className === structure.className
  );
  const existingKeys = new Set<string>();
  for (const f of existingFees) {
    if (f.deletedAt) continue;
    if (f.feeStructureId) {
      existingKeys.add(`${f.studentId}__${f.feeStructureId}__${f.month || ''}`);
    }
  }

  const targetMonth = structure.frequency === 'monthly' ? (month || paymentDate.slice(0, 7)) : (month || '');
  const created: FeeRecord[] = [];
  let skippedCount = 0;

  for (const stu of activeInClass) {
    const key = `${stu.id}__${structure.id}__${targetMonth}`;
    if (existingKeys.has(key)) {
      skippedCount++;
      continue;
    }
    const seq = String(receiptSeqStart + created.length).padStart(4, '0');
    created.push({
      id: generateId(),
      receiptNo: `INV-${structure.academicYear}-${seq}`,
      studentId: stu.id,
      studentName: stu.name,
      className: stu.className,
      section: stu.section,
      roll: stu.roll,
      academicYear: structure.academicYear,
      feeType: structure.title || structure.feeType,
      feeStructureId: structure.id,
      month: targetMonth || undefined,
      amountDue: Math.max(0, Number(structure.amount) || 0),
      amountPaid: 0,
      paymentDate,
      paymentMethod: 'cash',
      note: `Bulk assigned from fee head (${structure.className})`,
      createdAt: timestamp,
      createdBy: actor,
    });
    existingKeys.add(key);
  }

  return { created, skippedCount };
}

export function planCopyFeeStructuresToYear(
  structures: FeeStructureRecord[],
  sourceYear: string,
  targetYear: string,
  timestamp: string
): { cloned: FeeStructureRecord[]; skippedCount: number } {
  const sourceItems = structures.filter((s) => s.academicYear === sourceYear && s.active);
  const existingTargetKeys = new Set(
    structures
      .filter((s) => s.academicYear === targetYear)
      .map((s) => `${s.className}__${s.title.trim().toLowerCase()}__${s.feeType.trim().toLowerCase()}`)
  );

  const cloned: FeeStructureRecord[] = [];
  let skippedCount = 0;

  for (const s of sourceItems) {
    const key = `${s.className}__${s.title.trim().toLowerCase()}__${s.feeType.trim().toLowerCase()}`;
    if (existingTargetKeys.has(key)) {
      skippedCount++;
      continue;
    }
    cloned.push({
      ...s,
      id: generateId(),
      academicYear: targetYear,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    existingTargetKeys.add(key);
  }

  return { cloned, skippedCount };
}

