import { db, runMigrations, createDefaultSettings } from '../db';
import {
  AcademicArchive,
  AlumniRecord,
  AttendanceRecord,
  AuditEvent,
  BackupRecord,
  CURRENT_SCHEMA_VERSION,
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
  PromotionProposal,
  SchoolSettings,
  Student,
  Subject,
  SyncOutboxItem,
  TimetableEntry,
} from '../../domain/types';
import { buildBulkFeeAssignments, planCopyFeeStructuresToYear } from '../../domain/finance';
import { buildStudentFromEnquiry } from '../../domain/enquiries';
import { generateId, nowIso, normalizeRoll, sha256Hex } from '../../domain/utils';
import { BackupFileSchema } from '../validation/schemas';

export interface StudentFilter {
  academicYear?: string;
  className?: string;
  section?: string;
  status?: Student['status'];
  includeDeleted?: boolean;
}

export interface SubjectFilter {
  className?: string;
  sectionScope?: string;
  includeDeleted?: boolean;
}

export interface MarksFilter {
  academicYear: string;
  examId: string;
  studentId?: string;
  subjectId?: string;
}

export interface SchoolRepository {
  getSettings(): Promise<SchoolSettings>;
  saveSettings(value: SchoolSettings, actor?: string): Promise<SchoolSettings>;
  listStudents(filter?: StudentFilter): Promise<Student[]>;
  saveStudent(value: Student, actor?: string): Promise<Student>;
  deleteStudent(id: string, permanent?: boolean, actor?: string): Promise<void>;
  listSubjects(filter?: SubjectFilter): Promise<Subject[]>;
  saveSubject(value: Subject, actor?: string): Promise<Subject>;
  deleteSubject(id: string, removeMarks?: boolean, actor?: string): Promise<void>;
  listMarks(filter: MarksFilter): Promise<MarkRecord[]>;
  saveMarks(values: MarkRecord[], actor?: string): Promise<{ saved: number; conflicts: Array<{ local: MarkRecord; existing: MarkRecord }> }>;
  listArchives(): Promise<AcademicArchive[]>;
  getArchive(year: string): Promise<AcademicArchive | null>;
  listAlumni(): Promise<AlumniRecord[]>;
  listAuditEvents(limit?: number): Promise<AuditEvent[]>;
  listOutbox(): Promise<SyncOutboxItem[]>;
  listBackups(): Promise<BackupRecord[]>;
  listFees(includeDeleted?: boolean): Promise<FeeRecord[]>;
  saveFee(value: FeeRecord, actor?: string): Promise<FeeRecord>;
  deleteFee(id: string, reason: string, actor?: string): Promise<void>;
  listFeeDeletionLogs(): Promise<FeeDeletionLog[]>;
  listExpenses(): Promise<ExpenseRecord[]>;
  saveExpense(value: ExpenseRecord, actor?: string): Promise<ExpenseRecord>;
  deleteExpense(id: string, actor?: string): Promise<void>;
  listNotices(): Promise<NoticeRecord[]>;
  saveNotice(value: NoticeRecord, actor?: string): Promise<NoticeRecord>;
  deleteNotice(id: string, actor?: string): Promise<void>;
  listTimetable(): Promise<TimetableEntry[]>;
  saveTimetableEntry(value: TimetableEntry, actor?: string): Promise<TimetableEntry>;
  deleteTimetableEntry(id: string, actor?: string): Promise<void>;
  listHallRooms(): Promise<HallRoomRecord[]>;
  saveHallRoom(value: HallRoomRecord, actor?: string): Promise<HallRoomRecord>;
  deleteHallRoom(id: string, actor?: string): Promise<void>;
  listLocalUsers(): Promise<LocalUserRecord[]>;
  saveLocalUser(value: LocalUserRecord, actor?: string): Promise<LocalUserRecord>;
  deleteLocalUser(id: string, actor?: string): Promise<void>;
  listFeeStructures(): Promise<FeeStructureRecord[]>;
  saveFeeStructure(value: FeeStructureRecord, actor?: string): Promise<FeeStructureRecord>;
  deleteFeeStructure(id: string, actor?: string): Promise<void>;
  bulkAssignFeeStructure(structureId: string, month?: string, actor?: string): Promise<{ created: number; skipped: number }>;
  copyFeeStructuresToYear(sourceYear: string, targetYear: string, actor?: string): Promise<{ cloned: number; skipped: number }>;
  listEnquiries(): Promise<EnquiryRecord[]>;
  saveEnquiry(value: EnquiryRecord, actor?: string): Promise<EnquiryRecord>;
  deleteEnquiry(id: string, actor?: string): Promise<void>;
  convertEnquiryToStudent(enquiryId: string, params: { section: string; roll: string; admissionNo?: string }, actor?: string): Promise<Student>;
  listAttendance(studentId?: string): Promise<AttendanceRecord[]>;
  saveAttendance(value: AttendanceRecord, actor?: string): Promise<AttendanceRecord>;
  saveAttendanceBatch(records: AttendanceRecord[], actor?: string): Promise<number>;
}

async function enqueueOutbox(
  entity: SyncOutboxItem['entity'],
  entityId: string,
  operation: SyncOutboxItem['operation'],
  payload: unknown,
  baseRevision: number
): Promise<void> {
  const existing = await db.syncOutbox
    .where('entityId')
    .equals(entityId)
    .filter((i) => i.entity === entity && i.state === 'pending')
    .first();

  if (existing) {
    await db.syncOutbox.update(existing.id, {
      operation,
      payload,
      baseRevision,
      createdAt: nowIso(),
    });
  } else {
    await db.syncOutbox.put({
      id: generateId(),
      entity,
      entityId,
      operation,
      payload,
      baseRevision,
      createdAt: nowIso(),
      retryCount: 0,
      lastError: null,
      state: 'pending',
    });
  }
}

