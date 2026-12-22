/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import { Student } from './types';
import { compareRoll } from './utils';

export type SeatAllocationMode =
  | 'triple-interleaved'
  | 'interleaved'
  | 'sequential'
  | 'z-category';

export interface RoomConfig {
  id: string;
  roomName: string;
  rows: number;
  cols: number;
  seatsPerBench: number; // 1, 2, 3, or 4
}

export interface SeatSlot {
  roomId: string;
  roomName: string;
  row: number;
  col: number;
  benchNumber: number;
  seatIndex: number; // 1..seatsPerBench
  student: Student | null;
}

export interface RoomSeatingPlan {
  room: RoomConfig;
  slots: SeatSlot[];
  assignedCount: number;
  capacity: number;
  leftoverSeats: number;
}

export interface SeatingNoticeRow {
  roomName: string;
  className: string;
  section: string;
  rollFrom: string;
  rollTo: string;
  count: number;
}

export interface SeatingAllocationResult {
  mode: SeatAllocationMode;
  rooms: RoomSeatingPlan[];
  noticeRows: SeatingNoticeRow[];
  unassigned: Student[];
  totalAssigned: number;
  totalCapacity: number;
  leftoverSeats: number;
}

function groupByClass(students: Student[]): Map<string, Student[]> {
  const buckets = new Map<string, Student[]>();
  for (const s of students) {
    const key = s.className;
    const list = buckets.get(key) ?? [];
    list.push(s);
    buckets.set(key, list);
  }
  return buckets;
}

function groupByClassSection(students: Student[]): Map<string, Student[]> {
  const buckets = new Map<string, Student[]>();
  for (const s of students) {
    const key = `${s.className}__${s.section}`;
    const list = buckets.get(key) ?? [];
    list.push(s);
    buckets.set(key, list);
  }
  return buckets;
}

/**
 * Picks up to `count` students trying to maximize distinct classes per bench.
 * Always pulls from the largest remaining class buckets first so uneven counts
 * (e.g., 50 in one class vs 60 in another) drain smoothly without bunching.
 */
function takeDistinctClassBatch(
  buckets: Map<string, Student[]>,
  count: number,
  avoidClasses: Set<string> = new Set()
): Student[] {
  const picked: Student[] = [];
  const usedInBench = new Set<string>();

  for (let i = 0; i < count; i++) {
    const nonEmpty = Array.from(buckets.entries()).filter(([, list]) => list.length > 0);
    if (nonEmpty.length === 0) break;

    // Prioritize classes not yet on this bench AND not in avoidClasses, then largest remaining count
    nonEmpty.sort((a, b) => {
      const aUsed = usedInBench.has(a[0]) ? 1 : 0;
      const bUsed = usedInBench.has(b[0]) ? 1 : 0;
      if (aUsed !== bUsed) return aUsed - bUsed;

      const aAvoid = avoidClasses.has(a[0]) ? 1 : 0;
      const bAvoid = avoidClasses.has(b[0]) ? 1 : 0;
      if (aAvoid !== bAvoid) return aAvoid - bAvoid;

      if (b[1].length !== a[1].length) return b[1].length - a[1].length;
      return a[0].localeCompare(b[0], 'en', { numeric: true });
    });

    const [chosenKey, chosenList] = nonEmpty[0];
    const stu = chosenList.shift()!;
    usedInBench.add(chosenKey);
    picked.push(stu);
  }

  return picked;
}

/**
 * Builds an ordered list of physical seat coordinates inside a room.
 * - Standard: row-major left-to-right (Row 1 Col 1..N, Row 2 Col 1..N)
 * - Z-Category: snake/Z-pattern alternating row direction (Row 1 L→R, Row 2 R→L, ...)
 */
function getRoomBenchOrder(
  rows: number,
  cols: number,
  mode: SeatAllocationMode
): Array<{ row: number; col: number; benchNumber: number }> {
  const order: Array<{ row: number; col: number; benchNumber: number }> = [];
  for (let r = 1; r <= rows; r++) {
    const isReversed = mode === 'z-category' && r % 2 === 0;
    for (let i = 0; i < cols; i++) {
      const c = isReversed ? cols - i : i + 1;
      const benchNumber = (r - 1) * cols + c;
      order.push({ row: r, col: c, benchNumber });
    }
  }
  return order;
}

/**
 * Pure TS multi-model seat-plan allocator.
 * Modes:
 * - 'triple-interleaved': places up to 3 students from 3 distinct classes per bench where possible,
 *   dynamically adapting to uneven class sizes and filling leftover seats cleanly.
 * - 'z-category': traverses benches in a Z / snake pattern while selecting from largest distinct
 *   class buckets and avoiding repeating the immediately preceding seat's class.
 * - 'interleaved': classic round-robin across class-section buckets.
 * - 'sequential': class-by-class, section-by-section, roll-by-roll.
 */
