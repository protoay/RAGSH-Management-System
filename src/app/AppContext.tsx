import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  AcademicArchive,
  AlumniRecord,
  AttendanceRecord,
  AuditEvent,
  BackupRecord,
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
  SchoolSettings,
  Student,
  Subject,
  SyncOutboxItem,
  TimetableEntry,
} from '../domain/types';
import { createDefaultSettings, db } from '../data/db';
import { schoolRepo } from '../data/repositories/SchoolRepository';
import { auth, googleProvider, isFirebaseConfigured, testFirestoreConnection } from '../data/firebase/firebase';
import { syncOutboxToCloud } from '../data/firebase/syncService';
import { generateId, hashPassword, nowIso } from '../domain/utils';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { ToastContainer, ToastMessage } from '../components/Toast';

export type SyncStatus = 'offline' | 'online' | 'pending' | 'syncing' | 'synced' | 'error';

interface AppContextValue {
  ready: boolean;
  isOnline: boolean;
  settings: SchoolSettings;
  students: Student[];
  subjects: Subject[];
  allMarks: MarkRecord[];
  archives: AcademicArchive[];
  alumni: AlumniRecord[];
  outbox: SyncOutboxItem[];
  backups: BackupRecord[];
  auditEvents: AuditEvent[];
  fees: FeeRecord[];
  feeStructures: FeeStructureRecord[];
  feeDeletionLogs: FeeDeletionLog[];
  expenses: ExpenseRecord[];
  notices: NoticeRecord[];
  timetable: TimetableEntry[];
  hallRooms: HallRoomRecord[];
  localUsers: LocalUserRecord[];
  enquiries: EnquiryRecord[];
  attendance: AttendanceRecord[];
  localAuthInfo: (LocalAuthConfig & { id: string }) | null;
  needsCredentialUpdate: boolean;
  hasLocalAuth: boolean;
  localAuthenticated: boolean;
  firebaseUser: User | null;
  authReady: boolean;
  syncStatus: SyncStatus;
  activeExamId: string;
  setActiveExamId: (id: string) => void;
  refreshAll: () => Promise<void>;
  updateSettings: (next: SchoolSettings) => Promise<void>;
  setupLocalAdmin: (params: {
    schoolName: string;
    schoolNameBn: string;
    eiin: string;
    academicYear: string;
    adminName: string;
    username: string;
    password: string;
  }) => Promise<void>;
  changeLocalPassword: (newUsername: string, newPassword: string) => Promise<void>;
  loginLocal: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  signInGoogle: () => Promise<void>;
  syncNow: () => Promise<void>;
  toast: (type: ToastMessage['type'], text: string) => void;
  currentActor: string;
}

const AppContext = createContext<AppContextValue | null>(null);

export const useApp = (): AppContextValue => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};

