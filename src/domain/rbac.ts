/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import { LocalUserRole } from './types';

export const ALL_ROLES: readonly LocalUserRole[] = [
  'admin',
  'teacher',
  'student',
  'accountant',
  'viewer',
] as const;

export const ROLE_META: Record<
  LocalUserRole,
  { label: string; labelBn: string; badgeCls: string }
> = {
  admin: {
    label: 'Admin',
    labelBn: 'অ্যাডমিন',
    badgeCls: 'bg-[#0E5A61]/15 text-[#0E5A61] dark:bg-[#7CD0D8]/20 dark:text-[#7CD0D8]',
  },
  teacher: {
    label: 'Teacher',
    labelBn: 'শিক্ষক',
    badgeCls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
  },
  student: {
    label: 'Student',
    labelBn: 'শিক্ষার্থী',
    badgeCls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  accountant: {
    label: 'Accountant',
    labelBn: 'হিসাবরক্ষক',
    badgeCls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  viewer: {
    label: 'Viewer',
    labelBn: 'পর্যবেক্ষক',
    badgeCls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export const ROLE_ALLOWED_ROUTES: Record<LocalUserRole, readonly string[]> = {
  admin: [
    '/',
    '/teacher-dashboard',
    '/student-dashboard',
    '/students',
    '/attendance',
    '/enquiries',
    '/subjects',
    '/marks-entry',
    '/marks-matrix',
    '/results',
    '/documents',
    '/fees',
    '/expenses',
    '/seat-map',
    '/reports',
    '/promotion',
    '/public-result',
    '/users',
    '/ai-assistant',
    '/settings',
    '/help',
  ],
  teacher: [
    '/teacher-dashboard',
    '/students',
    '/attendance',
    '/subjects',
    '/marks-entry',
    '/marks-matrix',
    '/results',
    '/documents',
    '/seat-map',
    '/reports',
    '/public-result',
    '/ai-assistant',
    '/help',
  ],
  student: [
    '/student-dashboard',
    '/public-result',
    '/help',
  ],
  accountant: [
    '/',
    '/students',
    '/fees',
    '/expenses',
    '/enquiries',
    '/reports',
    '/public-result',
    '/help',
  ],
  viewer: [
    '/',
    '/results',
    '/reports',
    '/public-result',
    '/help',
  ],
};

export function normalizeRole(input: unknown): LocalUserRole {
  const value = String(input ?? '').trim().toLowerCase();
  if (ALL_ROLES.includes(value as LocalUserRole)) {
    return value as LocalUserRole;
  }
  return 'viewer';
}

export function getDefaultRouteForRole(role: LocalUserRole): string {
  switch (role) {
    case 'admin':
      return '/';
    case 'teacher':
      return '/teacher-dashboard';
    case 'student':
      return '/student-dashboard';
    case 'accountant':
      return '/fees';
    case 'viewer':
    default:
      return '/';
  }
}

export function canAccessRoute(role: LocalUserRole, pathname: string): boolean {
  const allowed = ROLE_ALLOWED_ROUTES[role] ?? [];
  if (pathname === '/') {
    return allowed.includes('/');
  }
  return allowed.some((prefix) => {
    if (prefix === '/') return false;
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  });
}

/** Constant-time string equality check for password hash verification. */
export function safeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
