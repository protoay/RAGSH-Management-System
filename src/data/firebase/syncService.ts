import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../db';
import { PublicResultProjection, SyncOutboxItem } from '../../domain/types';
import {
  auth,
  dbFirestore,
  handleFirestoreError,
  OperationType,
} from './firebase';

function safeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export interface SyncReport {
  pushed: number;
  conflicts: number;
  failed: number;
  errors: string[];
}

/**
 * Push all pending local outbox items to Firestore under /users/{uid}/records/{recordId}.
 * Detects revision conflicts for marks, students, and archives instead of silently overwriting.
 */
export async function syncOutboxToCloud(): Promise<SyncReport> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google before syncing to the cloud.');
  }
  if (!user.emailVerified) {
    throw new Error('Your Google account email must be verified to sync records.');
  }

  const pendingItems = await db.syncOutbox
    .where('state')
    .anyOf(['pending', 'failed'])
    .toArray();

  const report: SyncReport = { pushed: 0, conflicts: 0, failed: 0, errors: [] };

  for (const item of pendingItems) {
    const recordId = safeDocId(`${item.entity}_${item.entityId}`);
    const path = `users/${user.uid}/records/${recordId}`;
    const ref = doc(dbFirestore, 'users', user.uid, 'records', recordId);

    try {
      if (item.operation === 'delete') {
        await deleteDoc(ref);
        await db.syncOutbox.update(item.id, { state: 'synced', lastError: null });
        report.pushed++;
        continue;
      }

      const snap = await getDoc(ref);
      const remoteData = snap.exists() ? (snap.data() as { revision?: number; payload?: unknown }) : null;
      const remoteRevision = remoteData?.revision ?? 0;

      // Conflict detection for high-risk academic records (marks, students, archives)
      if (
        snap.exists() &&
        remoteRevision >= item.baseRevision &&
        (item.entity === 'mark' || item.entity === 'student' || item.entity === 'archive')
      ) {
        const remoteUpdatedAt = (remoteData?.payload as { updatedAt?: string } | undefined)?.updatedAt ?? '';
        const localUpdatedAt = (item.payload as { updatedAt?: string } | undefined)?.updatedAt ?? '';
        if (remoteUpdatedAt && localUpdatedAt && remoteUpdatedAt !== localUpdatedAt && remoteRevision > item.baseRevision) {
          await db.syncOutbox.update(item.id, {
            state: 'conflict',
            lastError: `Remote revision (${remoteRevision}) is newer than local revision (${item.baseRevision}).`,
            conflictRemotePayload: remoteData?.payload,
          });
          report.conflicts++;
          continue;
        }
      }

      const payloadObj =
        item.payload && typeof item.payload === 'object'
          ? (item.payload as Record<string, unknown>)
          : { value: item.payload };

      const writePayload = {
        ownerId: user.uid,
        entity: item.entity,
        entityId: safeDocId(item.entityId),
        revision: Math.max(1, item.baseRevision),
        payload: payloadObj,
        updatedBy: (user.email || user.uid).slice(0, 128),
        createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(ref, writePayload);
      await db.syncOutbox.update(item.id, { state: 'synced', lastError: null });
      report.pushed++;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      await db.syncOutbox.update(item.id, {
        state: 'failed',
        retryCount: (item.retryCount ?? 0) + 1,
        lastError: msg,
      });
      report.failed++;
      report.errors.push(`${item.entity}/${item.entityId}: ${msg}`);
      if (msg.includes('Missing or insufficient permissions')) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    }
  }

  return report;
}

/** Force-resolve a sync conflict by pushing local or accepting remote payload. */
export async function resolveConflict(item: SyncOutboxItem, choice: 'use_local' | 'use_remote'): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required');

  const recordId = safeDocId(`${item.entity}_${item.entityId}`);
  const ref = doc(dbFirestore, 'users', user.uid, 'records', recordId);

  if (choice === 'use_local') {
    const snap = await getDoc(ref);
    const remoteRev = snap.exists() ? Number(snap.data().revision ?? 1) : 1;
    const nextRev = Math.max(item.baseRevision, remoteRev) + 1;
    await setDoc(ref, {
      ownerId: user.uid,
      entity: item.entity,
      entityId: safeDocId(item.entityId),
      revision: nextRev,
      payload: item.payload as Record<string, unknown>,
      updatedBy: (user.email || user.uid).slice(0, 128),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await db.syncOutbox.update(item.id, { state: 'synced', lastError: null, conflictRemotePayload: undefined });
  } else {
    const remote = item.conflictRemotePayload;
    if (remote && typeof remote === 'object') {
      if (item.entity === 'mark') await db.marks.put(remote as never);
      else if (item.entity === 'student') await db.students.put(remote as never);
      else if (item.entity === 'subject') await db.subjects.put(remote as never);
    }
    await db.syncOutbox.update(item.id, { state: 'synced', lastError: null, conflictRemotePayload: undefined });
  }
}

/** Publish strictly minimized, non-PII result projections to /publicResults/{id}. */
export async function publishResultsToCloud(projections: PublicResultProjection[]): Promise<number> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in with Google to publish online results.');
  let count = 0;

  for (const p of projections) {
    const docId = safeDocId(p.id);
    const ref = doc(dbFirestore, 'publicResults', docId);
    try {
      await setDoc(ref, {
        ownerId: user.uid,
        academicYear: p.academicYear.slice(0, 20),
        examId: p.examId.slice(0, 80),
        examName: p.examName.slice(0, 120),
        className: p.className.slice(0, 40),
        section: p.section.slice(0, 40),
        roll: p.roll.slice(0, 20),
        studentName: p.studentName.slice(0, 150),
        schoolName: p.schoolName.slice(0, 200),
        eiin: p.eiin.slice(0, 40),
        totalMarks: Number(p.totalMarks),
        fullMarks: Number(p.fullMarks),
        gpa: Number(p.gpa),
        letterGrade: p.letterGrade.slice(0, 10),
        status: p.status,
        position: typeof p.position === 'number' ? Math.round(p.position) : null,
        subjects: p.subjects.slice(0, 30),
        failedSubjects: p.failedSubjects.slice(0, 30),
        missingSubjects: p.missingSubjects.slice(0, 30),
        optionalBonusGp: Number(p.optionalBonusGp),
        optionalSurplusMarks: Number(p.optionalSurplusMarks),
        enabled: Boolean(p.enabled),
        releaseAt: p.releaseAt ? String(p.releaseAt).slice(0, 64) : null,
        publishedAt: String(p.publishedAt).slice(0, 64),
        updatedAt: serverTimestamp(),
      });
      count++;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `publicResults/${docId}`);
    }
  }
  return count;
}

/** Public read-only query against published projections only. */
export async function queryPublishedCloudResult(params: {
  academicYear: string;
  examId: string;
  className: string;
  section?: string;
  roll: string;
}): Promise<PublicResultProjection | null> {
  const path = 'publicResults';
  try {
    const constraints = [
      where('enabled', '==', true),
      where('academicYear', '==', params.academicYear),
      where('examId', '==', params.examId),
      where('className', '==', params.className),
      where('roll', '==', params.roll),
      limit(5),
    ];
    if (params.section) {
      constraints.push(where('section', '==', params.section));
    }
    const q = query(collection(dbFirestore, path), ...constraints);
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0].data() as PublicResultProjection;
    // Enforce releaseAt check client-side too
    if (d.releaseAt && new Date(d.releaseAt).getTime() > Date.now()) {
      return { ...d, enabled: false };
    }
    return { ...d, id: snap.docs[0].id };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
