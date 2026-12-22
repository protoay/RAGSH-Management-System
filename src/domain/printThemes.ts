export type ReportCardThemeId = 'classic-teal' | 'royal-navy' | 'heritage-gold' | 'minimal-mono';
export type FeeReceiptTemplateId = 'standard-receipt' | 'dual-copy' | 'modern-accent' | 'compact-thermal';
export type AnnualReportTemplateId = 'executive-teal' | 'corporate-slate' | 'emerald-ledger' | 'minimal-print';
export type SeatPlanTemplateId = 'room-grid' | 'color-banded' | 'compact-minimal' | 'bordered-formal';

export interface PrintThemePreset<T extends string = string> {
  id: T;
  nameEn: string;
  nameBn: string;
  primary: string;
  accent: string;
  softBg: string;
  headerText: string;
}

export const REPORT_CARD_THEMES: PrintThemePreset<ReportCardThemeId>[] = [
  { id: 'classic-teal', nameEn: 'Classic Teal', nameBn: 'ক্লাসিক টিল', primary: '#0A4349', accent: '#0E5A61', softBg: '#E6F1F2', headerText: '#FFFFFF' },
  { id: 'royal-navy', nameEn: 'Royal Navy', nameBn: 'রয়্যাল নেভি', primary: '#1E3A5F', accent: '#2563EB', softBg: '#EFF6FF', headerText: '#FFFFFF' },
  { id: 'heritage-gold', nameEn: 'Heritage Emerald', nameBn: 'হেরিটেজ পান্না', primary: '#14532D', accent: '#B45309', softBg: '#F0FDF4', headerText: '#FFFFFF' },
  { id: 'minimal-mono', nameEn: 'Minimal Mono', nameBn: 'মিনিমাল সাদাকালো', primary: '#18181B', accent: '#52525B', softBg: '#F4F4F5', headerText: '#FFFFFF' },
];

export const FEE_RECEIPT_TEMPLATES: PrintThemePreset<FeeReceiptTemplateId>[] = [
  { id: 'standard-receipt', nameEn: 'Standard Slip', nameBn: 'স্ট্যান্ডার্ড রসিদ', primary: '#0E5A61', accent: '#1D7A4D', softBg: '#E6F1F2', headerText: '#FFFFFF' },
  { id: 'dual-copy', nameEn: 'Dual Copy (Office + Student)', nameBn: 'ডুয়াল কপি (অফিস ও শিক্ষার্থী)', primary: '#1E3A5F', accent: '#2563EB', softBg: '#EFF6FF', headerText: '#FFFFFF' },
  { id: 'modern-accent', nameEn: 'Modern Header Band', nameBn: 'মডার্ন হেডার ব্যান্ড', primary: '#14532D', accent: '#15803D', softBg: '#F0FDF4', headerText: '#FFFFFF' },
  { id: 'compact-thermal', nameEn: 'Compact Ink-Saver', nameBn: 'কম্প্যাক্ট সাদাকালো', primary: '#18181B', accent: '#3F3F46', softBg: '#F4F4F5', headerText: '#FFFFFF' },
];

export const ANNUAL_REPORT_TEMPLATES: PrintThemePreset<AnnualReportTemplateId>[] = [
  { id: 'executive-teal', nameEn: 'Executive Teal', nameBn: 'এক্সিকিউটিভ টিল', primary: '#0E5A61', accent: '#0A4349', softBg: '#E6F1F2', headerText: '#FFFFFF' },
  { id: 'corporate-slate', nameEn: 'Corporate Slate', nameBn: 'কর্পোরেট স্লেট', primary: '#1E293B', accent: '#334155', softBg: '#F1F5F9', headerText: '#FFFFFF' },
  { id: 'emerald-ledger', nameEn: 'Emerald Ledger', nameBn: 'এমেরাল্ড লেজার', primary: '#065F46', accent: '#047857', softBg: '#ECFDF5', headerText: '#FFFFFF' },
  { id: 'minimal-print', nameEn: 'Minimal Print', nameBn: 'মিনিমাল প্রিন্ট', primary: '#18181B', accent: '#52525B', softBg: '#F4F4F5', headerText: '#FFFFFF' },
];

export const SEAT_PLAN_TEMPLATES: PrintThemePreset<SeatPlanTemplateId>[] = [
  { id: 'room-grid', nameEn: 'Classic Room Grid', nameBn: 'ক্লাসিক রুম গ্রিড', primary: '#0E5A61', accent: '#0A4349', softBg: '#E6F1F2', headerText: '#FFFFFF' },
  { id: 'color-banded', nameEn: 'Color-Banded Modern', nameBn: 'রঙিন ব্যান্ড আধুনিক', primary: '#1E3A5F', accent: '#2563EB', softBg: '#EFF6FF', headerText: '#FFFFFF' },
  { id: 'bordered-formal', nameEn: 'Bordered Formal', nameBn: 'বর্ডারযুক্ত ফরমাল', primary: '#14532D', accent: '#B45309', softBg: '#F0FDF4', headerText: '#FFFFFF' },
  { id: 'compact-minimal', nameEn: 'Compact Ink-Saver', nameBn: 'কম্প্যাক্ট সাদাকালো', primary: '#18181B', accent: '#52525B', softBg: '#F4F4F5', headerText: '#FFFFFF' },
];

export const COLOR_SWATCHES = ['#0A4349', '#1E3A5F', '#14532D', '#6D28D9', '#991B1B', '#18181B'];

export function resolveThemeColors<T extends string>(
  presets: PrintThemePreset<T>[],
  selectedId: T,
  customPrimary?: string
): PrintThemePreset<T> {
  const base = presets.find((p) => p.id === selectedId) ?? presets[0];
  if (!customPrimary || !/^#[0-9a-fA-F]{6}$/.test(customPrimary)) return base;
  return {
    ...base,
    primary: customPrimary,
    accent: customPrimary,
  };
}
