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
  LocalUserRole,
  LoginResult,
  MarkRecord,
  NoticeRecord,
  SchoolSettings,
  SessionUser,
  Student,
  Subject,
  SyncOutboxItem,
  TimetableEntry,
} from '../domain/types';
import { getDefaultRouteForRole, normalizeRole, safeEqualString } from '../domain/rbac';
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
  currentUser: SessionUser | null;
  currentRole: LocalUserRole;
  authToken: string | null;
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
  loginLocal: (username: string, password: string) => Promise<LoginResult>;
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

const SESSION_KEY = 'sms_local_session_v2';

function persistSessionUser(user: SessionUser | null) {
  if (!user) {
    sessionStorage.removeItem(SESSION_KEY);
    return;
  }
  const safeMarker: SessionUser = {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    email: user.email,
    role: normalizeRole(user.role),
    studentId: user.studentId,
    source: user.source,
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(safeMarker));
}

function readStoredSessionUser(): SessionUser | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionUser>;
    if (!parsed || typeof parsed.id !== 'string' || typeof parsed.username !== 'string') return null;
    return {
      id: parsed.id,
      username: parsed.username,
      fullName: typeof parsed.fullName === 'string' && parsed.fullName ? parsed.fullName : parsed.username,
      email: typeof parsed.email === 'string' ? parsed.email : undefined,
      role: normalizeRole(parsed.role),
      studentId: typeof parsed.studentId === 'string' ? parsed.studentId : undefined,
      source:
        parsed.source === 'local-admin' ||
        parsed.source === 'local-user' ||
        parsed.source === 'server' ||
        parsed.source === 'firebase'
          ? parsed.source
          : 'local-user',
    };
  } catch {
    return null;
  }
}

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
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  // Bearer token stays strictly in React memory — never persisted to Web Storage.
  const [authToken, setAuthToken] = useState<string | null>(null);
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
      const restored = readStoredSessionUser();
      if (restored) {
        if (restored.source === 'local-admin') {
          const la = await schoolRepo.getLocalAuth();
          if (la && mounted) {
            setCurrentUser({
              id: la.id,
              username: la.adminUsername,
              fullName: la.adminName,
              role: normalizeRole(la.role || 'admin'),
              source: 'local-admin',
            });
            setLocalAuthenticated(true);
          } else {
            persistSessionUser(null);
          }
        } else if (restored.source === 'local-user') {
          const users = await schoolRepo.listLocalUsers();
          const matched = users.find((u) => u.id === restored.id && u.active);
          if (matched && mounted) {
            const refreshedUser: SessionUser = {
              id: matched.id,
              username: matched.username,
              fullName: matched.fullName,
              email: matched.email,
              role: normalizeRole(matched.role),
              studentId: matched.studentId,
              source: 'local-user',
            };
            persistSessionUser(refreshedUser);
            setCurrentUser(refreshedUser);
            setLocalAuthenticated(true);
          } else {
            persistSessionUser(null);
          }
        } else if (restored.source === 'firebase') {
          if (mounted) {
            setCurrentUser(restored);
            setLocalAuthenticated(true);
          }
        } else {
          // Server-issued sessions require an in-memory Bearer token; ask user to re-sign in after full reload.
          persistSessionUser(null);
        }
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
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setFirebaseUser(null);
        setAuthReady(true);
        return;
      }
      const email = (user.email || '').trim().toLowerCase();
      if (email) {
        const users = await schoolRepo.listLocalUsers().catch(() => [] as LocalUserRecord[]);
        const matched = users.find((u) => (u.email || '').trim().toLowerCase() === email);
        if (matched && !matched.active) {
          await signOut(auth).catch(() => undefined);
          setFirebaseUser(null);
          setCurrentUser(null);
          setLocalAuthenticated(false);
          persistSessionUser(null);
          setAuthReady(true);
          toast('error', 'This account has been disabled by the administrator.');
          return;
        }
        const resolvedRole: LocalUserRole = matched ? normalizeRole(matched.role) : 'admin';
        const sessionUser: SessionUser = {
          id: matched?.id || user.uid,
          username: matched?.username || email.split('@')[0] || 'google-user',
          fullName: matched?.fullName || user.displayName || email || 'Google User',
          email: user.email || undefined,
          role: resolvedRole,
          studentId: matched?.studentId,
          source: 'firebase',
        };
        setCurrentUser((prev) => (prev && prev.source !== 'firebase' ? prev : sessionUser));
      }
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, [toast]);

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
        currentUser?.username || firebaseUser?.email || (localAuthenticated ? 'local-admin' : 'admin')
      );
      setSettings(saved);
      await refreshAll();
    },
    [currentUser, firebaseUser, localAuthenticated, refreshAll]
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
      const uname = params.username.trim().toLowerCase();
      const adminSession: SessionUser = {
        id: 'primary',
        username: uname,
        fullName: params.adminName.trim(),
        role: 'admin',
        source: 'local-admin',
      };
      persistSessionUser(adminSession);
      setCurrentUser(adminSession);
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
    async (username: string, password: string): Promise<LoginResult> => {
      const normalizedUsername = username.trim().toLowerCase();
      if (!normalizedUsername || !password) {
        return { ok: false, error: 'Username and password are required.' };
      }

      // 1. Check primary local administrator account (IndexedDB PBKDF2-SHA256)
      const la = await schoolRepo.getLocalAuth();
      if (la && normalizedUsername === la.adminUsername.trim().toLowerCase()) {
        const { hash } = await hashPassword(password, la.passwordSalt);
        if (safeEqualString(hash, la.passwordHash)) {
          const role: LocalUserRole = normalizeRole(la.role || 'admin');
          const sessionUser: SessionUser = {
            id: la.id,
            username: la.adminUsername,
            fullName: la.adminName,
            role,
            source: 'local-admin',
          };
          setAuthToken(null);
          persistSessionUser(sessionUser);
          setCurrentUser(sessionUser);
          setLocalAuthenticated(true);
          toast('success', 'Signed in to local workspace.');
          return {
            ok: true,
            user: sessionUser,
            role,
            redirectTo: getDefaultRouteForRole(role),
          };
        }
        return { ok: false, error: 'Invalid username or password.' };
      }

      // 2. Check role-based local users (teachers, students, accountants, viewers, admins)
      const users = await schoolRepo.listLocalUsers();
      const matched = users.find((u) => u.username.trim().toLowerCase() === normalizedUsername);
      if (matched) {
        if (!matched.active) {
          return { ok: false, error: 'This account has been disabled by the administrator.' };
        }
        const { hash } = await hashPassword(password, matched.passwordSalt);
        if (!safeEqualString(hash, matched.passwordHash)) {
          return { ok: false, error: 'Invalid username or password.' };
        }
        const ts = nowIso();
        await schoolRepo.saveLocalUser({ ...matched, lastLoginAt: ts, updatedAt: ts }, matched.username);
        const role: LocalUserRole = normalizeRole(matched.role);
        const sessionUser: SessionUser = {
          id: matched.id,
          username: matched.username,
          fullName: matched.fullName,
          email: matched.email,
          role,
          studentId: matched.studentId,
          source: 'local-user',
        };
        setAuthToken(null);
        persistSessionUser(sessionUser);
        setCurrentUser(sessionUser);
        setLocalAuthenticated(true);
        await refreshAll();
        toast('success', `Signed in as ${matched.fullName}.`);
        return {
          ok: true,
          user: sessionUser,
          role,
          redirectTo: getDefaultRouteForRole(role),
        };
      }

      // 3. Fallback to backend RBAC login endpoint when server auth is configured & online
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: normalizedUsername, password }),
        });
        const data = (await res.json().catch(() => null)) as
          | {
              token?: string;
              role?: string;
              redirectTo?: string;
              error?: string;
              user?: {
                id: string;
                username: string;
                fullName: string;
                email?: string;
                role: string;
                studentId?: string;
              };
            }
          | null;

        if (res.ok && data?.token && data?.user) {
          const role = normalizeRole(data.role || data.user.role);
          const sessionUser: SessionUser = {
            id: data.user.id,
            username: data.user.username,
            fullName: data.user.fullName,
            email: data.user.email,
            role,
            studentId: data.user.studentId,
            source: 'server',
          };
          setAuthToken(data.token);
          persistSessionUser(sessionUser);
          setCurrentUser(sessionUser);
          setLocalAuthenticated(true);
          toast('success', `Signed in as ${sessionUser.fullName}.`);
          return {
            ok: true,
            user: sessionUser,
            role,
            redirectTo: data.redirectTo || getDefaultRouteForRole(role),
          };
        }

        if (res.status === 401 || res.status === 403) {
          return { ok: false, error: data?.error || 'Invalid username or password.' };
        }
      } catch {
        // Offline or backend unreachable — fall through to generic invalid message.
      }

      return { ok: false, error: 'Invalid username or password.' };
    },
    [refreshAll, toast]
  );

  const signInGoogle = useCallback(async () => {
    try {
      const res = await signInWithPopup(auth, googleProvider);
      if (res.user) {
        const email = (res.user.email || '').trim().toLowerCase();
        const users = await schoolRepo.listLocalUsers();
        const matched = email
          ? users.find((u) => (u.email || '').trim().toLowerCase() === email)
          : undefined;
        if (matched && !matched.active) {
          await signOut(auth).catch(() => undefined);
          toast('error', 'This account has been disabled by the administrator.');
          return;
        }
        const role: LocalUserRole = matched ? normalizeRole(matched.role) : 'admin';
        const sessionUser: SessionUser = {
          id: matched?.id || res.user.uid,
          username: matched?.username || email.split('@')[0] || 'google-user',
          fullName: matched?.fullName || res.user.displayName || email || 'Google User',
          email: res.user.email || undefined,
          role,
          studentId: matched?.studentId,
          source: 'firebase',
        };
        setAuthToken(null);
        persistSessionUser(sessionUser);
        setCurrentUser(sessionUser);
        setLocalAuthenticated(true);
        toast('success', `Signed in as ${res.user.email}`);
      }
    } catch (e) {
      toast('error', `Google Sign-In failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [toast]);

  const logout = useCallback(async () => {
    persistSessionUser(null);
    setAuthToken(null);
    setCurrentUser(null);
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

  const currentRole: LocalUserRole = currentUser?.role ?? (firebaseUser ? 'admin' : 'viewer');
  const currentActor =
    currentUser?.username || firebaseUser?.email || (localAuthenticated ? localAuthInfo?.adminUsername || 'admin' : 'guest');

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
        currentUser,
        currentRole,
        authToken,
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
