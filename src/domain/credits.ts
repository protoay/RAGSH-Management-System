/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import { Language, SchoolSettings } from './types';

export const LIFETIME_COPYRIGHT_EN =
  "Copyright © Lifetime — S. L. Protoay Kumar Halder (Assistant Teacher (ICT) & System Developer, Index No: N56913462, Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.";

export const LIFETIME_COPYRIGHT_BN =
  'কপিরাইট © লাইফটাইম — এস, এল, প্রত্যয় কুমার হালদার (সহকারী শিক্ষক (আইসিটি) ও সিস্টেম ডেভেলপার, ইনডেক্স নং: N56913462, রওশন-আরা মাধ্যমিক বালিকা বিদ্যালয়, মোড়েলগঞ্জ, বাগেরহাট)। সর্বস্বত্ব সংরক্ষিত।';

export const LEGACY_GENERIC_APP_CREDITS = 'School Management System 2.1 — Offline-First PWA Edition';

export const LEGACY_CREDIT_EN_LIST = [
  LEGACY_GENERIC_APP_CREDITS,
  "Developed by S. L. Protoay Kumar Halder — Assistant Teacher (ICT) & System Developer | Index No: N56913462 | Rawsan-Ara Girls' High School, Morelganj, Bagerhat.",
];

export const LEGACY_CREDIT_BN_LIST = [
  'ডেভেলপড বাই: এস. এল. প্রত্যয় কুমার হালদার — সহকারী শিক্ষক (আইসিটি) ও সিস্টেম ডেভেলপার | ইনডেক্স নং: N56913462 | রওশন-আরা মাধ্যমিক বালিকা বিদ্যালয়, মোড়েলগঞ্জ, বাগেরহাট।',
];

export const DEFAULT_INSTITUTION_PROFILE = {
  schoolName: "Rawshan-Ara Girls' High School",
  schoolNameBn: 'রওশন-আরা মাধ্যমিক বালিকা বিদ্যালয়',
  eiin: '115036',
  address: 'Morrelganj, Bagerhat (ESTD. 1985)',
  estd: '1985',
} as const;

export const DEFAULT_DEVELOPER_CREDIT_EN =
  "Developed by S. L. Protoay Kumar Halder — Assistant Teacher (ICT) & System Developer | Index No: N56913462 | Rawshan-Ara Girls' High School (ESTD. 1985, EIIN: 115036, Morrelganj, Bagerhat).";

export const DEFAULT_DEVELOPER_CREDIT_BN =
  'ডেভেলপড বাই: এস, এল, প্রত্যয় কুমার হালদার — সহকারী শিক্ষক (আইসিটি) ও সিস্টেম ডেভেলপার | ইনডেক্স নং: N56913462 | রওশন-আরা মাধ্যমিক বালিকা বিদ্যালয় (স্থাপিত: ১৯৮৫, EIIN: ১১৫০৩৬, মোড়েলগঞ্জ, বাগেরহাট)।';

export const DEVELOPER_PROFILE = {
  indexNo: 'N56913462',
  eiin: '115036',
  estd: '1985',
  en: {
    name: 'S. L. Protoay Kumar Halder',
    role: 'Assistant Teacher (ICT) & System Developer',
    school: "Rawshan-Ara Girls' High School (ESTD. 1985, EIIN: 115036, Morrelganj, Bagerhat)",
    heading: 'Developer Credit',
    indexLabel: 'Index No',
  },
  bn: {
    name: 'এস, এল, প্রত্যয় কুমার হালদার',
    role: 'সহকারী শিক্ষক (আইসিটি) ও সিস্টেম ডেভেলপার',
    school: 'রওশন-আরা মাধ্যমিক বালিকা বিদ্যালয় (স্থাপিত: ১৯৮৫, EIIN: ১১৫০৩৬, মোড়েলগঞ্জ, বাগেরহাট)',
    heading: 'ডেভেলপার পরিচিতি',
    indexLabel: 'ইনডেক্স নং',
  },
} as const;

/**
 * Resolve the active developer credit string based on language (bn/en).
 * Never includes personal phone numbers or blood group.
 */
export function getDeveloperCredit(
  settings: Pick<SchoolSettings, 'language' | 'appCredits' | 'appCreditsBn'>,
  langOverride?: Language
): string {
  const lang = langOverride ?? settings.language ?? 'bn';
  if (lang === 'bn') {
    const customBn = (settings.appCreditsBn ?? '').trim();
    if (!customBn || LEGACY_CREDIT_BN_LIST.includes(customBn)) {
      return DEFAULT_DEVELOPER_CREDIT_BN;
    }
    return customBn;
  }
  const customEn = (settings.appCredits ?? '').trim();
  if (!customEn || LEGACY_CREDIT_EN_LIST.includes(customEn)) {
    return DEFAULT_DEVELOPER_CREDIT_EN;
  }
  return customEn;
}