async function logAudit(
  actor: string,
  action: string,
  entityType: AuditEvent['entityType'],
  entityId: string,
  summary: string,
  before?: unknown,
  after?: unknown
): Promise<void> {
  await db.auditEvents.put({
    id: generateId(),
    actor,
    action,
    entityType,
    entityId,
    summary,
    before,
    after,
    timestamp: nowIso(),
  });
}

export class LocalIndexedDbRepository implements SchoolRepository {
  async init(): Promise<void> {
    await runMigrations();
  }

  async getSettings(): Promise<SchoolSettings> {
    await runMigrations();
    const s = await db.settings.get('default');
    return s ?? createDefaultSettings();
  }

  async saveSettings(value: SchoolSettings, actor = 'admin'): Promise<SchoolSettings> {
    const prev = await db.settings.get('default');
    const updated: SchoolSettings = {
      ...value,
      id: 'default',
      updatedAt: nowIso(),
      updatedBy: actor,
      revision: (prev?.revision ?? 0) + 1,
    };
    await db.settings.put(updated);
    await enqueueOutbox('settings', 'default', 'upsert', updated, updated.revision);
    await logAudit(actor, 'update', 'settings', 'default', `Updated settings for ${updated.schoolName || updated.schoolNameBn || 'institution'}`);
    return updated;
  }

  async getLocalAuth(): Promise<(LocalAuthConfig & { id: string }) | undefined> {
    return db.localAuth.get('admin');
  }

  async saveLocalAuth(config: LocalAuthConfig): Promise<void> {
    await db.localAuth.put({ ...config, id: 'admin' });
  }

  async listStudents(filter?: StudentFilter): Promise<Student[]> {
    let items = await db.students.toArray();
    if (!filter?.includeDeleted) {
      items = items.filter((s) => !s.deletedAt);
    }
    if (filter?.academicYear) {
      items = items.filter((s) => s.academicYear === filter.academicYear);
    }
    if (filter?.className) {
      items = items.filter((s) => s.className === filter.className);
    }
    if (filter?.section) {
      items = items.filter((s) => s.section === filter.section);
    }
    if (filter?.status) {
      items = items.filter((s) => s.status === filter.status);
    }
    return items;
  }

  async saveStudent(value: Student, actor = 'admin'): Promise<Student> {
    const normalizedRoll = normalizeRoll(value.roll);
    const allInScope = await db.students
      .where('[academicYear+className+section]')
      .equals([value.academicYear, value.className, value.section])
      .toArray();

    const duplicate = allInScope.find(
      (s) => !s.deletedAt && s.id !== value.id && normalizeRoll(s.roll) === normalizedRoll
    );
    if (duplicate) {
      throw new Error(
        `Duplicate roll "${normalizedRoll}" already exists in Class ${value.className}, Section ${value.section} (${value.academicYear}) for ${duplicate.name}.`
      );
    }

    const prev = await db.students.get(value.id);
    const ts = nowIso();
    const record: Student = {
      ...value,
      roll: normalizedRoll,
      createdAt: prev?.createdAt ?? value.createdAt ?? ts,
      updatedAt: ts,
      updatedBy: actor,
      revision: (prev?.revision ?? 0) + 1,
    };

    await db.students.put(record);
    await enqueueOutbox('student', record.id, 'upsert', record, record.revision);
    await logAudit(
      actor,
      prev ? 'update' : 'create',
      'student',
      record.id,
      `${prev ? 'Updated' : 'Added'} student ${record.name} (Class ${record.className}-${record.section}, Roll ${record.roll})`
    );
    return record;
  }

  async deleteStudent(id: string, permanent = false, actor = 'admin'): Promise<void> {
    const prev = await db.students.get(id);
    if (!prev) return;
    if (permanent) {
      await db.transaction('rw', [db.students, db.marks, db.syncOutbox, db.auditEvents], async () => {
        await db.students.delete(id);
        await db.marks.where('studentId').equals(id).delete();
        await enqueueOutbox('student', id, 'delete', { id }, prev.revision + 1);
        await logAudit(actor, 'permanent_delete', 'student', id, `Permanently deleted student ${prev.name} and linked marks`);
      });
    } else {
      const updated: Student = {
        ...prev,
        status: 'archived',
        deletedAt: nowIso(),
        updatedAt: nowIso(),
        updatedBy: actor,
        revision: prev.revision + 1,
      };
      await db.students.put(updated);
      await enqueueOutbox('student', id, 'upsert', updated, updated.revision);
      await logAudit(actor, 'archive', 'student', id, `Soft-deleted/archived student ${prev.name} (historical marks preserved)`);
    }
  }