const SESSION_KEY = 'sms_local_session_v1';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<SchoolSettings>(createDefaultSettings());
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [allMarks, setAllMarks] = useState<MarkRecord[]>([]);
  const [archives, setArchives] = useState<AcademicArchive[]>([]);
  const [alumni, setAlumni] = useState<AlumniRecord[]>([]);
  const [outbox, setOutbox] = useState<SyncOutboxItem[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [feeStructures, setFeeStructures] = useState<FeeStructureRecord[]>([]);
  const [feeDeletionLogs, setFeeDeletionLogs] = useState<FeeDeletionLog[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [hallRooms, setHallRooms] = useState<HallRoomRecord[]>([]);
  const [localUsers, setLocalUsers] = useState<LocalUserRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [localAuthInfo, setLocalAuthInfo] = useState<(LocalAuthConfig & { id: string }) | null>(null);
  const [hasLocalAuth, setHasLocalAuth] = useState(false);
  const [localAuthenticated, setLocalAuthenticated] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline');
  const [activeExamId, setActiveExamId] = useState('annual');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = generateId();
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshAll = useCallback(async () => {
    const [s, st, sub, mk, ar, al, ob, bk, la, ae, fe, fs, fdl, ex, nt, tt, hr, lu, enq, att] = await Promise.all([
      schoolRepo.getSettings(),
      schoolRepo.listStudents(),
      schoolRepo.listSubjects(),
      db.marks.toArray(),
      schoolRepo.listArchives(),
      schoolRepo.listAlumni(),
      schoolRepo.listOutbox(),
      schoolRepo.listBackups(),
      schoolRepo.getLocalAuth(),
      schoolRepo.listAuditEvents(50),
      schoolRepo.listFees(false),
      schoolRepo.listFeeStructures(),
      schoolRepo.listFeeDeletionLogs(),
      schoolRepo.listExpenses(),
      schoolRepo.listNotices(),
      schoolRepo.listTimetable(),
      schoolRepo.listHallRooms(),
      schoolRepo.listLocalUsers(),
      schoolRepo.listEnquiries(),
      schoolRepo.listAttendance(),
    ]);
    setSettings(s);
    setStudents(st);
    setSubjects(sub);
    setAllMarks(mk);
    setArchives(ar);
    setAlumni(al);
    setOutbox(ob);
    setBackups(bk);
    setLocalAuthInfo(la ?? null);
    setHasLocalAuth(Boolean(la));
    setAuditEvents(ae);
    setFees(fe);
    setFeeStructures(fs);
    setFeeDeletionLogs(fdl);
    setExpenses(ex);
    setNotices(nt);
    setTimetable(tt);
    setHallRooms(hr);
    setLocalUsers(lu);
    setEnquiries(enq);
    setAttendance(att);
    setActiveExamId((prev) => {
      if (s.exams.some((e) => e.id === prev)) return prev;
      return s.exams.find((e) => e.isFinal)?.id ?? s.exams[0]?.id ?? 'annual';
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await schoolRepo.init();
      await refreshAll();
      if (sessionStorage.getItem(SESSION_KEY) === '1') {
        setLocalAuthenticated(true);
      }
      if (mounted) setReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, [refreshAll]);

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setAuthReady(true);
      return;
    }
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const pendingCount = outbox.filter((i) => i.state === 'pending' || i.state === 'failed').length;
    const conflictCount = outbox.filter((i) => i.state === 'conflict').length;
    if (!isOnline || !firebaseUser) {
      setSyncStatus('offline');
    } else if (conflictCount > 0) {
      setSyncStatus('error');
    } else if (pendingCount > 0) {
      setSyncStatus('pending');
    } else {
      setSyncStatus('synced');
    }
  }, [isOnline, firebaseUser, outbox]);

  const updateSettings = useCallback(
    async (next: SchoolSettings) => {
      const saved = await schoolRepo.saveSettings(
        next,
        firebaseUser?.email || (localAuthenticated ? 'local-admin' : 'admin')
      );
      setSettings(saved);
      await refreshAll();
    },
    [firebaseUser, localAuthenticated, refreshAll]
  );

  const setupLocalAdmin = useCallback(
    async (params: {
      schoolName: string;
      schoolNameBn: string;
      eiin: string;
      academicYear: string;
      adminName: string;
      username: string;
      password: string;
    }) => {
      const { hash, salt } = await hashPassword(params.password);
      const ts = nowIso();
      await schoolRepo.saveLocalAuth({
        adminName: params.adminName.trim(),
        adminUsername: params.username.trim().toLowerCase(),
        passwordHash: hash,
        passwordSalt: salt,
        role: 'admin',
        isDefaultPassword: false,
        passwordChangedAt: ts,
        createdAt: ts,
        updatedAt: ts,
      });
      const current = await schoolRepo.getSettings();
      await schoolRepo.saveSettings({
        ...current,
        schoolName: params.schoolName.trim(),
        schoolNameBn: params.schoolNameBn.trim(),
        eiin: params.eiin.trim(),
        academicYear: params.academicYear.trim() || current.academicYear,
        setupCompleted: true,
      }, params.username.trim());
      sessionStorage.setItem(SESSION_KEY, '1');
      setLocalAuthenticated(true);
      await refreshAll();
      toast('success', 'Institution setup completed. Welcome!');
    },
    [refreshAll, toast]
  );

  const changeLocalPassword = useCallback(
    async (newUsername: string, newPassword: string) => {
      const existing = await schoolRepo.getLocalAuth();
      const { hash, salt } = await hashPassword(newPassword);
      const ts = nowIso();
      await schoolRepo.saveLocalAuth({
        adminName: existing?.adminName || 'Administrator',
        adminUsername: newUsername.trim().toLowerCase() || existing?.adminUsername || 'admin',
        passwordHash: hash,
        passwordSalt: salt,
        role: 'admin',
        isDefaultPassword: false,
        passwordChangedAt: ts,
        createdAt: existing?.createdAt ?? ts,
        updatedAt: ts,
      });
      await refreshAll();
      toast('success', 'Admin credentials updated successfully.');
    },
    [refreshAll, toast]
  );

  const loginLocal = useCallback(
    async (username: string, password: string): Promise<boolean> => {
      const la = await schoolRepo.getLocalAuth();
      if (!la) return false;
      const { hash } = await hashPassword(password, la.passwordSalt);
      if (username.trim().toLowerCase() === la.adminUsername && hash === la.passwordHash) {
        sessionStorage.setItem(SESSION_KEY, '1');
        setLocalAuthenticated(true);
        toast('success', 'Signed in to local workspace.');
        return true;
      }
      return false;
    },
    [toast]
  );

  const signInGoogle = useCallback(async () => {
    try {
      const res = await signInWithPopup(auth, googleProvider);
      if (res.user) {
        toast('success', `Signed in as ${res.user.email}`);
        // Also ensure settings exist smoothly for cloud users
        setLocalAuthenticated(true);
        sessionStorage.setItem(SESSION_KEY, '1');
      }
    } catch (e) {
      toast('error', `Google Sign-In failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [toast]);

  const logout = useCallback(async () => {
    sessionStorage.removeItem(SESSION_KEY);
    setLocalAuthenticated(false);
    if (firebaseUser) {
      await signOut(auth).catch(() => undefined);
    }
    toast('info', 'Logged out safely.');
  }, [firebaseUser, toast]);

  const syncNow = useCallback(async () => {
    if (!isOnline) {
      toast('warning', 'You are currently offline. Local changes remain queued.');
      return;
    }
    if (!firebaseUser) {
      toast('info', 'Sign in with Google to synchronize with Cloud Firestore.');
      return;
    }
    setSyncStatus('syncing');
    try {
      const report = await syncOutboxToCloud();
      await refreshAll();
      if (report.conflicts > 0) {
        setSyncStatus('error');
        toast('warning', `Synced ${report.pushed} item(s). ${report.conflicts} conflict(s) need review in Settings.`);
      } else if (report.failed > 0) {
        setSyncStatus('error');
        toast('error', `Synced ${report.pushed}; ${report.failed} failed. Check Settings > Sync Outbox.`);
      } else {
        setSyncStatus('synced');
        toast('success', report.pushed > 0 ? `Synced ${report.pushed} change(s) to cloud.` : 'Everything is up to date.');
      }
    } catch (e) {
      setSyncStatus('error');
      toast('error', e instanceof Error ? e.message : String(e));
    }
  }, [firebaseUser, isOnline, refreshAll, toast]);

  const currentActor = firebaseUser?.email || (localAuthenticated ? localAuthInfo?.adminUsername || 'admin' : 'guest');

  // Show warning banner if local admin credentials are still default/initial or unset (e.g., signed in via Google without setting local password)
  const needsCredentialUpdate =
    !localAuthInfo ||
    localAuthInfo.isDefaultPassword === true ||
    (!localAuthInfo.passwordChangedAt && localAuthInfo.adminUsername === 'admin');

  return (
    <AppContext.Provider
      value={{
        ready,
        isOnline,
        settings,
        students,
        subjects,
        allMarks,
        archives,
        alumni,
        outbox,
        backups,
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
        localAuthInfo,
        needsCredentialUpdate,
        hasLocalAuth,
        localAuthenticated,
        firebaseUser,
        authReady,
        syncStatus,
        activeExamId,
        setActiveExamId,
        refreshAll,
        updateSettings,
        setupLocalAdmin,
        changeLocalPassword,
        loginLocal,
        logout,
        signInGoogle,
        syncNow,
        toast,
        currentActor,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </AppContext.Provider>
  );
};