export function allocateSeatPlan(
  students: Student[],
  rooms: RoomConfig[],
  mode: SeatAllocationMode = 'triple-interleaved'
): SeatingAllocationResult {
  const sorted = [...students].sort(
    (a, b) =>
      a.className.localeCompare(b.className, 'en', { numeric: true }) ||
      a.section.localeCompare(b.section) ||
      compareRoll(a.roll, b.roll)
  );

  // Prepare queues/buckets based on mode
  let flatQueue: Student[] = [];
  let classBuckets: Map<string, Student[]> | null = null;

  if (mode === 'triple-interleaved' || mode === 'z-category') {
    classBuckets = groupByClass(sorted);
  } else if (mode === 'interleaved') {
    const buckets = groupByClassSection(sorted);
    const keys = Array.from(buckets.keys());
    flatQueue = [];
    let remaining = true;
    while (remaining) {
      remaining = false;
      for (const k of keys) {
        const list = buckets.get(k)!;
        if (list.length > 0) {
          flatQueue.push(list.shift()!);
          if (list.length > 0) remaining = true;
        }
      }
    }
  } else {
    flatQueue = sorted;
  }

  let cursor = 0;
  let totalAssigned = 0;
  let totalCapacity = 0;
  const plans: RoomSeatingPlan[] = [];
  const noticeRows: SeatingNoticeRow[] = [];

  for (const room of rooms) {
    const safeRows = Math.max(1, Math.min(20, Math.floor(room.rows)));
    const safeCols = Math.max(1, Math.min(10, Math.floor(room.cols)));
    const safeSpb = Math.max(1, Math.min(4, Math.floor(room.seatsPerBench)));
    const capacity = safeRows * safeCols * safeSpb;
    totalCapacity += capacity;

    const slotMap = new Map<string, SeatSlot>();
    const roomStudents: Student[] = [];
    const benchOrder = getRoomBenchOrder(safeRows, safeCols, mode);
    let prevClass: string | null = null;

    for (const bench of benchOrder) {
      let benchStudents: Array<Student | null> = [];

      if (mode === 'triple-interleaved' && classBuckets) {
        const batch = takeDistinctClassBatch(classBuckets, safeSpb);
        benchStudents = Array.from({ length: safeSpb }, (_, idx) => batch[idx] ?? null);
      } else if (mode === 'z-category' && classBuckets) {
        const avoid = new Set<string>();
        if (prevClass) avoid.add(prevClass);
        const batch = takeDistinctClassBatch(classBuckets, safeSpb, avoid);
        if (batch.length > 0) {
          prevClass = batch[batch.length - 1].className;
        }
        benchStudents = Array.from({ length: safeSpb }, (_, idx) => batch[idx] ?? null);
      } else {
        benchStudents = Array.from({ length: safeSpb }, () =>
          cursor < flatQueue.length ? flatQueue[cursor++] : null
        );
      }

      for (let si = 1; si <= safeSpb; si++) {
        const stu = benchStudents[si - 1] ?? null;
        if (stu) roomStudents.push(stu);
        slotMap.set(`${bench.row}-${bench.col}-${si}`, {
          roomId: room.id,
          roomName: room.roomName,
          row: bench.row,
          col: bench.col,
          benchNumber: bench.benchNumber,
          seatIndex: si,
          student: stu,
        });
      }
    }

    // Return slots in visual row-major order for grid rendering & bench cards
    const slots: SeatSlot[] = [];
    let visualBench = 1;
    for (let r = 1; r <= safeRows; r++) {
      for (let c = 1; c <= safeCols; c++) {
        for (let si = 1; si <= safeSpb; si++) {
          const slot = slotMap.get(`${r}-${c}-${si}`);
          if (slot) {
            slots.push({ ...slot, benchNumber: visualBench });
          }
        }
        visualBench++;
      }
    }

    totalAssigned += roomStudents.length;
    plans.push({
      room: { ...room, rows: safeRows, cols: safeCols, seatsPerBench: safeSpb },
      slots,
      assignedCount: roomStudents.length,
      capacity,
      leftoverSeats: Math.max(0, capacity - roomStudents.length),
    });

    // Aggregate room seating notice rows grouped by class & section
    const byGroup = new Map<string, Student[]>();
    for (const s of roomStudents) {
      const k = `${s.className}__${s.section}`;
      const list = byGroup.get(k) ?? [];
      list.push(s);
      byGroup.set(k, list);
    }
    for (const group of byGroup.values()) {
      group.sort((a, b) => compareRoll(a.roll, b.roll));
      noticeRows.push({
        roomName: room.roomName,
        className: group[0].className,
        section: group[0].section,
        rollFrom: group[0].roll,
        rollTo: group[group.length - 1].roll,
        count: group.length,
      });
    }
  }

  let unassigned: Student[];
  if (classBuckets) {
    unassigned = Array.from(classBuckets.values())
      .flat()
      .sort(
        (a, b) =>
          a.className.localeCompare(b.className, 'en', { numeric: true }) ||
          a.section.localeCompare(b.section) ||
          compareRoll(a.roll, b.roll)
      );
  } else {
    unassigned = flatQueue.slice(cursor);
  }

  return {
    mode,
    rooms: plans,
    noticeRows,
    unassigned,
    totalAssigned,
    totalCapacity,
    leftoverSeats: Math.max(0, totalCapacity - totalAssigned),
  };
}