  async listSubjects(filter?: SubjectFilter): Promise<Subject[]> {
    let items = await db.subjects.toArray();
    if (!filter?.includeDeleted) {
      items = items.filter((s) => !s.deletedAt);
    }
    if (filter?.className) {
      items = items.filter((s) => s.className === filter.className);
    }
    if (filter?.sectionScope && filter.sectionScope !== 'ALL') {
      items = items.filter((s) => !s.sectionScope || s.sectionScope === 'ALL' || s.sectionScope === filter.sectionScope);
    }
    return items.sort((a, b) => a.className.localeCompare(b.className, 'en', { numeric: true }) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }

  async saveSubject(value: Subject, actor = 'admin'): Promise<Subject> {
    const allClassSubjects = await db.subjects.where('className').equals(value.className).toArray();
    const normName = value.name.trim().toLowerCase();
    const dup = allClassSubjects.find(
      (s) =>
        !s.deletedAt &&
        s.id !== value.id &&
        (s.sectionScope || 'ALL') === (value.sectionScope || 'ALL') &&
        s.name.trim().toLowerCase() === normName
    );
    if (dup) {
      throw new Error(`Subject "${value.name}" already exists in Class ${value.className} (${value.sectionScope || 'ALL'}).`);
    }

    const prev = await db.subjects.get(value.id);
    const ts = nowIso();
    const record: Subject = {
      ...value,
      sectionScope: value.sectionScope || 'ALL',
      createdAt: prev?.createdAt ?? value.createdAt ?? ts,
      updatedAt: ts,
      updatedBy: actor,
      revision: (prev?.revision ?? 0) + 1,
    };

    await db.subjects.put(record);
    await enqueueOutbox('subject', record.id, 'upsert', record, record.revision);
    await logAudit(actor, prev ? 'update' : 'create', 'subject', record.id, `${prev ? 'Updated' : 'Added'} subject ${record.name} (Class ${record.className})`);
    return record;
  }

  async deleteSubject(id: string, removeMarks = false, actor = 'admin'): Promise<void> {
    const prev = await db.subjects.get(id);
    if (!prev) return;
    await db.transaction('rw', [db.subjects, db.marks, db.syncOutbox, db.auditEvents], async () => {
      if (removeMarks) {
        await db.marks.where('subjectId').equals(id).delete();
        await db.subjects.delete(id);
        await enqueueOutbox('subject', id, 'delete', { id }, prev.revision + 1);
        await logAudit(actor, 'delete', 'subject', id, `Deleted subject ${prev.name} and associated marks`);
      } else {
        const updated: Subject = {
          ...prev,
          deletedAt: nowIso(),
          updatedAt: nowIso(),
          updatedBy: actor,
          revision: prev.revision + 1,
        };
        await db.subjects.put(updated);
        await enqueueOutbox('subject', id, 'upsert', updated, updated.revision);
        await logAudit(actor, 'archive', 'subject', id, `Archived subject ${prev.name} (linked marks kept)`);
      }
    });
  }

  async listMarks(filter: MarksFilter): Promise<MarkRecord[]> {
    let items = await db.marks
      .where('[academicYear+examId]')
      .equals([filter.academicYear, filter.examId])
      .toArray();
    if (filter.studentId) {
      items = items.filter((m) => m.studentId === filter.studentId);
    }
    if (filter.subjectId) {
      items = items.filter((m) => m.subjectId === filter.subjectId);
    }
    return items;
  }

  async saveMarks(
    values: MarkRecord[],
    actor = 'admin',
    forceOverwrite = false
  ): Promise<{ saved: number; conflicts: Array<{ local: MarkRecord; existing: MarkRecord }> }> {
    const conflicts: Array<{ local: MarkRecord; existing: MarkRecord }> = [];
    let saved = 0;

    await db.transaction('rw', [db.marks, db.syncOutbox, db.auditEvents], async () => {
      for (const incoming of values) {
        const existing = await db.marks
          .where('[academicYear+examId+studentId+subjectId]')
          .equals([incoming.academicYear, incoming.examId, incoming.studentId, incoming.subjectId])
          .first();

        // Revision conflict guard (never silently overwrite a newer record from another device)
        if (existing && !forceOverwrite && incoming.revision > 0 && existing.revision > incoming.revision) {
          conflicts.push({ local: incoming, existing });
          continue;
        }

        const ts = nowIso();
        const next: MarkRecord = {
          ...incoming,
          id: existing?.id ?? incoming.id ?? generateId(),
          enteredBy: existing?.enteredBy ?? actor,
          enteredAt: existing?.enteredAt ?? ts,
          updatedAt: ts,
          revision: (existing?.revision ?? 0) + 1,
        };
        await db.marks.put(next);
        await enqueueOutbox('mark', next.id, 'upsert', next, next.revision);
        saved++;
      }

      if (saved > 0) {
        await logAudit(actor, 'batch_save', 'mark', values[0]?.examId ?? 'marks', `Saved ${saved} mark record(s)`);
      }
    });

    return { saved, conflicts };
  }

  async listArchives(): Promise<AcademicArchive[]> {
    const list = await db.archives.toArray();
    return list.sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
  }

  async getArchive(year: string): Promise<AcademicArchive | null> {
    const found = await db.archives.where('academicYear').equals(year).first();
    return found ?? null;
  }

  async listAlumni(): Promise<AlumniRecord[]> {
    const list = await db.alumni.toArray();
    return list.sort((a, b) => b.outYear.localeCompare(a.outYear) || a.name.localeCompare(b.name));
  }

  async listAuditEvents(limit = 100): Promise<AuditEvent[]> {
    const all = await db.auditEvents.orderBy('timestamp').reverse().limit(limit).toArray();
    return all;
  }

  async listOutbox(): Promise<SyncOutboxItem[]> {
    return db.syncOutbox.orderBy('createdAt').reverse().toArray();
  }

  async listBackups(): Promise<BackupRecord[]> {
    return db.backups.orderBy('createdAt').reverse().toArray();
  }

  async listFees(includeDeleted = false): Promise<FeeRecord[]> {
    const items = await db.fees.toArray();
    const filtered = includeDeleted ? items : items.filter((f) => !f.deletedAt);
    return filtered.sort((a, b) => (b.paymentDate || b.createdAt).localeCompare(a.paymentDate || a.createdAt));
  }

  async saveFee(value: FeeRecord, actor = 'admin'): Promise<FeeRecord> {
    const prev = await db.fees.get(value.id);
    const ts = nowIso();
    const record: FeeRecord = {
      ...value,
      createdAt: prev?.createdAt ?? value.createdAt ?? ts,
      createdBy: prev?.createdBy ?? value.createdBy ?? actor,
    };
    await db.fees.put(record);
    await logAudit(
      actor,
      prev ? 'update' : 'collect',
      'fee',
      record.id,
      `${prev ? 'Updated' : 'Collected'} fee ${record.receiptNo} for ${record.studentName} (${record.feeType}: ${record.amountPaid})`
    );
    return record;
  }

  async deleteFee(id: string, reason: string, actor = 'admin'): Promise<void> {
    const cleanReason = reason.trim();
    if (!cleanReason) {
      throw new Error('A deletion reason is required to remove a fee receipt.');
    }
    const prev = await db.fees.get(id);
    if (!prev || prev.deletedAt) return;
    const ts = nowIso();
    await db.transaction('rw', [db.fees, db.feeDeletionLogs, db.auditEvents], async () => {
      await db.fees.update(id, { deletedAt: ts });
      await db.feeDeletionLogs.put({
        id: generateId(),
        feeId: prev.id,
        receiptNo: prev.receiptNo,
        studentName: prev.studentName,
        amountPaid: prev.amountPaid,
        reason: cleanReason,
        deletedBy: actor,
        deletedAt: ts,
      });
      await logAudit(
        actor,
        'delete',
        'fee',
        prev.id,
        `Deleted fee receipt ${prev.receiptNo} (${prev.studentName}) — Reason: ${cleanReason}`
      );
    });
  }

  async listFeeDeletionLogs(): Promise<FeeDeletionLog[]> {
    const items = await db.feeDeletionLogs.toArray();
    return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
  }

  async listExpenses(): Promise<ExpenseRecord[]> {
    const items = await db.expenses.toArray();
    return items.sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
  }

  async saveExpense(value: ExpenseRecord, actor = 'admin'): Promise<ExpenseRecord> {
    const prev = await db.expenses.get(value.id);
    const ts = nowIso();
    const record: ExpenseRecord = {
      ...value,
      createdAt: prev?.createdAt ?? value.createdAt ?? ts,
      createdBy: prev?.createdBy ?? value.createdBy ?? actor,
    };
    await db.expenses.put(record);
    await logAudit(
      actor,
      prev ? 'update' : 'create',
      'expense',
      record.id,
      `${prev ? 'Updated' : 'Recorded'} expense ${record.voucherNo}: ${record.title} (${record.amount})`
    );
    return record;
  }

  async deleteExpense(id: string, actor = 'admin'): Promise<void> {
    const prev = await db.expenses.get(id);
    if (!prev) return;
    await db.expenses.delete(id);
    await logAudit(actor, 'delete', 'expense', id, `Deleted expense ${prev.voucherNo}: ${prev.title}`);
  }

  async listNotices(): Promise<NoticeRecord[]> {
    const items = await db.notices.toArray();
    return items.sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
  }

  async saveNotice(value: NoticeRecord, actor = 'admin'): Promise<NoticeRecord> {
    const prev = await db.notices.get(value.id);
    const record: NoticeRecord = {
      ...value,
      createdAt: prev?.createdAt ?? value.createdAt ?? nowIso(),
    };
    await db.notices.put(record);
    await logAudit(actor, prev ? 'update' : 'create', 'notice', record.id, `${prev ? 'Updated' : 'Posted'} notice: ${record.title}`);
    return record;
  }

  async deleteNotice(id: string, actor = 'admin'): Promise<void> {
    const prev = await db.notices.get(id);
    if (!prev) return;
    await db.notices.delete(id);
    await logAudit(actor, 'delete', 'notice', id, `Removed notice: ${prev.title}`);
  }

  async listTimetable(): Promise<TimetableEntry[]> {
    const items = await db.timetable.toArray();
    return items.sort((a, b) => a.day.localeCompare(b.day) || a.period - b.period || a.className.localeCompare(b.className, 'en', { numeric: true }));
  }

  async saveTimetableEntry(value: TimetableEntry, actor = 'admin'): Promise<TimetableEntry> {
    await db.timetable.put(value);
    await logAudit(actor, 'upsert', 'timetable', value.id, `Saved timetable: Class ${value.className}-${value.section} P${value.period} ${value.subject}`);
    return value;
  }

  async deleteTimetableEntry(id: string, actor = 'admin'): Promise<void> {
    await db.timetable.delete(id);
    await logAudit(actor, 'delete', 'timetable', id, `Deleted timetable entry ${id}`);
  }

  async listHallRooms(): Promise<HallRoomRecord[]> {
    const items = await db.hallRooms.toArray();
    return items.sort((a, b) => a.roomName.localeCompare(b.roomName, 'en', { numeric: true }));
  }

  async saveHallRoom(value: HallRoomRecord, actor = 'admin'): Promise<HallRoomRecord> {
    await db.hallRooms.put(value);
    await logAudit(actor, 'upsert', 'room', value.id, `Saved hall room ${value.roomName} (${value.occupiedCount}/${value.capacity})`);
    return value;
  }

  async deleteHallRoom(id: string, actor = 'admin'): Promise<void> {
    const prev = await db.hallRooms.get(id);
    if (!prev) return;
    await db.hallRooms.delete(id);
    await logAudit(actor, 'delete', 'room', id, `Deleted hall room ${prev.roomName}`);
  }

  async listLocalUsers(): Promise<LocalUserRecord[]> {
    const items = await db.localUsers.toArray();
    return items.sort((a, b) => a.username.localeCompare(b.username));
  }

  async saveLocalUser(value: LocalUserRecord, actor = 'admin'): Promise<LocalUserRecord> {
    const prev = await db.localUsers.get(value.id);
    const normalizedUsername = value.username.trim().toLowerCase();
    const allUsers = await db.localUsers.toArray();
    const dup = allUsers.find((u) => u.id !== value.id && u.username.toLowerCase() === normalizedUsername);
    if (dup) {
      throw new Error(`Username "${normalizedUsername}" is already in use.`);
    }
    const ts = nowIso();
    const record: LocalUserRecord = {
      ...value,
      username: normalizedUsername,
      createdAt: prev?.createdAt ?? value.createdAt ?? ts,
      updatedAt: ts,
    };
    await db.localUsers.put(record);
    await logAudit(
      actor,
      prev ? 'update' : 'create',
      'user',
      record.id,
      `${prev ? 'Updated' : 'Created'} user ${record.fullName} (@${record.username}, role: ${record.role})`
    );
    return record;
  }

  async deleteLocalUser(id: string, actor = 'admin'): Promise<void> {
    const prev = await db.localUsers.get(id);
    if (!prev) return;
    await db.localUsers.delete(id);
    await logAudit(actor, 'delete', 'user', id, `Removed user ${prev.fullName} (@${prev.username})`);
  }

  async listFeeStructures(): Promise<FeeStructureRecord[]> {
    const items = await db.feeStructures.toArray();
    return items.sort(
      (a, b) =>
        b.academicYear.localeCompare(a.academicYear) ||
        a.className.localeCompare(b.className, 'en', { numeric: true }) ||
        a.title.localeCompare(b.title)
    );
  }

  async saveFeeStructure(value: FeeStructureRecord, actor = 'admin'): Promise<FeeStructureRecord> {
    const prev = await db.feeStructures.get(value.id);
    const ts = nowIso();
    const record: FeeStructureRecord = {
      ...value,
      createdAt: prev?.createdAt ?? value.createdAt ?? ts,
      updatedAt: ts,
    };
    await db.feeStructures.put(record);
    await logAudit(
      actor,
      prev ? 'update' : 'create',
      'fee_structure',
      record.id,
      `${prev ? 'Updated' : 'Created'} fee head "${record.title}" for Class ${record.className} (${record.academicYear}) — ৳${record.amount}`
    );
    return record;
  }

  async deleteFeeStructure(id: string, actor = 'admin'): Promise<void> {
    const prev = await db.feeStructures.get(id);
    if (!prev) return;
    await db.feeStructures.delete(id);
    await logAudit(actor, 'delete', 'fee_structure', id, `Deleted fee head "${prev.title}" (Class ${prev.className}, ${prev.academicYear})`);
  }

  async bulkAssignFeeStructure(
    structureId: string,
    month?: string,
    actor = 'admin'
  ): Promise<{ created: number; skipped: number }> {
    const structure = await db.feeStructures.get(structureId);
    if (!structure) throw new Error('Fee structure not found.');

    const [students, existingFees, deletionLogs] = await Promise.all([
      db.students.toArray(),
      db.fees.toArray(),
      db.feeDeletionLogs.toArray(),
    ]);
    const ts = nowIso();
    const { created, skippedCount } = buildBulkFeeAssignments({
      structure,
      students,
      existingFees,
      month,
      receiptSeqStart: existingFees.length + deletionLogs.length + 1,
      actor,
      timestamp: ts,
      paymentDate: ts.slice(0, 10),
    });

    if (created.length > 0) {
      await db.transaction('rw', [db.fees, db.auditEvents], async () => {
        await db.fees.bulkPut(created);
        await logAudit(
          actor,
          'bulk_assign',
          'fee_structure',
          structure.id,
          `Bulk assigned "${structure.title}" (Class ${structure.className}) to ${created.length} student(s); skipped ${skippedCount} duplicate(s)`
        );
      });
    }
    return { created: created.length, skipped: skippedCount };
  }

  async copyFeeStructuresToYear(
    sourceYear: string,
    targetYear: string,
    actor = 'admin'
  ): Promise<{ cloned: number; skipped: number }> {
    const cleanSource = sourceYear.trim();
    const cleanTarget = targetYear.trim();
    if (!cleanTarget || cleanSource === cleanTarget) {
      throw new Error('Target academic year must be different from source year.');
    }
    const all = await db.feeStructures.toArray();
    const { cloned, skippedCount } = planCopyFeeStructuresToYear(all, cleanSource, cleanTarget, nowIso());
    if (cloned.length > 0) {
      await db.transaction('rw', [db.feeStructures, db.auditEvents], async () => {
        await db.feeStructures.bulkPut(cloned);
        await logAudit(
          actor,
          'copy_year',
          'fee_structure',
          `${cleanSource}->${cleanTarget}`,
          `Copied ${cloned.length} fee head(s) from ${cleanSource} to ${cleanTarget}; skipped ${skippedCount} duplicate(s)`
        );
      });
    }
    return { cloned: cloned.length, skipped: skippedCount };
  }

  async listEnquiries(): Promise<EnquiryRecord[]> {
    const items = await db.enquiries.toArray();
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveEnquiry(value: EnquiryRecord, actor = 'admin'): Promise<EnquiryRecord> {
    const prev = await db.enquiries.get(value.id);
    const ts = nowIso();
    const record: EnquiryRecord = {
      ...value,
      createdAt: prev?.createdAt ?? value.createdAt ?? ts,
      updatedAt: ts,
    };
    await db.enquiries.put(record);
    await logAudit(
      actor,
      prev ? 'update' : 'create',
      'enquiry',
      record.id,
      `${prev ? 'Updated' : 'Created'} admission enquiry ${record.enquiryNo} for ${record.studentName} (Class ${record.desiredClass}, ${record.status})`
    );
    return record;
  }

  async deleteEnquiry(id: string, actor = 'admin'): Promise<void> {
    const prev = await db.enquiries.get(id);
    if (!prev) return;
    await db.enquiries.delete(id);
    await logAudit(actor, 'delete', 'enquiry', id, `Deleted enquiry ${prev.enquiryNo} (${prev.studentName})`);
  }

  async convertEnquiryToStudent(
    enquiryId: string,
    params: { section: string; roll: string; admissionNo?: string },
    actor = 'admin'
  ): Promise<Student> {
    const enquiry = await db.enquiries.get(enquiryId);
    if (!enquiry) throw new Error('Enquiry record not found.');
    if (enquiry.status === 'converted' && enquiry.convertedStudentId) {
      throw new Error('This enquiry has already been converted to an active student.');
    }

    const normalizedRoll = normalizeRoll(params.roll);
    const existingInScope = await db.students
      .where('[academicYear+className+section]')
      .equals([enquiry.academicYear, enquiry.desiredClass, params.section])
      .toArray();
    const duplicate = existingInScope.find((s) => !s.deletedAt && normalizeRoll(s.roll) === normalizedRoll);
    if (duplicate) {
      throw new Error(
        `Roll "${normalizedRoll}" is already taken in Class ${enquiry.desiredClass}-${params.section} (${enquiry.academicYear}).`
      );
    }

    const student = buildStudentFromEnquiry({
      enquiry,
      roll: normalizedRoll,
      section: params.section,
      admissionNo: params.admissionNo,
      actor,
    });

    await db.transaction('rw', [db.students, db.enquiries, db.syncOutbox, db.auditEvents], async () => {
      await db.students.put(student);
      await db.enquiries.put({
        ...enquiry,
        status: 'converted',
        section: params.section,
        convertedStudentId: student.id,
        updatedAt: nowIso(),
      });
      await enqueueOutbox('student', student.id, 'upsert', student, student.revision);
      await logAudit(
        actor,
        'convert',
        'enquiry',
        enquiry.id,
        `Converted enquiry ${enquiry.enquiryNo} (${enquiry.studentName}) into Student Class ${student.className}-${student.section}, Roll ${student.roll}`
      );
    });
    return student;
  }

  async listAttendance(studentId?: string): Promise<AttendanceRecord[]> {
    const items = studentId
      ? await db.attendance.where('studentId').equals(studentId).toArray()
      : await db.attendance.toArray();
    return items.sort((a, b) => b.date.localeCompare(a.date));
  }

  async saveAttendance(value: AttendanceRecord, actor = 'admin'): Promise<AttendanceRecord> {
    const existing = await db.attendance
      .where('[studentId+date]')
      .equals([value.studentId, value.date])
      .first();
    const record: AttendanceRecord = {
      ...value,
      id: existing?.id ?? value.id ?? generateId(),
      updatedAt: nowIso(),
    };
    await db.attendance.put(record);
    await logAudit(actor, 'upsert', 'attendance', record.studentId, `Marked attendance ${record.status} on ${record.date}`);
    return record;
  }

  async saveAttendanceBatch(records: AttendanceRecord[], actor = 'admin'): Promise<number> {
    if (!records.length) return 0;
    const ts = nowIso();
    let count = 0;
    await db.transaction('rw', [db.attendance, db.auditEvents], async () => {
      for (const value of records) {
        const existing = await db.attendance
          .where('[studentId+date]')
          .equals([value.studentId, value.date])
          .first();
        const record: AttendanceRecord = {
          ...value,
          id: existing?.id ?? value.id ?? generateId(),
          updatedAt: ts,
        };
        await db.attendance.put(record);
        count++;
      }
      await logAudit(
        actor,
        'batch_upsert',
        'attendance',
        records[0].date,
        `Saved daily attendance for ${count} student(s) on ${records[0].date}`
      );
    });
    return count;
  }

  async buildBackupPayload(): Promise<string> {
    const [
      settings,
      students,
      subjects,
      marks,
      archives,
      alumni,
      auditEvents,
      fees,
      feeStructures,
      feeDeletionLogs,
      expenses,
      notices,
      timetable,
      hallRooms,
      localUsers,
      enquiries,
      attendance,
    ] = await Promise.all([
      this.getSettings(),
      db.students.toArray(),
      db.subjects.toArray(),
      db.marks.toArray(),
      db.archives.toArray(),
      db.alumni.toArray(),
      db.auditEvents.toArray(),
      db.fees.toArray(),
      db.feeStructures.toArray(),
      db.feeDeletionLogs.toArray(),
      db.expenses.toArray(),
      db.notices.toArray(),
      db.timetable.toArray(),
      db.hallRooms.toArray(),
      db.localUsers.toArray(),
      db.enquiries.toArray(),
      db.attendance.toArray(),
    ]);
    return JSON.stringify(
      {
        format: 'school-management-system-backup',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        exportedAt: nowIso(),
        settings,
        students,
        subjects,
        marks,
        archives,
        alumni,
        auditEvents,
        fees,
        feeStructures,
        feeDeletionLogs,
        expenses,
        notices,
        timetable,
        hallRooms,
        localUsers,
        enquiries,
        attendance,
      },
      null,
      2
    );
  }

  async createLocalSnapshot(label: string, reason: BackupRecord['reason']): Promise<BackupRecord> {
    const dataJson = await this.buildBackupPayload();
    const parsed = JSON.parse(dataJson);
    const record: BackupRecord = {
      id: generateId(),
      label,
      createdAt: nowIso(),
      reason,
      academicYear: parsed.settings?.academicYear ?? '',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      counts: {
        students: parsed.students.length,
        subjects: parsed.subjects.length,
        marks: parsed.marks.length,
        archives: parsed.archives.length,
        alumni: parsed.alumni.length,
        fees: parsed.fees?.length ?? 0,
        expenses: parsed.expenses?.length ?? 0,
      },
      dataJson,
    };
    await db.backups.put(record);
    // Keep at most 15 snapshots to prevent unbounded browser storage usage
    const all = await db.backups.orderBy('createdAt').reverse().toArray();
    if (all.length > 15) {
      await db.backups.bulkDelete(all.slice(15).map((b) => b.id));
    }
    return record;
  }

  validateBackupJson(jsonText: string): {
    valid: boolean;
    error?: string;
    summary?: {
      schoolName: string;
      academicYear: string;
      exportedAt: string;
      schemaVersion: number;
      students: number;
      subjects: number;
      marks: number;
      archives: number;
      alumni: number;
    };
    parsed?: Record<string, unknown>;
  } {
    try {
      const raw = JSON.parse(jsonText);
      const checked = BackupFileSchema.safeParse(raw);
      if (!checked.success) {
        return {
          valid: false,
          error: `Invalid backup schema: ${checked.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
        };
      }
      if (checked.data.schemaVersion > CURRENT_SCHEMA_VERSION) {
        return {
          valid: false,
          error: `Backup schema version (${checked.data.schemaVersion}) is newer than supported version (${CURRENT_SCHEMA_VERSION}).`,
        };
      }
      const s = checked.data.settings as Partial<SchoolSettings>;
      return {
        valid: true,
        summary: {
          schoolName: String(s.schoolName || s.schoolNameBn || 'Unnamed School'),
          academicYear: String(s.academicYear || '—'),
          exportedAt: checked.data.exportedAt,
          schemaVersion: checked.data.schemaVersion,
          students: checked.data.students.length,
          subjects: checked.data.subjects.length,
          marks: checked.data.marks.length,
          archives: checked.data.archives.length,
          alumni: checked.data.alumni.length,
        },
        parsed: checked.data as unknown as Record<string, unknown>,
      };
    } catch (e) {
      return {
        valid: false,
        error: `Corrupt or unreadable JSON backup: ${e instanceof Error ? e.message : String(e)}`,
      };
    }
  }

  async restoreBackupJson(jsonText: string, actor = 'admin'): Promise<void> {
    const check = this.validateBackupJson(jsonText);
    if (!check.valid || !check.parsed) {
      throw new Error(check.error || 'Invalid backup file');
    }

    // Always create a safety snapshot before replacing live data
    await this.createLocalSnapshot('Safety snapshot before restore', 'pre_restore');

    const data = check.parsed as {
      settings: SchoolSettings;
      students: Student[];
      subjects: Subject[];
      marks: MarkRecord[];
      archives: AcademicArchive[];
      alumni: AlumniRecord[];
      auditEvents: AuditEvent[];
      fees?: FeeRecord[];
      feeDeletionLogs?: FeeDeletionLog[];
      expenses?: ExpenseRecord[];
      notices?: NoticeRecord[];
      timetable?: TimetableEntry[];
      hallRooms?: HallRoomRecord[];
      localUsers?: LocalUserRecord[];
      feeStructures?: FeeStructureRecord[];
      enquiries?: EnquiryRecord[];
      attendance?: AttendanceRecord[];
    };

    await db.transaction(
      'rw',
      [
        db.settings,
        db.students,
        db.subjects,
        db.marks,
        db.archives,
        db.alumni,
        db.auditEvents,
        db.fees,
        db.feeStructures,
        db.feeDeletionLogs,
        db.expenses,
        db.notices,
        db.timetable,
        db.hallRooms,
        db.localUsers,
        db.enquiries,
        db.attendance,
      ],
      async () => {
        await db.settings.clear();
        await db.students.clear();
        await db.subjects.clear();
        await db.marks.clear();
        await db.archives.clear();
        await db.alumni.clear();
        await db.auditEvents.clear();
        await db.fees.clear();
        await db.feeStructures.clear();
        await db.feeDeletionLogs.clear();
        await db.expenses.clear();
        await db.notices.clear();
        await db.timetable.clear();
        await db.hallRooms.clear();
        await db.localUsers.clear();
        await db.enquiries.clear();
        await db.attendance.clear();

        await db.settings.put({ ...createDefaultSettings(), ...data.settings, id: 'default' });
        if (data.students?.length) await db.students.bulkPut(data.students);
        if (data.subjects?.length) await db.subjects.bulkPut(data.subjects);
        if (data.marks?.length) await db.marks.bulkPut(data.marks);
        if (data.archives?.length) await db.archives.bulkPut(data.archives);
        if (data.alumni?.length) await db.alumni.bulkPut(data.alumni);
        if (data.auditEvents?.length) await db.auditEvents.bulkPut(data.auditEvents);
        if (data.fees?.length) await db.fees.bulkPut(data.fees);
        if (data.feeStructures?.length) await db.feeStructures.bulkPut(data.feeStructures);
        if (data.feeDeletionLogs?.length) await db.feeDeletionLogs.bulkPut(data.feeDeletionLogs);
        if (data.expenses?.length) await db.expenses.bulkPut(data.expenses);
        if (data.notices?.length) await db.notices.bulkPut(data.notices);
        if (data.timetable?.length) await db.timetable.bulkPut(data.timetable);
        if (data.hallRooms?.length) await db.hallRooms.bulkPut(data.hallRooms);
        if (data.localUsers?.length) await db.localUsers.bulkPut(data.localUsers);
        if (data.enquiries?.length) await db.enquiries.bulkPut(data.enquiries);
        if (data.attendance?.length) await db.attendance.bulkPut(data.attendance);
      }
    );

    await logAudit(actor, 'restore', 'backup', 'restore', `Restored backup from ${check.summary?.exportedAt}`);
  }

  async resetAllData(actor = 'admin'): Promise<void> {
    await this.createLocalSnapshot('Safety snapshot before full reset', 'pre_reset');
    await db.transaction(
      'rw',
      [
        db.settings,
        db.students,
        db.subjects,
        db.marks,
        db.archives,
        db.alumni,
        db.syncOutbox,
        db.auditEvents,
        db.fees,
        db.feeStructures,
        db.feeDeletionLogs,
        db.expenses,
        db.notices,
        db.timetable,
        db.hallRooms,
        db.localUsers,
        db.enquiries,
        db.attendance,
      ],
      async () => {
        await db.students.clear();
        await db.subjects.clear();
        await db.marks.clear();
        await db.archives.clear();
        await db.alumni.clear();
        await db.syncOutbox.clear();
        await db.auditEvents.clear();
        await db.fees.clear();
        await db.feeStructures.clear();
        await db.feeDeletionLogs.clear();
        await db.expenses.clear();
        await db.notices.clear();
        await db.timetable.clear();
        await db.hallRooms.clear();
        await db.localUsers.clear();
        await db.enquiries.clear();
        await db.attendance.clear();
        await db.settings.put(createDefaultSettings());
      }
    );
    await logAudit(actor, 'reset', 'settings', 'default', 'Reset all school records to clean empty state');
  }

  /**
   * Atomic year-end promotion & archiving transaction.
   * If any error occurs inside the transaction, IndexedDB automatically rolls back everything!
   */
  async executeYearEndPromotion(params: {
    currentYear: string;
    nextYear: string;
    finalExamId: string;
    proposals: PromotionProposal[];
    actor?: string;
    simulateFailureForTest?: boolean;
  }): Promise<{
    archive: AcademicArchive;
    promoted: number;
    retained: number;
    passedOut: number;
    transferred: number;
  }> {
    const actor = params.actor ?? 'admin';
    if (!params.nextYear || params.nextYear === params.currentYear) {
      throw new Error('Next academic year must be different from the current academic year.');
    }

    // Create automatic pre-promotion backup snapshot first
    await this.createLocalSnapshot(`Pre-promotion (${params.currentYear} → ${params.nextYear})`, 'pre_promotion');

    const settings = await this.getSettings();
    const studentsSnapshot = await db.students.toArray();
    const subjectsSnapshot = await db.subjects.toArray();
    const marksSnapshot = await db.marks.where('academicYear').equals(params.currentYear).toArray();

    const checksum = await sha256Hex(
      JSON.stringify({
        year: params.currentYear,
        students: studentsSnapshot.length,
        subjects: subjectsSnapshot.length,
        marks: marksSnapshot.length,
      })
    );

    const archive: AcademicArchive = {
      id: `archive_${params.currentYear}_${Date.now()}`,
      academicYear: params.currentYear,
      archivedAt: nowIso(),
      archivedBy: actor,
      settingsSnapshot: structuredClone(settings),
      studentsSnapshot: structuredClone(studentsSnapshot),
      subjectsSnapshot: structuredClone(subjectsSnapshot),
      marksSnapshot: structuredClone(marksSnapshot),
      checksum,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      readOnly: true,
    };

    const proposalById = new Map(params.proposals.map((p) => [p.studentId, p]));
    let promoted = 0;
    let retained = 0;
    let passedOut = 0;
    let transferred = 0;

    await db.transaction(
      'rw',
      [db.archives, db.students, db.alumni, db.marks, db.settings, db.auditEvents, db.syncOutbox],
      async () => {
        await db.archives.put(archive);
        const ts = nowIso();

        for (const student of studentsSnapshot) {
          if (student.deletedAt || student.status !== 'active') continue;
          const prop = proposalById.get(student.id);
          if (!prop) continue;

          const historyEntry = {
            id: generateId(),
            academicYear: params.currentYear,
            className: student.className,
            section: student.section,
            roll: student.roll,
            examId: params.finalExamId,
            totalMarks: prop.totalMarks,
            gpa: prop.gpa,
            grade: prop.letterGrade,
            status: prop.resultStatus,
            meritPosition: prop.meritRank,
            action: (prop.action === 'promote'
              ? 'promoted'
              : prop.action === 'retain'
                ? 'retained'
                : prop.action) as 'promoted' | 'retained' | 'passed_out' | 'transferred',
            note: `Year transition ${params.currentYear} → ${params.nextYear}`,
            timestamp: ts,
          };

          if (prop.action === 'pass_out' || prop.action === 'transferred') {
            if (prop.action === 'pass_out') passedOut++;
            else transferred++;

            const updatedStudent: Student = {
              ...student,
              status: prop.action === 'pass_out' ? 'passed_out' : 'transferred',
              history: [...(student.history ?? []), historyEntry],
              updatedAt: ts,
              updatedBy: actor,
              revision: student.revision + 1,
            };
            await db.students.put(updatedStudent);

            const alumniRecord: AlumniRecord = {
              id: generateId(),
              studentId: student.id,
              name: student.name,
              fatherName: student.fatherName,
              motherName: student.motherName,
              outYear: params.currentYear,
              outStatus: prop.action === 'pass_out' ? 'passed_out' : 'transferred',
              lastClass: student.className,
              lastSection: student.section,
              lastRoll: student.roll,
              finalTotal: prop.totalMarks,
              finalGpa: prop.gpa,
              finalGrade: prop.letterGrade,
              history: updatedStudent.history,
              createdAt: ts,
            };
            await db.alumni.put(alumniRecord);
            await enqueueOutbox('alumni', alumniRecord.id, 'upsert', alumniRecord, 1);
          } else {
            if (prop.action === 'promote') promoted++;
            else retained++;

            const updatedStudent: Student = {
              ...student,
              academicYear: params.nextYear,
              className: prop.toClass,
              section: prop.toSection,
              roll: normalizeRoll(prop.toRoll),
              history: [...(student.history ?? []), historyEntry],
              updatedAt: ts,
              updatedBy: actor,
              revision: student.revision + 1,
            };
            await db.students.put(updatedStudent);
            await enqueueOutbox('student', updatedStudent.id, 'upsert', updatedStudent, updatedStudent.revision);
          }
        }

        if (params.simulateFailureForTest) {
          throw new Error('Simulated promotion failure for atomic rollback verification.');
        }

        // Clear only the outgoing active year marks AFTER archive & student updates succeed
        await db.marks.where('academicYear').equals(params.currentYear).delete();

        const updatedSettings: SchoolSettings = {
          ...settings,
          academicYear: params.nextYear,
          updatedAt: ts,
          updatedBy: actor,
          revision: settings.revision + 1,
        };
        await db.settings.put(updatedSettings);
        await enqueueOutbox('settings', 'default', 'upsert', updatedSettings, updatedSettings.revision);
        await enqueueOutbox('archive', archive.id, 'upsert', archive, 1);

        await logAudit(
          actor,
          'year_end_promotion',
          'promotion',
          archive.id,
          `Promoted ${promoted}, retained ${retained}, passed out ${passedOut}, transferred ${transferred} (${params.currentYear} → ${params.nextYear})`
        );
      }
    );

    return { archive, promoted, retained, passedOut, transferred };
  }
}

export const schoolRepo = new LocalIndexedDbRepository();
