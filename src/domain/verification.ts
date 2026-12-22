import { SchoolSettings, StudentExamResult } from './types';

export interface ReportVerificationPayload {
  v: 1;
  id: string;
  school: string;
  eiin: string;
  year: string;
  examId: string;
  exam: string;
  name: string;
  cls: string;
  sec: string;
  roll: string;
  adm?: string;
  total: number;
  full: number;
  gpa: number;
  grade: string;
  status: string;
  pos: number | null;
  ts: string;
  sig: string;
}

function fnv1aHex(input: string): string {
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0').toUpperCase();
}

function computeSignature(data: Omit<ReportVerificationPayload, 'sig'>): string {
  const canonical = [
    data.v,
    data.id,
    data.eiin,
    data.year,
    data.examId,
    data.name,
    data.cls,
    data.sec,
    data.roll,
    data.total,
    data.full,
    data.gpa.toFixed(2),
    data.grade,
    data.status,
  ].join('|');
  return `${fnv1aHex(canonical)}${fnv1aHex(canonical.split('').reverse().join(''))}`;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildVerificationId(result: StudentExamResult, settings: SchoolSettings): string {
  const clean = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${clean(settings.eiin || 'SCH')}-${clean(result.academicYear)}-${clean(result.examId)}-C${clean(result.student.className)}${clean(result.student.section)}-R${clean(result.student.roll)}`;
}

export function buildReportVerificationPayload(
  result: StudentExamResult,
  settings: SchoolSettings,
  examName: string
): ReportVerificationPayload {
  const base: Omit<ReportVerificationPayload, 'sig'> = {
    v: 1,
    id: buildVerificationId(result, settings),
    school: settings.schoolName || settings.schoolNameBn || 'School',
    eiin: settings.eiin || '',
    year: result.academicYear,
    examId: result.examId,
    exam: examName,
    name: result.student.name,
    cls: result.student.className,
    sec: result.student.section,
    roll: result.student.roll,
    adm: result.student.admissionNo || result.student.registrationNo || undefined,
    total: result.totalMarks,
    full: result.fullMarks,
    gpa: Number(result.gpa.toFixed(2)),
    grade: result.letterGrade,
    status: result.status,
    pos: result.position,
    ts: new Date().toISOString().slice(0, 10),
  };
  return { ...base, sig: computeSignature(base) };
}

/**
 * Generates a real scannable verification URL pointing to `/verify?id=...&data=...`.
 * Compatible with both History routing (Express/SPA fallback) and static hash fallback.
 */
export function buildReportVerificationUrl(
  result: StudentExamResult,
  settings: SchoolSettings,
  examName: string
): { url: string; id: string; payload: ReportVerificationPayload } {
  const payload = buildReportVerificationPayload(result, settings, examName);
  const encoded = toBase64Url(JSON.stringify(payload));
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://school-verify.local';
  const url = `${origin}/verify?id=${encodeURIComponent(payload.id)}&data=${encodeURIComponent(encoded)}`;
  return { url, id: payload.id, payload };
}

export function buildCombinedVerificationUrl(
  combined: {
    student: StudentExamResult['student'];
    academicYear: string;
    totalMarks: number;
    fullMarks: number;
    gpa: number;
    letterGrade: string;
    status: string;
    position: number | null;
  },
  settings: SchoolSettings,
  examName = 'Combined Final Result'
): { url: string; id: string; payload: ReportVerificationPayload } {
  const clean = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '');
  const id = `${clean(settings.eiin || 'SCH')}-${clean(combined.academicYear)}-COMBINED-C${clean(combined.student.className)}${clean(combined.student.section)}-R${clean(combined.student.roll)}`;
  const base: Omit<ReportVerificationPayload, 'sig'> = {
    v: 1,
    id,
    school: settings.schoolName || settings.schoolNameBn || 'School',
    eiin: settings.eiin || '',
    year: combined.academicYear,
    examId: 'combined-final',
    exam: examName,
    name: combined.student.name,
    cls: combined.student.className,
    sec: combined.student.section,
    roll: combined.student.roll,
    adm: combined.student.admissionNo || combined.student.registrationNo || undefined,
    total: Number(combined.totalMarks.toFixed(1)),
    full: combined.fullMarks,
    gpa: Number(combined.gpa.toFixed(2)),
    grade: combined.letterGrade,
    status: combined.status,
    pos: combined.position,
    ts: new Date().toISOString().slice(0, 10),
  };
  const payload: ReportVerificationPayload = { ...base, sig: computeSignature(base) };
  const encoded = toBase64Url(JSON.stringify(payload));
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://school-verify.local';
  const url = `${origin}/verify?id=${encodeURIComponent(payload.id)}&data=${encodeURIComponent(encoded)}`;
  return { url, id: payload.id, payload };
}

export function decodeReportVerificationToken(
  encoded: string | null | undefined
): { state: 'verified' | 'tampered' | 'missing'; payload: ReportVerificationPayload | null } {
  if (!encoded || !encoded.trim()) {
    return { state: 'missing', payload: null };
  }
  try {
    const parsed = JSON.parse(fromBase64Url(encoded.trim())) as ReportVerificationPayload;
    if (!parsed || parsed.v !== 1 || !parsed.sig || !parsed.name || !parsed.cls || !parsed.roll) {
      return { state: 'tampered', payload: null };
    }
    const { sig, ...rest } = parsed;
    const expected = computeSignature(rest);
    if (sig !== expected) {
      return { state: 'tampered', payload: parsed };
    }
    return { state: 'verified', payload: parsed };
  } catch {
    return { state: 'tampered', payload: null };
  }
}

/**
 * Parse verification params safely from either standard query string (?id=&data=)
 * OR hash-routing fallback (#/verify?id=&data=).
 */
export function extractVerifyParamsFromLocation(search: string, hash: string): {
  id: string;
  data: string;
} {
  const sp = new URLSearchParams(search || '');
  let id = sp.get('id') || '';
  let data = sp.get('data') || '';

  if ((!id || !data) && hash && hash.includes('?')) {
    const hashQuery = hash.slice(hash.indexOf('?'));
    const hp = new URLSearchParams(hashQuery);
    if (!id) id = hp.get('id') || '';
    if (!data) data = hp.get('data') || '';
  }
  return { id, data };
}
