import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Banknote,
  BarChart2,
  Bell,
  CalendarClock,
  ClipboardCheck,
  Clock,
  Download,
  FileSpreadsheet,
  HelpCircle,
  LayoutGrid,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { PrintZoomControls } from '../../components/PrintZoomControls';
import { getDeveloperCredit } from '../../domain/credits';
import { downloadStructuredExcelWorkbook } from '../../domain/export';
import { calculateFinanceSummary, formatCurrency } from '../../domain/finance';
import { DEFAULT_FEATURE_FLAGS, NoticeRecord, TimetableEntry } from '../../domain/types';
import { generateId, normalizeDigits, nowIso, toBanglaDigits } from '../../domain/utils';
import { schoolRepo } from '../../data/repositories/SchoolRepository';

const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];

export const DashboardPage: React.FC = () => {
  const {
    settings,
    students,
    fees,
    expenses,
    attendance,
    notices,
    timetable,
    auditEvents,
    refreshAll,
    toast,
    currentActor,
  } = useApp();
  const navigate = useNavigate();
  const lang = settings.language;
  const bn = lang === 'bn';
  const currency = settings.currencySymbol || '৳';
  const flags = { ...DEFAULT_FEATURE_FLAGS, ...(settings.featureFlags ?? {}) };

  const [quickQuery, setQuickQuery] = useState('');
  const [trendMode, setTrendMode] = useState<'by-class' | 'monthly'>('by-class');
  const [chartType, setChartType] = useState<'bar' | 'area'>('bar');
  const [trendClass, setTrendClass] = useState<string>('ALL');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [comparePrevYear, setComparePrevYear] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [pdfZoom, setPdfZoom] = useState(1);
  const [showNoticeForm, setShowNoticeForm] = useState(false);

  useEffect(() => {
    if (!showPdfModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPdfModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPdfModal]);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeCat, setNoticeCat] = useState<NoticeRecord['category']>('general');

  const [showTimetableForm, setShowTimetableForm] = useState(false);
  const [ttForm, setTtForm] = useState({
    day: 'Sunday',
    period: 1,
    time: '10:00 - 10:45',
    className: settings.classes[0] || '6',
    section: settings.sections[0] || 'A',
    subject: '',
    teacher: '',
  });

  const activeStudents = useMemo(
    () => students.filter((s) => !s.deletedAt && s.status === 'active' && s.academicYear === settings.academicYear),
    [students, settings.academicYear]
  );

  const finance = useMemo(
    () => calculateFinanceSummary(fees, expenses, settings.academicYear),
    [fees, expenses, settings.academicYear]
  );

  const classDistribution = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of settings.classes) map.set(c, 0);
    for (const s of activeStudents) {
      map.set(s.className, (map.get(s.className) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([cls, count]) => ({
      name: bn ? `শ্রেণি ${toBanglaDigits(cls)}` : `Class ${cls}`,
      count,
    }));
  }, [activeStudents, settings.classes, bn]);

  const studentClassMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of students) {
      map.set(s.id, s.className);
    }
    return map;
  }, [students]);

  const prevAcademicYear = useMemo(() => {
    const raw = normalizeDigits(settings.academicYear || '').trim();
    const rangeMatch = raw.match(/^(\d{4})\s*-\s*(\d{4})$/);
    if (rangeMatch) {
      return `${Number(rangeMatch[1]) - 1}-${Number(rangeMatch[2]) - 1}`;
    }
    const singleMatch = raw.match(/^(\d{4})$/);
    if (singleMatch) {
      return String(Number(singleMatch[1]) - 1);
    }
    return '';
  }, [settings.academicYear]);

  const hasCustomDateRange = Boolean(customStartDate || customEndDate);
  const isInvalidDateRange = Boolean(customStartDate && customEndDate && customStartDate > customEndDate);

  const shiftDateBackOneYear = (isoDate: string): string => {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
    const year = Number(isoDate.slice(0, 4)) - 1;
    const rest = isoDate.slice(4);
    if (rest === '-02-29' && !((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0)) {
      return `${year}-02-28`;
    }
    return `${year}${rest}`;
  };

  const isInDateRange = (isoDate: string | undefined, isPrevYear: boolean): boolean => {
    if (!hasCustomDateRange) return true;
    if (isInvalidDateRange) return false;
    if (!isoDate) return false;
    const d = isoDate.slice(0, 10);
    const startBound = customStartDate ? (isPrevYear ? shiftDateBackOneYear(customStartDate) : customStartDate) : '';
    const endBound = customEndDate ? (isPrevYear ? shiftDateBackOneYear(customEndDate) : customEndDate) : '';
    if (startBound && d < startBound) return false;
    if (endBound && d > endBound) return false;
    return true;
  };

  const classAttendanceFeeSeries = useMemo(() => {
    const targetClasses =
      trendClass === 'ALL' ? settings.classes : settings.classes.filter((c) => c === trendClass);

    const buildStatsForYear = (year: string, isPrevYear: boolean) => {
      const attStats = new Map<string, { attended: number; total: number }>();
      const feeStats = new Map<string, { collected: number; due: number }>();
      for (const cls of targetClasses) {
        attStats.set(cls, { attended: 0, total: 0 });
        feeStats.set(cls, { collected: 0, due: 0 });
      }
      if (!year) return { attStats, feeStats };
      for (const rec of attendance) {
        if (rec.academicYear !== year) continue;
        if (!isInDateRange(rec.date, isPrevYear)) continue;
        const cls = studentClassMap.get(rec.studentId);
        if (!cls || (trendClass !== 'ALL' && cls !== trendClass)) continue;
        const st = attStats.get(cls) ?? { attended: 0, total: 0 };
        st.total += 1;
        if (rec.status === 'present' || rec.status === 'late') st.attended += 1;
        attStats.set(cls, st);
      }
      for (const f of fees) {
        if (f.deletedAt || f.academicYear !== year) continue;
        if (!isInDateRange(f.paymentDate, isPrevYear)) continue;
        const cls = f.className || studentClassMap.get(f.studentId);
        if (!cls || (trendClass !== 'ALL' && cls !== trendClass)) continue;
        const fs = feeStats.get(cls) ?? { collected: 0, due: 0 };
        fs.collected += Number(f.amountPaid) || 0;
        fs.due += Math.max(0, (Number(f.amountDue) || 0) - (Number(f.amountPaid) || 0));
        feeStats.set(cls, fs);
      }
      return { attStats, feeStats };
    };

    const curr = buildStatsForYear(settings.academicYear, false);
    const prev = buildStatsForYear(prevAcademicYear, true);

    return targetClasses.map((cls) => {
      const a = curr.attStats.get(cls) ?? { attended: 0, total: 0 };
      const f = curr.feeStats.get(cls) ?? { collected: 0, due: 0 };
      const pa = prev.attStats.get(cls) ?? { attended: 0, total: 0 };
      const pf = prev.feeStats.get(cls) ?? { collected: 0, due: 0 };
      return {
        label: bn ? `শ্রেণি ${toBanglaDigits(cls)}` : `Class ${cls}`,
        collected: Math.round(f.collected),
        due: Math.round(f.due),
        attendanceRate: a.total > 0 ? Math.round((a.attended / a.total) * 1000) / 10 : null,
        attendedCount: a.attended,
        attendanceCount: a.total,
        prevCollected: Math.round(pf.collected),
        prevDue: Math.round(pf.due),
        prevAttendanceRate: pa.total > 0 ? Math.round((pa.attended / pa.total) * 1000) / 10 : null,
        prevAttendedCount: pa.attended,
        prevAttendanceCount: pa.total,
      };
    });
  }, [
    attendance,
    fees,
    settings.academicYear,
    prevAcademicYear,
    settings.classes,
    studentClassMap,
    trendClass,
    customStartDate,
    customEndDate,
    bn,
  ]);

  const monthlyTermSeries = useMemo(() => {
    const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthsBn = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলাই', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

    const buildBucketsForYear = (year: string, isPrevYear: boolean) => {
      const buckets = Array.from({ length: 12 }, () => ({
        collected: 0,
        due: 0,
        attended: 0,
        total: 0,
      }));
      if (!year) return buckets;
      for (const rec of attendance) {
        if (rec.academicYear !== year) continue;
        if (!isInDateRange(rec.date, isPrevYear)) continue;
        if (trendClass !== 'ALL' && studentClassMap.get(rec.studentId) !== trendClass) continue;
        const m = Number(rec.date.slice(5, 7));
        if (m >= 1 && m <= 12) {
          buckets[m - 1].total += 1;
          if (rec.status === 'present' || rec.status === 'late') buckets[m - 1].attended += 1;
        }
      }
      for (const f of fees) {
        if (f.deletedAt || f.academicYear !== year) continue;
        if (!isInDateRange(f.paymentDate, isPrevYear)) continue;
        const cls = f.className || studentClassMap.get(f.studentId);
        if (trendClass !== 'ALL' && cls !== trendClass) continue;
        const dateStr = f.paymentDate || '';
        const m = Number(dateStr.slice(5, 7));
        if (m >= 1 && m <= 12) {
          buckets[m - 1].collected += Number(f.amountPaid) || 0;
          buckets[m - 1].due += Math.max(0, (Number(f.amountDue) || 0) - (Number(f.amountPaid) || 0));
        }
      }
      return buckets;
    };

    const curr = buildBucketsForYear(settings.academicYear, false);
    const prev = buildBucketsForYear(prevAcademicYear, true);

    return curr.map((b, idx) => {
      const p = prev[idx];
      return {
        label: bn ? monthsBn[idx] : monthsEn[idx],
        collected: Math.round(b.collected),
        due: Math.round(b.due),
        attendanceRate: b.total > 0 ? Math.round((b.attended / b.total) * 1000) / 10 : null,
        attendedCount: b.attended,
        attendanceCount: b.total,
        prevCollected: Math.round(p.collected),
        prevDue: Math.round(p.due),
        prevAttendanceRate: p.total > 0 ? Math.round((p.attended / p.total) * 1000) / 10 : null,
        prevAttendedCount: p.attended,
        prevAttendanceCount: p.total,
      };
    });
  }, [
    attendance,
    fees,
    settings.academicYear,
    prevAcademicYear,
    studentClassMap,
    trendClass,
    customStartDate,
    customEndDate,
    bn,
  ]);

  const activeTermSeries = trendMode === 'by-class' ? classAttendanceFeeSeries : monthlyTermSeries;
  const hasPrevYearTrendData = activeTermSeries.some(
    (d) => d.prevCollected > 0 || d.prevDue > 0 || d.prevAttendanceCount > 0
  );
  const hasTrendData =
    activeTermSeries.some((d) => d.collected > 0 || d.due > 0 || d.attendanceCount > 0) ||
    (comparePrevYear && hasPrevYearTrendData);

  const trendTotals = useMemo(() => {
    const collected = activeTermSeries.reduce((s, d) => s + d.collected, 0);
    const due = activeTermSeries.reduce((s, d) => s + d.due, 0);
    const attended = activeTermSeries.reduce((s, d) => s + d.attendedCount, 0);
    const totalRecords = activeTermSeries.reduce((s, d) => s + d.attendanceCount, 0);
    const rate = totalRecords > 0 ? Math.round((attended / totalRecords) * 1000) / 10 : null;
    const prevCollected = activeTermSeries.reduce((s, d) => s + d.prevCollected, 0);
    const prevDue = activeTermSeries.reduce((s, d) => s + d.prevDue, 0);
    const prevAttended = activeTermSeries.reduce((s, d) => s + d.prevAttendedCount, 0);
    const prevTotalRecords = activeTermSeries.reduce((s, d) => s + d.prevAttendanceCount, 0);
    const prevRate = prevTotalRecords > 0 ? Math.round((prevAttended / prevTotalRecords) * 1000) / 10 : null;
    return {
      collected,
      due,
      attended,
      totalRecords,
      rate,
      prevCollected,
      prevDue,
      prevAttended,
      prevTotalRecords,
      prevRate,
    };
  }, [activeTermSeries]);

  const filteredActiveStudentCount = useMemo(
    () =>
      trendClass === 'ALL'
        ? activeStudents.length
        : activeStudents.filter((s) => s.className === trendClass).length,
    [activeStudents, trendClass]
  );

  const prevFilteredActiveStudentCount = useMemo(() => {
    if (!prevAcademicYear) return 0;
    return students.filter(
      (s) =>
        !s.deletedAt &&
        s.status === 'active' &&
        s.academicYear === prevAcademicYear &&
        (trendClass === 'ALL' || s.className === trendClass)
    ).length;
  }, [students, prevAcademicYear, trendClass]);

  const chartSummaryKpis = useMemo(() => {
    const calcDailyAttendance = (year: string, isPrevYear: boolean) => {
      const byDate = new Map<string, { attended: number; total: number }>();
      if (!year) return { recordedDays: 0, avgPct: null as number | null };
      for (const rec of attendance) {
        if (rec.academicYear !== year) continue;
        if (!isInDateRange(rec.date, isPrevYear)) continue;
        if (trendClass !== 'ALL' && studentClassMap.get(rec.studentId) !== trendClass) continue;
        if (!rec.date) continue;
        const entry = byDate.get(rec.date) ?? { attended: 0, total: 0 };
        entry.total += 1;
        if (rec.status === 'present' || rec.status === 'late') entry.attended += 1;
        byDate.set(rec.date, entry);
      }
      const recordedDays = byDate.size;
      if (recordedDays === 0) return { recordedDays: 0, avgPct: null as number | null };
      let sumPct = 0;
      for (const entry of byDate.values()) {
        if (entry.total > 0) sumPct += (entry.attended / entry.total) * 100;
      }
      return { recordedDays, avgPct: Math.round((sumPct / recordedDays) * 10) / 10 };
    };

    const currAtt = calcDailyAttendance(settings.academicYear, false);
    const prevAtt = calcDailyAttendance(prevAcademicYear, true);

    const now = new Date();
    const currMonthNum = String(now.getMonth() + 1).padStart(2, '0');
    const currentMonthKey = `${now.getFullYear()}-${currMonthNum}`;
    const prevYearMonthKey = `${now.getFullYear() - 1}-${currMonthNum}`;
    const monthNamesEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthNamesBn = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলাই', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
    const currentMonthLabel = bn
      ? `${monthNamesBn[now.getMonth()]} ${toBanglaDigits(now.getFullYear())}`
      : `${monthNamesEn[now.getMonth()]} ${now.getFullYear()}`;

    let monthlyFeeTotal = 0;
    let monthlyReceiptCount = 0;
    let prevMonthlyFeeTotal = 0;
    let prevMonthlyReceiptCount = 0;
    for (const f of fees) {
      if (f.deletedAt) continue;
      const cls = f.className || studentClassMap.get(f.studentId);
      if (trendClass !== 'ALL' && cls !== trendClass) continue;
      if (hasCustomDateRange) {
        if (f.academicYear === settings.academicYear && isInDateRange(f.paymentDate, false)) {
          monthlyFeeTotal += Number(f.amountPaid) || 0;
          monthlyReceiptCount += 1;
        }
        if (prevAcademicYear && f.academicYear === prevAcademicYear && isInDateRange(f.paymentDate, true)) {
          prevMonthlyFeeTotal += Number(f.amountPaid) || 0;
          prevMonthlyReceiptCount += 1;
        }
      } else {
        if (f.academicYear === settings.academicYear && f.paymentDate && f.paymentDate.startsWith(currentMonthKey)) {
          monthlyFeeTotal += Number(f.amountPaid) || 0;
          monthlyReceiptCount += 1;
        }
        if (
          prevAcademicYear &&
          f.academicYear === prevAcademicYear &&
          f.paymentDate &&
          (f.paymentDate.startsWith(prevYearMonthKey) || f.paymentDate.slice(5, 7) === currMonthNum)
        ) {
          prevMonthlyFeeTotal += Number(f.amountPaid) || 0;
          prevMonthlyReceiptCount += 1;
        }
      }
    }

    return {
      recordedDays: currAtt.recordedDays,
      avgDailyAttendancePct: currAtt.avgPct,
      prevRecordedDays: prevAtt.recordedDays,
      prevAvgDailyAttendancePct: prevAtt.avgPct,
      monthlyFeeTotal: Math.round(monthlyFeeTotal),
      monthlyReceiptCount,
      prevMonthlyFeeTotal: Math.round(prevMonthlyFeeTotal),
      prevMonthlyReceiptCount,
      currentMonthLabel,
    };
  }, [
    attendance,
    fees,
    settings.academicYear,
    prevAcademicYear,
    studentClassMap,
    trendClass,
    customStartDate,
    customEndDate,
    hasCustomDateRange,
    bn,
  ]);

  const searchResults = useMemo(() => {
    const q = normalizeDigits(quickQuery.trim()).toLowerCase();
    if (!q) return { students: [], receipts: [] };
    const matchedStudents = activeStudents
      .filter(
        (s) =>
          normalizeDigits(s.roll).toLowerCase().includes(q) ||
          normalizeDigits(s.admissionNo || '').toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          normalizeDigits(s.registrationNo || '').toLowerCase().includes(q)
      )
      .slice(0, 5);
    const matchedReceipts = fees
      .filter(
        (f) =>
          !f.deletedAt &&
          (normalizeDigits(f.receiptNo).toLowerCase().includes(q) ||
            normalizeDigits(f.roll).toLowerCase().includes(q) ||
            f.studentName.toLowerCase().includes(q))
      )
      .slice(0, 5);
    return { students: matchedStudents, receipts: matchedReceipts };
  }, [quickQuery, activeStudents, fees]);

  const fmtMoney = (n: number) => formatCurrency(n, currency, bn);
  const fmtNum = (n: number | string) => (bn ? toBanglaDigits(String(n)) : String(n));

  const schoolDisplayName = bn
    ? settings.schoolNameBn || settings.schoolName
    : settings.schoolName;
  const scopeLabel =
    trendClass === 'ALL'
      ? bn
        ? 'সকল শ্রেণি'
        : 'All Classes'
      : bn
        ? `শ্রেণি ${toBanglaDigits(trendClass)}`
        : `Class ${trendClass}`;
  const modeLabel =
    trendMode === 'by-class'
      ? bn
        ? 'শ্রেণিভিত্তিক'
        : 'By Class'
      : bn
        ? 'মাসিক ধারা'
        : 'Term Trend';
  const dateRangeLabel = hasCustomDateRange
    ? `${customStartDate || '…'} → ${customEndDate || '…'}`
    : '';
  const developerCredit = getDeveloperCredit(settings, lang);

  const handleExportDashboardExcel = () => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const safeScope = trendClass === 'ALL' ? 'all-classes' : `class-${trendClass}`;
      const filename = `dashboard-summary-${settings.academicYear}-${safeScope}-${trendMode}-${today}.xls`;
      const title = bn
        ? `${schoolDisplayName} — ড্যাশবোর্ড পরিসংখ্যান ও উপস্থিতি সারাংশ`
        : `${schoolDisplayName} — Dashboard Statistics & Attendance Summary`;
      const meta = [
        bn
          ? `শিক্ষাবর্ষ: ${toBanglaDigits(settings.academicYear)} | শ্রেণি ফিল্টার: ${scopeLabel} | ভিউ: ${modeLabel}${dateRangeLabel ? ` | তারিখ সীমা: ${dateRangeLabel}` : ''}`
          : `Academic Year: ${settings.academicYear} | Grade Filter: ${scopeLabel} | View: ${modeLabel}${dateRangeLabel ? ` | Date Range: ${dateRangeLabel}` : ''}`,
        bn
          ? `EIIN: ${settings.eiin || '—'} | ঠিকানা: ${settings.address || '—'} | তারিখ: ${today}`
          : `EIIN: ${settings.eiin || '—'} | Address: ${settings.address || '—'} | Generated: ${today}`,
      ];

      const kpiSection = {
        heading: bn ? 'প্রধান পরিসংখ্যান সারাংশ' : 'Key Statistics Summary',
        headers: [bn ? 'সূচক' : 'Metric', bn ? 'মান' : 'Value'],
        rows: [
          [
            bn ? `সক্রিয় শিক্ষার্থী (${scopeLabel})` : `Active Students (${scopeLabel})`,
            filteredActiveStudentCount,
          ],
          [
            bn ? `আদায়কৃত ফি — মোট প্রতিষ্ঠান (${currency})` : `Institution Collected Fees (${currency})`,
            Math.round(finance.collectedFees),
          ],
          [
            bn ? `বকেয়া ফি — মোট প্রতিষ্ঠান (${currency})` : `Institution Pending Dues (${currency})`,
            Math.round(finance.pendingDues),
          ],
          [
            bn ? `মোট ব্যয় (${currency})` : `Total Expenses (${currency})`,
            Math.round(finance.totalExpenses),
          ],
          [
            bn ? `হাতে নগদ (${currency})` : `Cash-in-Hand (${currency})`,
            Math.round(finance.cashInHand),
          ],
          [
            bn ? `ফিল্টারকৃত উপস্থিতির হার (%)` : `Filtered Attendance Rate (%)`,
            trendTotals.rate !== null ? `${trendTotals.rate.toFixed(1)}%` : '—',
          ],
          [
            bn ? 'মোট হাজিরা এন্ট্রি' : 'Total Attendance Records',
            trendTotals.totalRecords,
          ],
        ],
      };

      const currYearDisp = bn ? toBanglaDigits(settings.academicYear) : settings.academicYear;
      const prevYearDisp = prevAcademicYear ? (bn ? toBanglaDigits(prevAcademicYear) : prevAcademicYear) : '';
      const includeYoY = comparePrevYear && Boolean(prevAcademicYear);

      const trendSection = {
        heading: bn
          ? `উপস্থিতি ও ফি আদায় প্রবণতা (${modeLabel} • ${scopeLabel}${includeYoY ? ` • তুলনা বনাম ${prevYearDisp}` : ''})`
          : `Attendance & Fee Collection Breakdown (${modeLabel} • ${scopeLabel}${includeYoY ? ` • vs ${prevAcademicYear}` : ''})`,
        headers: [
          trendMode === 'by-class' ? (bn ? 'শ্রেণি' : 'Class') : bn ? 'মাস' : 'Month',
          bn ? `ফি আদায় ${currYearDisp} (${currency})` : `Collected ${settings.academicYear} (${currency})`,
          ...(includeYoY
            ? [bn ? `ফি আদায় ${prevYearDisp} (${currency})` : `Collected ${prevAcademicYear} (${currency})`]
            : []),
          bn ? `বকেয়া ফি (${currency})` : `Pending Dues (${currency})`,
          bn ? `উপস্থিতির হার ${currYearDisp} (%)` : `Attendance ${settings.academicYear} (%)`,
          ...(includeYoY
            ? [bn ? `উপস্থিতির হার ${prevYearDisp} (%)` : `Attendance ${prevAcademicYear} (%)`]
            : []),
          bn ? 'উপস্থিত / দেরি' : 'Attended / Late',
          bn ? 'মোট হাজিরা রেকর্ড' : 'Total Attendance Records',
        ],
        rows: activeTermSeries.map((row) => [
          row.label,
          row.collected,
          ...(includeYoY ? [row.prevCollected] : []),
          row.due,
          row.attendanceRate !== null ? row.attendanceRate.toFixed(1) : '—',
          ...(includeYoY ? [row.prevAttendanceRate !== null ? row.prevAttendanceRate.toFixed(1) : '—'] : []),
          row.attendedCount,
          row.attendanceCount,
        ]),
        footerRow: [
          bn ? 'মোট / গড়' : 'Total / Overall',
          trendTotals.collected,
          ...(includeYoY ? [trendTotals.prevCollected] : []),
          trendTotals.due,
          trendTotals.rate !== null ? trendTotals.rate.toFixed(1) : '—',
          ...(includeYoY ? [trendTotals.prevRate !== null ? trendTotals.prevRate.toFixed(1) : '—'] : []),
          trendTotals.attended,
          trendTotals.totalRecords,
        ],
      };

      downloadStructuredExcelWorkbook(filename, title, meta, [kpiSection, trendSection], developerCredit);
      toast(
        'success',
        bn ? 'ড্যাশবোর্ড এক্সেল (.xls) সারাংশ ডাউনলোড হয়েছে।' : 'Dashboard Excel (.xls) summary downloaded.'
      );
    } catch (e) {
      toast('error', e instanceof Error ? e.message : String(e));
    }
  };

  const handleQuickBackup = async () => {
    try {
      await schoolRepo.createLocalSnapshot(`Quick backup (${settings.academicYear})`, 'manual');
      const payload = await schoolRepo.buildBackupPayload();
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `school-backup-${settings.academicYear}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      await refreshAll();
      toast('success', bn ? 'ব্যাকআপ ফাইল ডাউনলোড হয়েছে ও স্ন্যাপশট সংরক্ষিত।' : 'Backup JSON downloaded and snapshot saved.');
    } catch (e) {
      toast('error', e instanceof Error ? e.message : String(e));
    }
  };

  const handleAddNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim()) return;
    await schoolRepo.saveNotice(
      {
        id: generateId(),
        title: noticeTitle.trim(),
        body: noticeBody.trim(),
        date: new Date().toISOString().slice(0, 10),
        category: noticeCat,
        createdAt: nowIso(),
      },
      currentActor
    );
    setNoticeTitle('');
    setNoticeBody('');
    setShowNoticeForm(false);
    await refreshAll();
    toast('success', bn ? 'নোটিশ প্রকাশিত হয়েছে।' : 'Notice published.');
  };

  const handleDeleteNotice = async (id: string) => {
    await schoolRepo.deleteNotice(id, currentActor);
    await refreshAll();
  };

  const handleAddTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ttForm.subject.trim()) return;
    const entry: TimetableEntry = {
      id: generateId(),
      day: ttForm.day,
      period: Number(ttForm.period) || 1,
      time: ttForm.time.trim(),
      className: ttForm.className,
      section: ttForm.section,
      subject: ttForm.subject.trim(),
      teacher: ttForm.teacher.trim(),
    };
    await schoolRepo.saveTimetableEntry(entry, currentActor);
    setTtForm((p) => ({ ...p, subject: '', teacher: '' }));
    setShowTimetableForm(false);
    await refreshAll();
    toast('success', bn ? 'ক্লাস রুটিন সংরক্ষিত।' : 'Timetable entry saved.');
  };

  const handleDeleteTimetable = async (id: string) => {
    await schoolRepo.deleteTimetableEntry(id, currentActor);
    await refreshAll();
  };

  const quickActions = [
    {
      label: bn ? 'নতুন ভর্তি' : 'New Admission',
      icon: UserPlus,
      to: '/students?new=1',
      tone: 'text-[#0E5A61] dark:text-[#7CD0D8] bg-[#0E5A61]/10',
    },
    {
      label: bn ? 'হাজিরা শিট' : 'Attendance',
      icon: ClipboardCheck,
      to: '/documents?tab=monthly-attendance',
      tone: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10',
    },
    ...(flags.feesEnabled
      ? [
          {
            label: bn ? 'ফি আদায়' : 'Collect Fee',
            icon: Banknote,
            to: '/fees?new=1',
            tone: 'text-amber-700 dark:text-amber-300 bg-amber-500/10',
          },
        ]
      : []),
    ...(flags.seatMapEnabled
      ? [
          {
            label: bn ? 'সিট ম্যাপ' : 'Seat Map',
            icon: LayoutGrid,
            to: '/seat-map',
            tone: 'text-sky-700 dark:text-sky-300 bg-sky-500/10',
          },
        ]
      : []),
    {
      label: bn ? 'ফলাফল ও রিপোর্ট' : 'Reports',
      icon: FileSpreadsheet,
      to: '/results',
      tone: 'text-indigo-700 dark:text-indigo-300 bg-indigo-500/10',
    },
    {
      label: bn ? 'ব্যাকআপ নিন' : 'Backup',
      icon: Download,
      onClick: handleQuickBackup,
      tone: 'text-teal-700 dark:text-teal-300 bg-teal-500/10',
    },
    {
      label: bn ? 'সহায়তা' : 'Help',
      icon: HelpCircle,
      to: '/help',
      tone: 'text-[#526B73] dark:text-[#99B0B8] bg-[#526B73]/10',
    },
  ];

  const kpiCards = [
    {
      label: bn ? 'সক্রিয় শিক্ষার্থী' : 'Active Students',
      value: fmtNum(activeStudents.length),
      sub: bn ? `শিক্ষাবর্ষ ${toBanglaDigits(settings.academicYear)}` : `Year ${settings.academicYear}`,
      icon: Users,
      accent: 'text-[#0E5A61] dark:text-[#7CD0D8]',
      to: '/students',
    },
    {
      label: bn ? 'আদায়কৃত ফি' : 'Collected Fees',
      value: fmtMoney(finance.collectedFees),
      sub: bn ? `${toBanglaDigits(fees.length)}টি রসিদ` : `${fees.length} receipt(s)`,
      icon: TrendingUp,
      accent: 'text-emerald-700 dark:text-emerald-400',
      to: flags.feesEnabled ? '/fees' : undefined,
    },
    {
      label: bn ? 'বকেয়া ফি' : 'Pending Dues',
      value: fmtMoney(finance.pendingDues),
      sub: bn ? `${toBanglaDigits(finance.topDues.length)} জন শিক্ষার্থী` : `${finance.topDues.length} student(s)`,
      icon: Clock,
      accent: 'text-amber-700 dark:text-amber-400',
      to: flags.feesEnabled ? '/fees' : undefined,
    },
    {
      label: bn ? 'মোট ব্যয়' : 'Expenses',
      value: fmtMoney(finance.totalExpenses),
      sub: bn ? `${toBanglaDigits(expenses.length)}টি ভাউচার` : `${expenses.length} voucher(s)`,
      icon: TrendingDown,
      accent: 'text-rose-700 dark:text-rose-400',
      to: flags.expensesEnabled ? '/expenses' : undefined,
    },
    {
      label: bn ? 'হাতে নগদ' : 'Cash-in-Hand',
      value: fmtMoney(finance.cashInHand),
      sub: bn ? 'আদায় − ব্যয়' : 'Collected − Expenses',
      icon: Wallet,
      accent: finance.cashInHand >= 0 ? 'text-sky-700 dark:text-sky-400' : 'text-rose-700 dark:text-rose-400',
      to: flags.expensesEnabled ? '/expenses' : undefined,
    },
  ];

  const hasSearchHits = searchResults.students.length > 0 || searchResults.receipts.length > 0;

  return (
    <>
    <div className={`${showPdfModal ? 'no-print ' : ''}grid grid-cols-1 xl:grid-cols-[1fr_220px] gap-5 items-start`}>
      {/* Main Column */}
      <div className="space-y-5 min-w-0">
        {/* Top Quick Search */}
        <div className="relative bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-3">
          <div className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-[#526B73] shrink-0" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder={
                bn
                  ? 'দ্রুত খুঁজুন: রোল, ভর্তি নম্বর, শিক্ষার্থীর নাম বা ফি রসিদ নম্বর…'
                  : 'Quick search by roll, admission no, student name, or fee receipt no…'
              }
              className="w-full bg-transparent text-sm outline-none placeholder:text-[#526B73]/70"
            />
            {quickQuery && (
              <button
                onClick={() => setQuickQuery('')}
                className="text-xs text-[#526B73] hover:text-[#16313A] dark:hover:text-white px-2"
              >
                {bn ? 'মুছুন' : 'Clear'}
              </button>
            )}
          </div>
          {quickQuery.trim() && (
            <div className="mt-2 pt-2 border-t border-[#D4DEE1] dark:border-[#274049] space-y-2">
              {!hasSearchHits ? (
                <p className="text-xs text-[#526B73] py-1">
                  {bn ? 'কোনো মিল পাওয়া যায়নি।' : 'No matching student or receipt found.'}
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {searchResults.students.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[#526B73] uppercase mb-1">
                        {bn ? 'শিক্ষার্থী' : 'Students'}
                      </p>
                      <div className="space-y-1">
                        {searchResults.students.map((st) => (
                          <button
                            key={st.id}
                            onClick={() => {
                              setQuickQuery('');
                              navigate(`/students?view=${st.id}`);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] flex items-center justify-between text-xs"
                          >
                            <span className="font-medium truncate">{st.name}</span>
                            <span className="font-mono text-[#526B73] shrink-0 ml-2">
                              {st.className}-{st.section} #{st.roll}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {searchResults.receipts.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[#526B73] uppercase mb-1">
                        {bn ? 'ফি রসিদ' : 'Fee Receipts'}
                      </p>
                      <div className="space-y-1">
                        {searchResults.receipts.map((f) => (
                          <button
                            key={f.id}
                            onClick={() => {
                              setQuickQuery('');
                              navigate(`/fees?receipt=${encodeURIComponent(f.receiptNo)}`);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] flex items-center justify-between text-xs"
                          >
                            <span className="font-medium truncate">
                              {f.receiptNo} · {f.studentName}
                            </span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-400 shrink-0 ml-2">
                              {fmtMoney(f.amountPaid)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 5 Real-Data KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            const inner = (
              <div className="h-full bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 hover:border-[#0E5A61]/50 transition">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#526B73] dark:text-[#99B0B8] truncate">{card.label}</span>
                  <Icon className={`w-4 h-4 shrink-0 ${card.accent}`} />
                </div>
                <div className={`mt-2 text-xl font-bold font-mono tabular-nums truncate ${card.accent}`}>
                  {card.value}
                </div>
                <p className="mt-1 text-[11px] text-[#526B73] dark:text-[#99B0B8] truncate">{card.sub}</p>
              </div>
            );
            return card.to ? (
              <Link key={card.label} to={card.to} className="block min-w-0">
                {inner}
              </Link>
            ) : (
              <div key={card.label} className="min-w-0">
                {inner}
              </div>
            );
          })}
        </div>

        {/* Class-wise Filter Dropdown & Export Controls above Recharts Dashboard Card */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <label
              htmlFor="dashboard-grade-filter"
              className="text-xs font-medium text-[#526B73] dark:text-[#99B0B8]"
            >
              {bn ? 'শ্রেণি অনুযায়ী চার্ট ফিল্টার করুন' : 'Filter chart by grade / class'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A] overflow-hidden text-xs"
                role="group"
                aria-label={bn ? 'চার্টের ধরন নির্বাচন' : 'Switch chart view'}
              >
                <button
                  type="button"
                  onClick={() => setChartType('bar')}
                  aria-pressed={chartType === 'bar'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-medium transition ${
                    chartType === 'bar'
                      ? 'bg-[#0E5A61] text-white'
                      : 'text-[#526B73] dark:text-[#99B0B8] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
                  }`}
                  title={bn ? 'বার চার্ট ভিউ' : 'Bar chart view'}
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  {bn ? 'বার' : 'Bar'}
                </button>
                <button
                  type="button"
                  onClick={() => setChartType('area')}
                  aria-pressed={chartType === 'area'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-medium transition ${
                    chartType === 'area'
                      ? 'bg-[#0E5A61] text-white'
                      : 'text-[#526B73] dark:text-[#99B0B8] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
                  }`}
                  title={bn ? 'এরিয়া চার্ট ভিউ' : 'Area chart view'}
                >
                  <Activity className="w-3.5 h-3.5" />
                  {bn ? 'এরিয়া' : 'Area'}
                </button>
              </div>
              {prevAcademicYear && (
                <button
                  type="button"
                  onClick={() => setComparePrevYear((v) => !v)}
                  aria-pressed={comparePrevYear}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    comparePrevYear
                      ? 'border-[#0E5A61] bg-[#0E5A61] text-white'
                      : 'border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A] text-[#526B73] dark:text-[#99B0B8] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
                  }`}
                  title={
                    bn
                      ? `পূর্ববর্তী শিক্ষাবর্ষ (${toBanglaDigits(prevAcademicYear)}) এর সাথে তুলনা করুন`
                      : `Compare with previous academic year (${prevAcademicYear})`
                  }
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  {bn
                    ? `বনাম ${toBanglaDigits(prevAcademicYear)}`
                    : `vs ${prevAcademicYear}`}
                </button>
              )}
              <select
                id="dashboard-grade-filter"
                value={trendClass}
                onChange={(e) => setTrendClass(e.target.value)}
                className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A] px-3 py-1.5 text-xs font-medium text-[#16313A] dark:text-[#E6F1F3] focus:outline-none focus:ring-2 focus:ring-[#0E5A61]/30"
                aria-label={bn ? 'শ্রেণি নির্বাচন' : 'Filter by class'}
              >
                <option value="ALL">{bn ? 'সকল শ্রেণি' : 'All Classes'}</option>
                {settings.classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {bn ? `শ্রেণি ${toBanglaDigits(cls)}` : `Class ${cls}`}
                  </option>
                ))}
              </select>
              {trendClass !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setTrendClass('ALL')}
                  className="text-xs text-[#0E5A61] dark:text-[#7CD0D8] hover:underline font-medium"
                >
                  {bn ? 'সব দেখান' : 'Reset'}
                </button>
              )}
              <span className="hidden sm:inline-block h-4 w-px bg-[#D4DEE1] dark:bg-[#274049]" aria-hidden="true" />
              <button
                type="button"
                onClick={handleExportDashboardExcel}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A] hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 transition"
                title={bn ? 'এক্সেল (.xls) হিসেবে ডাউনলোড করুন' : 'Export current summary as Excel (.xls)'}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {bn ? 'এক্সেল' : 'Excel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPdfZoom(1);
                  setShowPdfModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E5A61] hover:bg-[#0A4349] text-white px-2.5 py-1.5 text-xs font-medium transition"
                title={bn ? 'পিডিএফ সারাংশ প্রিভিউ ও প্রিন্ট' : 'Preview & export PDF summary'}
              >
                <Printer className="w-3.5 h-3.5" />
                {bn ? 'পিডিএফ' : 'PDF'}
              </button>
            </div>
          </div>

          {/* Custom Date Range Picker Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#526B73] dark:text-[#99B0B8]">
                {bn ? 'কাস্টম তারিখ সীমা:' : 'Custom Date Range:'}
              </span>
              <label className="inline-flex items-center gap-1.5 text-[#526B73] dark:text-[#99B0B8]">
                <span className="text-[11px]">{bn ? 'শুরু' : 'From'}</span>
                <input
                  type="date"
                  value={customStartDate}
                  max={customEndDate || undefined}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1 text-xs text-[#16313A] dark:text-[#E6F1F3] focus:outline-none focus:ring-2 focus:ring-[#0E5A61]/30"
                  aria-label={bn ? 'শুরুর তারিখ' : 'Start date'}
                />
              </label>
              <span className="text-[#526B73]" aria-hidden="true">→</span>
              <label className="inline-flex items-center gap-1.5 text-[#526B73] dark:text-[#99B0B8]">
                <span className="text-[11px]">{bn ? 'শেষ' : 'To'}</span>
                <input
                  type="date"
                  value={customEndDate}
                  min={customStartDate || undefined}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1 text-xs text-[#16313A] dark:text-[#E6F1F3] focus:outline-none focus:ring-2 focus:ring-[#0E5A61]/30"
                  aria-label={bn ? 'শেষের তারিখ' : 'End date'}
                />
              </label>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {isInvalidDateRange ? (
                <span className="text-rose-600 dark:text-rose-400 font-medium text-[11px]">
                  {bn ? 'শুরুর তারিখ শেষের তারিখের পরে হতে পারে না।' : 'Start date cannot be after end date.'}
                </span>
              ) : hasCustomDateRange ? (
                <button
                  type="button"
                  onClick={() => {
                    setCustomStartDate('');
                    setCustomEndDate('');
                  }}
                  className="text-[#0E5A61] dark:text-[#7CD0D8] hover:underline font-medium"
                >
                  {bn ? 'তারিখ মুছুন' : 'Clear Dates'}
                </button>
              ) : (
                <span className="text-[11px] text-[#526B73] dark:text-[#99B0B8]">
                  {bn ? `সম্পূর্ণ শিক্ষাবর্ষ (${toBanglaDigits(settings.academicYear)})` : `Full term (${settings.academicYear})`}
                </span>
              )}
            </div>
          </div>

          {/* Filtered Summary KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#526B73] dark:text-[#99B0B8] truncate">
                  {bn ? 'মোট সক্রিয় শিক্ষার্থী' : 'Total Active Students'}
                </p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0E5A61] dark:text-[#7CD0D8]">
                  {fmtNum(filteredActiveStudentCount)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#526B73] dark:text-[#99B0B8] truncate">
                  {scopeLabel} · {bn ? toBanglaDigits(settings.academicYear) : settings.academicYear}
                </p>
                {comparePrevYear && prevAcademicYear && (
                  <p className="mt-1 text-[10px] font-medium text-[#526B73] dark:text-[#99B0B8]">
                    {prevFilteredActiveStudentCount > 0 ? (
                      <>
                        {bn ? `${toBanglaDigits(prevAcademicYear)}: ${toBanglaDigits(prevFilteredActiveStudentCount)}` : `${prevAcademicYear}: ${prevFilteredActiveStudentCount}`}
                        {' · '}
                        <span
                          className={
                            filteredActiveStudentCount - prevFilteredActiveStudentCount >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }
                        >
                          {filteredActiveStudentCount - prevFilteredActiveStudentCount >= 0 ? '+' : ''}
                          {fmtNum(filteredActiveStudentCount - prevFilteredActiveStudentCount)}
                        </span>
                      </>
                    ) : bn ? (
                      `${toBanglaDigits(prevAcademicYear)}-এর কোনো তথ্য নেই`
                    ) : (
                      `No ${prevAcademicYear} records`
                    )}
                  </p>
                )}
              </div>
              <span className="w-10 h-10 rounded-lg bg-[#0E5A61]/10 text-[#0E5A61] dark:text-[#7CD0D8] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </span>
            </div>

            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#526B73] dark:text-[#99B0B8] truncate">
                  {bn ? 'গড় দৈনিক উপস্থিতি' : 'Avg. Daily Attendance'}
                </p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {chartSummaryKpis.avgDailyAttendancePct !== null
                    ? `${fmtNum(chartSummaryKpis.avgDailyAttendancePct.toFixed(1))}%`
                    : '—'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#526B73] dark:text-[#99B0B8] truncate">
                  {chartSummaryKpis.recordedDays > 0
                    ? bn
                      ? `${toBanglaDigits(chartSummaryKpis.recordedDays)} কার্যদিবস · ${scopeLabel}`
                      : `Across ${chartSummaryKpis.recordedDays} day(s) · ${scopeLabel}`
                    : bn
                      ? 'এখনো কোনো হাজিরা রেকর্ড নেই'
                      : 'No attendance recorded yet'}
                </p>
                {comparePrevYear && prevAcademicYear && (
                  <p className="mt-1 text-[10px] font-medium text-[#526B73] dark:text-[#99B0B8]">
                    {chartSummaryKpis.prevAvgDailyAttendancePct !== null ? (
                      <>
                        {bn
                          ? `${toBanglaDigits(prevAcademicYear)}: ${toBanglaDigits(chartSummaryKpis.prevAvgDailyAttendancePct.toFixed(1))}%`
                          : `${prevAcademicYear}: ${chartSummaryKpis.prevAvgDailyAttendancePct.toFixed(1)}%`}
                        {chartSummaryKpis.avgDailyAttendancePct !== null && (
                          <>
                            {' · '}
                            <span
                              className={
                                chartSummaryKpis.avgDailyAttendancePct - chartSummaryKpis.prevAvgDailyAttendancePct >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-400'
                              }
                            >
                              {chartSummaryKpis.avgDailyAttendancePct - chartSummaryKpis.prevAvgDailyAttendancePct >= 0 ? '+' : ''}
                              {fmtNum(
                                (
                                  chartSummaryKpis.avgDailyAttendancePct -
                                  chartSummaryKpis.prevAvgDailyAttendancePct
                                ).toFixed(1)
                              )}{' '}
                              pp
                            </span>
                          </>
                        )}
                      </>
                    ) : bn ? (
                      `${toBanglaDigits(prevAcademicYear)}-এর কোনো হাজিরা নেই`
                    ) : (
                      `No ${prevAcademicYear} attendance`
                    )}
                  </p>
                )}
              </div>
              <span className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </span>
            </div>

            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#526B73] dark:text-[#99B0B8] truncate">
                  {hasCustomDateRange
                    ? bn
                      ? 'নির্বাচিত সময়ের ফি আদায়'
                      : 'Fee Collections (Range)'
                    : bn
                      ? 'চলতি মাসের ফি আদায়'
                      : 'Monthly Fee Collections'}
                </p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {fmtMoney(chartSummaryKpis.monthlyFeeTotal)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#526B73] dark:text-[#99B0B8] truncate">
                  {hasCustomDateRange ? dateRangeLabel : chartSummaryKpis.currentMonthLabel} ·{' '}
                  {bn
                    ? `${toBanglaDigits(chartSummaryKpis.monthlyReceiptCount)}টি রসিদ`
                    : `${chartSummaryKpis.monthlyReceiptCount} receipt(s)`}
                </p>
                {comparePrevYear && prevAcademicYear && (
                  <p className="mt-1 text-[10px] font-medium text-[#526B73] dark:text-[#99B0B8]">
                    {chartSummaryKpis.prevMonthlyReceiptCount > 0 ? (
                      <>
                        {bn
                          ? `${toBanglaDigits(prevAcademicYear)}: ${fmtMoney(chartSummaryKpis.prevMonthlyFeeTotal)}`
                          : `${prevAcademicYear}: ${fmtMoney(chartSummaryKpis.prevMonthlyFeeTotal)}`}
                        {' · '}
                        <span
                          className={
                            chartSummaryKpis.monthlyFeeTotal - chartSummaryKpis.prevMonthlyFeeTotal >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }
                        >
                          {chartSummaryKpis.monthlyFeeTotal - chartSummaryKpis.prevMonthlyFeeTotal >= 0 ? '+' : ''}
                          {fmtMoney(chartSummaryKpis.monthlyFeeTotal - chartSummaryKpis.prevMonthlyFeeTotal)}
                        </span>
                      </>
                    ) : bn ? (
                      `${toBanglaDigits(prevAcademicYear)}-এর এই সময়ে কোনো রসিদ নেই`
                    ) : (
                      `No ${prevAcademicYear} receipts in period`
                    )}
                  </p>
                )}
              </div>
              <span className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" />
              </span>
            </div>
          </div>

          {/* Class-wise Attendance & Fee Collection Trends (Academic Term) */}
          <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold">
                  {bn
                    ? `শ্রেণিভিত্তিক উপস্থিতি ও ফি আদায় প্রবণতা (${toBanglaDigits(settings.academicYear)})${
                        trendClass !== 'ALL' ? ` — শ্রেণি ${toBanglaDigits(trendClass)}` : ''
                      }`
                    : `Class-wise Attendance & Fee Collection Trends (${settings.academicYear})${
                        trendClass !== 'ALL' ? ` — Class ${trendClass}` : ''
                      }`}
                </h2>
                <p className="text-[11px] text-[#526B73] dark:text-[#99B0B8]">
                  {bn
                    ? `বাম অক্ষ: ফি আদায় / বকেয়া (${currency}) · ডান অক্ষ: উপস্থিতির হার (%)`
                    : `Left axis: Fee collection & dues (${currency}) · Right axis: Attendance rate (%)`}
                  {dateRangeLabel && (
                    <span className="ml-2 font-mono text-[#0E5A61] dark:text-[#7CD0D8]">
                      · {dateRangeLabel}
                    </span>
                  )}
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[#D4DEE1] dark:border-[#274049] overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setTrendMode('by-class')}
                  className={`px-2.5 py-1 font-medium transition ${
                    trendMode === 'by-class'
                      ? 'bg-[#0E5A61] text-white'
                      : 'text-[#526B73] dark:text-[#99B0B8] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
                  }`}
                >
                  {bn ? 'শ্রেণিভিত্তিক' : 'By Class'}
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMode('monthly')}
                  className={`px-2.5 py-1 font-medium transition ${
                    trendMode === 'monthly'
                      ? 'bg-[#0E5A61] text-white'
                      : 'text-[#526B73] dark:text-[#99B0B8] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
                  }`}
                >
                  {bn ? 'মাসিক ধারা' : 'Term Trend'}
                </button>
              </div>
            </div>

            {comparePrevYear && prevAcademicYear && !hasPrevYearTrendData && (
              <div className="mb-3 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                {bn
                  ? `পূর্ববর্তী শিক্ষাবর্ষ (${toBanglaDigits(prevAcademicYear)}) এর কোনো উপস্থিতি বা ফি রেকর্ড এখনো পাওয়া যায়নি — তুলনা রেখা খালি দেখাচ্ছে।`
                  : `No attendance or fee records found for previous academic year (${prevAcademicYear}) yet — comparison series will populate automatically once recorded.`}
              </div>
            )}

            {!hasTrendData ? (
              <div className="h-60 flex items-center justify-center text-xs text-[#526B73] dark:text-[#99B0B8] text-center px-4">
                {trendClass !== 'ALL'
                  ? bn
                    ? `শ্রেণি ${toBanglaDigits(trendClass)}-এর জন্য এই শিক্ষাবর্ষের কোনো উপস্থিতি বা ফি রেকর্ড পাওয়া যায়নি।`
                    : `No attendance or fee records found for Class ${trendClass} in this academic term.`
                  : bn
                    ? 'এই শিক্ষাবর্ষের উপস্থিতি বা ফি আদায়ের কোনো রেকর্ড এখনো পাওয়া যায়নি। রেকর্ড যোগ করলে চার্টটি স্বয়ংক্রিয়ভাবে আপডেট হবে।'
                    : 'No attendance or fee records found for this academic term yet. Records added in Attendance or Fees will appear here automatically.'}
              </div>
            ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={activeTermSeries} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D4DEE1" opacity={0.5} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#526B73' }} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11, fill: '#526B73' }}
                    tickFormatter={(v) => `${v}`}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#10B981' }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => {
                      const label = String(name ?? '');
                      if (value === null || value === undefined) return ['—', label];
                      if (label.includes('%')) return [`${Number(value).toFixed(1)}%`, label];
                      return [fmtMoney(Number(value) || 0), label];
                    }}
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {chartType === 'area' ? (
                    <>
                      <defs>
                        <linearGradient id="dashCollectedArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0E5A61" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#0E5A61" stopOpacity={0.04} />
                        </linearGradient>
                        <linearGradient id="dashDueArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#D97706" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#D97706" stopOpacity={0.04} />
                        </linearGradient>
                        <linearGradient id="dashAttendanceArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10B981" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0.03} />
                        </linearGradient>
                      </defs>
                      <Area
                        yAxisId="left"
                        type="monotone"
                        dataKey="collected"
                        name={bn ? `ফি আদায় (${currency})` : `Collected (${currency})`}
                        stroke="#0E5A61"
                        strokeWidth={2}
                        fill="url(#dashCollectedArea)"
                        activeDot={{ r: 5 }}
                      />
                      <Area
                        yAxisId="left"
                        type="monotone"
                        dataKey="due"
                        name={bn ? `বকেয়া ফি (${currency})` : `Pending Dues (${currency})`}
                        stroke="#D97706"
                        strokeWidth={2}
                        fill="url(#dashDueArea)"
                        activeDot={{ r: 5 }}
                      />
                      <Area
                        yAxisId="right"
                        type="monotone"
                        dataKey="attendanceRate"
                        name={bn ? 'উপস্থিতির হার (%)' : 'Attendance Rate (%)'}
                        stroke="#10B981"
                        strokeWidth={2.5}
                        fill="url(#dashAttendanceArea)"
                        dot={{ r: 3.5, fill: '#10B981' }}
                        activeDot={{ r: 5 }}
                        connectNulls
                      />
                      {comparePrevYear && prevAcademicYear && (
                        <>
                          <Area
                            yAxisId="left"
                            type="monotone"
                            dataKey="prevCollected"
                            name={
                              bn
                                ? `ফি আদায় ${toBanglaDigits(prevAcademicYear)} (${currency})`
                                : `Collected ${prevAcademicYear} (${currency})`
                            }
                            stroke="#64748B"
                            strokeWidth={1.75}
                            strokeDasharray="5 4"
                            fill="#94A3B8"
                            fillOpacity={0.14}
                          />
                          <Line
                            yAxisId="right"
                            type="monotone"
                            dataKey="prevAttendanceRate"
                            name={
                              bn
                                ? `উপস্থিতির হার ${toBanglaDigits(prevAcademicYear)} (%)`
                                : `Attendance ${prevAcademicYear} (%)`
                            }
                            stroke="#059669"
                            strokeWidth={1.75}
                            strokeDasharray="4 4"
                            dot={{ r: 2.5, fill: '#059669' }}
                            connectNulls
                          />
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <Bar
                        yAxisId="left"
                        dataKey="collected"
                        name={bn ? `ফি আদায় (${currency})` : `Collected (${currency})`}
                        fill="#0E5A61"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={38}
                      />
                      {comparePrevYear && prevAcademicYear && (
                        <Bar
                          yAxisId="left"
                          dataKey="prevCollected"
                          name={
                            bn
                              ? `ফি আদায় ${toBanglaDigits(prevAcademicYear)} (${currency})`
                              : `Collected ${prevAcademicYear} (${currency})`
                          }
                          fill="#94A3B8"
                          radius={[3, 3, 0, 0]}
                          maxBarSize={32}
                        />
                      )}
                      <Bar
                        yAxisId="left"
                        dataKey="due"
                        name={bn ? `বকেয়া ফি (${currency})` : `Pending Dues (${currency})`}
                        fill="#D97706"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={38}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="attendanceRate"
                        name={bn ? 'উপস্থিতির হার (%)' : 'Attendance Rate (%)'}
                        stroke="#10B981"
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: '#10B981' }}
                        activeDot={{ r: 5 }}
                        connectNulls
                      />
                      {comparePrevYear && prevAcademicYear && (
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="prevAttendanceRate"
                          name={
                            bn
                              ? `উপস্থিতির হার ${toBanglaDigits(prevAcademicYear)} (%)`
                              : `Attendance ${prevAcademicYear} (%)`
                          }
                          stroke="#64748B"
                          strokeWidth={1.75}
                          strokeDasharray="4 4"
                          dot={{ r: 2.5, fill: '#64748B' }}
                          connectNulls
                        />
                      )}
                    </>
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold">
                {bn ? `মাসিক ফি আদায় বনাম ব্যয় (${toBanglaDigits(settings.academicYear)})` : `Monthly Fee Collection vs Expenses (${settings.academicYear})`}
              </h2>
              <span className="text-[11px] text-[#526B73] font-mono">{settings.currencyCode || 'BDT'} ({currency})</span>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={finance.monthlySeries} margin={{ top: 5, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D4DEE1" opacity={0.5} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#526B73' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#526B73' }} />
                  <Tooltip
                    formatter={(value: unknown) => fmtMoney(Number(value) || 0)}
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="collected" name={bn ? 'ফি আদায়' : 'Collected'} fill="#0E5A61" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="expenses" name={bn ? 'ব্যয়' : 'Expenses'} fill="#D97706" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold">
                {bn ? 'শ্রেণিভিত্তিক শিক্ষার্থী সংখ্যা' : 'Class-wise Student Count'}
              </h2>
              <Link to="/students" className="text-xs text-[#0E5A61] dark:text-[#7CD0D8] hover:underline">
                {bn ? 'সব দেখুন' : 'View all'}
              </Link>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classDistribution} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D4DEE1" opacity={0.5} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#526B73' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#526B73' }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="count" name={bn ? 'শিক্ষার্থী' : 'Students'} fill="#0F766E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Top Dues & Recent Payments */}
        {flags.feesEnabled && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-600" />
                  {bn ? 'সর্বোচ্চ বকেয়া তালিকা' : 'Top Dues'}
                </h3>
                <Link to="/fees" className="text-xs text-[#0E5A61] dark:text-[#7CD0D8] hover:underline">
                  {bn ? 'ফি ব্যবস্থাপনা' : 'Manage Fees'}
                </Link>
              </div>
              {finance.topDues.length === 0 ? (
                <p className="text-xs text-[#526B73] py-6 text-center">
                  {bn ? 'কোনো বকেয়া ফি রেকর্ড নেই।' : 'No pending dues recorded yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                  {finance.topDues.map((d) => (
                    <div key={d.studentId} className="py-2 flex items-center justify-between text-xs gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{d.studentName}</p>
                        <p className="text-[#526B73] text-[11px]">
                          {bn ? `শ্রেণি ${d.className}-${d.section}, রোল ${d.roll}` : `Class ${d.className}-${d.section}, Roll ${d.roll}`}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                        {fmtMoney(d.balance)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  {bn ? 'সাম্প্রতিক ফি আদায়' : 'Recent Payments'}
                </h3>
                <Link to="/fees?new=1" className="text-xs text-[#0E5A61] dark:text-[#7CD0D8] hover:underline">
                  {bn ? '+ নতুন রসিদ' : '+ Collect'}
                </Link>
              </div>
              {finance.recentPayments.length === 0 ? (
                <p className="text-xs text-[#526B73] py-6 text-center">
                  {bn ? 'এখনো কোনো ফি আদায় করা হয়নি।' : 'No payments collected yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                  {finance.recentPayments.map((p) => (
                    <div key={p.id} className="py-2 flex items-center justify-between text-xs gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">
                          {p.studentName} <span className="font-mono text-[#526B73]">({p.receiptNo})</span>
                        </p>
                        <p className="text-[#526B73] text-[11px]">
                          {p.feeType} · {p.paymentDate}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                        {fmtMoney(p.amountPaid)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Notices, Recent Activities & Class Timetable */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {flags.noticesEnabled && (
            <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-[#0E5A61] dark:text-[#7CD0D8]" />
                  {bn ? 'সর্বশেষ নোটিশ' : 'Latest Notices'}
                </h3>
                <button
                  onClick={() => setShowNoticeForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0E5A61] dark:text-[#7CD0D8] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {bn ? 'যোগ করুন' : 'Add'}
                </button>
              </div>
              {showNoticeForm && (
                <form onSubmit={handleAddNotice} className="mb-3 p-3 rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] space-y-2">
                  <input
                    type="text"
                    required
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    placeholder={bn ? 'নোটিশের শিরোনাম' : 'Notice title'}
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                  />
                  <textarea
                    rows={2}
                    value={noticeBody}
                    onChange={(e) => setNoticeBody(e.target.value)}
                    placeholder={bn ? 'বিস্তারিত (ঐচ্ছিক)' : 'Details (optional)'}
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={noticeCat}
                      onChange={(e) => setNoticeCat(e.target.value as NoticeRecord['category'])}
                      className="px-2 py-1 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                    >
                      <option value="general">{bn ? 'সাধারণ' : 'General'}</option>
                      <option value="exam">{bn ? 'পরীক্ষা' : 'Exam'}</option>
                      <option value="fee">{bn ? 'ফি' : 'Fee'}</option>
                      <option value="holiday">{bn ? 'ছুটি' : 'Holiday'}</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-1 rounded bg-[#0E5A61] text-white text-xs font-medium"
                    >
                      {bn ? 'প্রকাশ করুন' : 'Publish'}
                    </button>
                  </div>
                </form>
              )}
              {notices.length === 0 ? (
                <p className="text-xs text-[#526B73] py-6 text-center">
                  {bn ? 'কোনো নোটিশ নেই।' : 'No notices posted yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                  {notices.slice(0, 5).map((n) => (
                    <div key={n.id} className="py-2 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{n.title}</p>
                        {n.body && <p className="text-[11px] text-[#526B73] line-clamp-2 mt-0.5">{n.body}</p>}
                        <p className="text-[10px] text-[#526B73] mt-0.5 font-mono">{n.date} · {n.category}</p>
                      </div>
                      <button
                        onClick={() => handleDeleteNotice(n.id)}
                        className="p-1 text-[#526B73] hover:text-rose-600 shrink-0"
                        title="Delete notice"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
            <h3 className="text-sm font-semibold flex items-center gap-1.5 mb-3">
              <Activity className="w-4 h-4 text-[#0E5A61] dark:text-[#7CD0D8]" />
              {bn ? 'সাম্প্রতিক কার্যক্রম' : 'Recent Activities'}
            </h3>
            {auditEvents.length === 0 ? (
              <p className="text-xs text-[#526B73] py-6 text-center">
                {bn ? 'কোনো কার্যক্রম রেকর্ড নেই।' : 'No recent activities logged yet.'}
              </p>
            ) : (
              <div className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                {auditEvents.slice(0, 6).map((ev) => (
                  <div key={ev.id} className="py-2 text-xs">
                    <p className="truncate font-medium">{ev.summary}</p>
                    <p className="text-[10px] text-[#526B73] mt-0.5 font-mono">
                      {ev.actor} · {new Date(ev.timestamp).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Class Timetable Widget */}
        {flags.timetableEnabled && (
          <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-[#0E5A61] dark:text-[#7CD0D8]" />
                {bn ? 'ক্লাস রুটিন (টাইমটেবিল)' : 'Class Timetable'}
              </h3>
              <button
                onClick={() => setShowTimetableForm((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0E5A61] dark:text-[#7CD0D8] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                {bn ? 'পিরিয়ড যোগ করুন' : 'Add Period'}
              </button>
            </div>
            {showTimetableForm && (
              <form
                onSubmit={handleAddTimetable}
                className="mb-3 p-3 rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                <select
                  value={ttForm.day}
                  onChange={(e) => setTtForm((p) => ({ ...p, day: e.target.value }))}
                  className="px-2 py-1.5 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                >
                  {DAYS_EN.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={ttForm.period}
                  onChange={(e) => setTtForm((p) => ({ ...p, period: Number(e.target.value) }))}
                  placeholder="Period"
                  className="px-2 py-1.5 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                />
                <input
                  type="text"
                  value={ttForm.time}
                  onChange={(e) => setTtForm((p) => ({ ...p, time: e.target.value }))}
                  placeholder="10:00 - 10:45"
                  className="px-2 py-1.5 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                />
                <select
                  value={ttForm.className}
                  onChange={(e) => setTtForm((p) => ({ ...p, className: e.target.value }))}
                  className="px-2 py-1.5 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                >
                  {settings.classes.map((c) => (
                    <option key={c} value={c}>Class {c}</option>
                  ))}
                </select>
                <select
                  value={ttForm.section}
                  onChange={(e) => setTtForm((p) => ({ ...p, section: e.target.value }))}
                  className="px-2 py-1.5 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                >
                  {settings.sections.map((s) => (
                    <option key={s} value={s}>Sec {s}</option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={ttForm.subject}
                  onChange={(e) => setTtForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder={bn ? 'বিষয়' : 'Subject'}
                  className="px-2 py-1.5 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                />
                <input
                  type="text"
                  value={ttForm.teacher}
                  onChange={(e) => setTtForm((p) => ({ ...p, teacher: e.target.value }))}
                  placeholder={bn ? 'শিক্ষক' : 'Teacher'}
                  className="px-2 py-1.5 text-xs rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-[#0E5A61] text-white text-xs font-medium"
                >
                  {bn ? 'সংরক্ষণ' : 'Save'}
                </button>
              </form>
            )}
            {timetable.length === 0 ? (
              <p className="text-xs text-[#526B73] py-5 text-center">
                {bn ? 'এখনো কোনো ক্লাস রুটিন যোগ করা হয়নি।' : 'No timetable periods added yet.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-[#526B73] border-b border-[#D4DEE1] dark:border-[#274049]">
                      <th className="py-2 pr-3">{bn ? 'বার' : 'Day'}</th>
                      <th className="py-2 pr-3">{bn ? 'পিরিয়ড / সময়' : 'Period / Time'}</th>
                      <th className="py-2 pr-3">{bn ? 'শ্রেণি' : 'Class'}</th>
                      <th className="py-2 pr-3">{bn ? 'বিষয়' : 'Subject'}</th>
                      <th className="py-2 pr-3">{bn ? 'শিক্ষক' : 'Teacher'}</th>
                      <th className="py-2 w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                    {timetable.slice(0, 12).map((row) => (
                      <tr key={row.id}>
                        <td className="py-2 pr-3 font-medium">{row.day}</td>
                        <td className="py-2 pr-3 font-mono text-[11px]">P{row.period} · {row.time}</td>
                        <td className="py-2 pr-3">{row.className}-{row.section}</td>
                        <td className="py-2 pr-3 font-medium">{row.subject}</td>
                        <td className="py-2 pr-3 text-[#526B73]">{row.teacher || '—'}</td>
                        <td className="py-2 text-right">
                          <button
                            onClick={() => handleDeleteTimetable(row.id)}
                            className="p-1 text-[#526B73] hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right-Side Compact Quick-Action Rail */}
      <aside className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-3.5 xl:sticky xl:top-20 space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-[#526B73] px-1 pb-1 border-b border-[#E4ECEE] dark:border-[#21363E]">
          {bn ? 'দ্রুত কাজ' : 'Quick Actions'}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-1 gap-2">
          {quickActions.map((act) => {
            const Icon = act.icon;
            const cls =
              'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg border border-transparent hover:border-[#D4DEE1] dark:hover:border-[#274049] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] transition text-xs font-medium text-left';
            const inner = (
              <>
                <span className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${act.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="truncate">{act.label}</span>
              </>
            );
            return act.to ? (
              <Link key={act.label} to={act.to} className={cls}>
                {inner}
              </Link>
            ) : (
              <button key={act.label} type="button" onClick={act.onClick} className={cls}>
                {inner}
              </button>
            );
          })}
        </div>
      </aside>
    </div>

    {/* Printable PDF Summary Preview Modal */}
    {showPdfModal && (
      <div
        className="animate-modal-backdrop fixed inset-0 z-50 bg-black/55 flex items-start justify-center p-3 sm:p-6 overflow-y-auto print:static print:inset-auto print:bg-transparent print:p-0 print:block print:overflow-visible"
        onClick={(e) => {
          if (e.target === e.currentTarget) setShowPdfModal(false);
        }}
        role="dialog"
        aria-modal="true"
        aria-label={bn ? 'ড্যাশবোর্ড পিডিএফ সারাংশ প্রিভিউ' : 'Dashboard PDF Summary Preview'}
      >
        <div className="animate-modal-slide-in w-full max-w-5xl bg-white dark:bg-[#15242A] rounded-2xl shadow-2xl border border-[#D4DEE1] dark:border-[#274049] overflow-hidden print:max-w-none print:rounded-none print:shadow-none print:border-0 print:bg-white">
          {/* Modal Toolbar (hidden when printing to PDF) */}
          <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#F4F7F8] dark:bg-[#0F1A1E] border-b border-[#D4DEE1] dark:border-[#274049]">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#16313A] dark:text-[#E8F0F2] truncate">
                {bn ? 'ড্যাশবোর্ড পরিসংখ্যান ও উপস্থিতি সারাংশ (PDF)' : 'Dashboard Statistics & Attendance Summary (PDF)'}
              </h2>
              <p className="text-[11px] text-[#526B73] dark:text-[#99B0B8]">
                {scopeLabel} · {modeLabel} · {bn ? toBanglaDigits(settings.academicYear) : settings.academicYear}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PrintZoomControls zoom={pdfZoom} onChange={setPdfZoom} lang={lang} />
              <button
                type="button"
                onClick={handleExportDashboardExcel}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A] hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {bn ? 'এক্সেল' : 'Excel'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E5A61] hover:bg-[#0A4349] text-white px-3 py-1.5 text-xs font-medium transition"
              >
                <Printer className="w-3.5 h-3.5" />
                {bn ? 'পিডিএফ সংরক্ষণ / প্রিন্ট' : 'Save PDF / Print'}
              </button>
              <button
                type="button"
                onClick={() => setShowPdfModal(false)}
                className="p-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-[#526B73] hover:text-[#16313A] dark:hover:text-white hover:bg-white dark:hover:bg-[#1B2E35] transition"
                aria-label={bn ? 'বন্ধ করুন' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable White A4 Sheet */}
          <div className="bg-[#E9EFF1] dark:bg-[#0F1A1E] p-4 sm:p-6 overflow-x-auto print:bg-white print:p-0">
            <div
              className="print-zoom-canvas mx-auto bg-white text-[#16313A] border border-[#CBD5D8] shadow-sm rounded-lg p-6 max-w-[900px] space-y-5 print:max-w-none print:border-0 print:shadow-none print:rounded-none print:p-2"
              style={{ zoom: pdfZoom }}
            >
              {/* Report Header */}
              <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-[#0E5A61]">
                <div className="flex items-center gap-3 min-w-0">
                  {settings.logoDataUrl && (
                    <img
                      src={settings.logoDataUrl}
                      alt={schoolDisplayName}
                      className="w-14 h-14 object-contain shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <h1 className="text-lg font-bold text-[#0A4349] leading-tight">
                      {schoolDisplayName}
                    </h1>
                    {settings.address && (
                      <p className="text-xs text-[#475569] mt-0.5">{settings.address}</p>
                    )}
                    <p className="text-[11px] text-[#475569] mt-0.5">
                      {settings.eiin ? `EIIN: ${bn ? toBanglaDigits(settings.eiin) : settings.eiin} · ` : ''}
                      {bn ? `শিক্ষাবর্ষ: ${toBanglaDigits(settings.academicYear)}` : `Academic Year: ${settings.academicYear}`}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-0.5">
                  <div className="inline-block px-2.5 py-0.5 rounded bg-[#E6F1F2] text-[#0E5A61] text-[11px] font-semibold">
                    {bn ? 'ড্যাশবোর্ড সারাংশ রিপোর্ট' : 'Dashboard Summary Report'}
                  </div>
                  <p className="text-[11px] text-[#475569]">
                    {scopeLabel} · {modeLabel}
                  </p>
                  {dateRangeLabel && (
                    <p className="text-[10px] text-[#0E5A61] font-mono">
                      {dateRangeLabel}
                    </p>
                  )}
                  <p className="text-[10px] text-[#64748B] font-mono">
                    {new Date().toISOString().slice(0, 10)}
                  </p>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {[
                  {
                    label: bn ? `সক্রিয় শিক্ষার্থী (${scopeLabel})` : `Students (${scopeLabel})`,
                    val: fmtNum(filteredActiveStudentCount),
                  },
                  {
                    label: bn ? 'আদায়কৃত ফি' : 'Collected Fees',
                    val: fmtMoney(finance.collectedFees),
                  },
                  {
                    label: bn ? 'বকেয়া ফি' : 'Pending Dues',
                    val: fmtMoney(finance.pendingDues),
                  },
                  {
                    label: bn ? 'মোট ব্যয়' : 'Expenses',
                    val: fmtMoney(finance.totalExpenses),
                  },
                  {
                    label: bn ? 'হাতে নগদ' : 'Cash-in-Hand',
                    val: fmtMoney(finance.cashInHand),
                  },
                  {
                    label: bn ? 'উপস্থিতির হার' : 'Attendance Rate',
                    val: trendTotals.rate !== null ? `${fmtNum(trendTotals.rate.toFixed(1))}%` : '—',
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-[#CBD5D8] bg-[#F8FAFB] px-2.5 py-2"
                  >
                    <p className="text-[10px] text-[#475569] leading-snug truncate">{item.label}</p>
                    <p className="mt-1 text-xs font-bold font-mono text-[#0A4349] tabular-nums">
                      {item.val}
                    </p>
                  </div>
                ))}
              </div>

              {/* Vector Chart */}
              <div className="border border-[#CBD5D8] rounded-lg p-3">
                <p className="text-xs font-semibold text-[#0A4349] mb-2">
                  {bn
                    ? `উপস্থিতি ও ফি আদায় প্রবণতা (${modeLabel} • ${scopeLabel})`
                    : `Attendance & Fee Collection Trends (${modeLabel} • ${scopeLabel})`}
                </p>
                {!hasTrendData ? (
                  <p className="text-xs text-[#64748B] py-10 text-center">
                    {bn
                      ? 'নির্বাচিত ফিল্টারের জন্য কোনো উপস্থিতি বা ফি রেকর্ড পাওয়া যায়নি।'
                      : 'No attendance or fee records found for the selected filter.'}
                  </p>
                ) : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={activeTermSeries} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#CBD5D8" />
                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#334155' }} />
                        <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#334155' }} />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          domain={[0, 100]}
                          tick={{ fontSize: 10, fill: '#059669' }}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                        {chartType === 'area' ? (
                          <>
                            <defs>
                              <linearGradient id="pdfCollectedArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#0E5A61" stopOpacity={0.32} />
                                <stop offset="95%" stopColor="#0E5A61" stopOpacity={0.04} />
                              </linearGradient>
                              <linearGradient id="pdfDueArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#D97706" stopOpacity={0.28} />
                                <stop offset="95%" stopColor="#D97706" stopOpacity={0.04} />
                              </linearGradient>
                              <linearGradient id="pdfAttendanceArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                                <stop offset="95%" stopColor="#10B981" stopOpacity={0.03} />
                              </linearGradient>
                            </defs>
                            <Area
                              yAxisId="left"
                              type="monotone"
                              dataKey="collected"
                              name={bn ? `ফি আদায় (${currency})` : `Collected (${currency})`}
                              stroke="#0E5A61"
                              strokeWidth={2}
                              fill="url(#pdfCollectedArea)"
                              isAnimationActive={false}
                            />
                            <Area
                              yAxisId="left"
                              type="monotone"
                              dataKey="due"
                              name={bn ? `বকেয়া ফি (${currency})` : `Pending Dues (${currency})`}
                              stroke="#D97706"
                              strokeWidth={2}
                              fill="url(#pdfDueArea)"
                              isAnimationActive={false}
                            />
                            <Area
                              yAxisId="right"
                              type="monotone"
                              dataKey="attendanceRate"
                              name={bn ? 'উপস্থিতির হার (%)' : 'Attendance Rate (%)'}
                              stroke="#10B981"
                              strokeWidth={2}
                              fill="url(#pdfAttendanceArea)"
                              dot={{ r: 3, fill: '#10B981' }}
                              connectNulls
                              isAnimationActive={false}
                            />
                            {comparePrevYear && prevAcademicYear && (
                              <>
                                <Area
                                  yAxisId="left"
                                  type="monotone"
                                  dataKey="prevCollected"
                                  name={
                                    bn
                                      ? `ফি আদায় ${toBanglaDigits(prevAcademicYear)} (${currency})`
                                      : `Collected ${prevAcademicYear} (${currency})`
                                  }
                                  stroke="#64748B"
                                  strokeWidth={1.5}
                                  strokeDasharray="4 4"
                                  fill="#94A3B8"
                                  fillOpacity={0.12}
                                  isAnimationActive={false}
                                />
                                <Line
                                  yAxisId="right"
                                  type="monotone"
                                  dataKey="prevAttendanceRate"
                                  name={
                                    bn
                                      ? `উপস্থিতির হার ${toBanglaDigits(prevAcademicYear)} (%)`
                                      : `Attendance ${prevAcademicYear} (%)`
                                  }
                                  stroke="#64748B"
                                  strokeWidth={1.5}
                                  strokeDasharray="4 4"
                                  dot={{ r: 2, fill: '#64748B' }}
                                  connectNulls
                                  isAnimationActive={false}
                                />
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            <Bar
                              yAxisId="left"
                              dataKey="collected"
                              name={bn ? `ফি আদায় (${currency})` : `Collected (${currency})`}
                              fill="#0E5A61"
                              radius={[2, 2, 0, 0]}
                              maxBarSize={34}
                              isAnimationActive={false}
                            />
                            {comparePrevYear && prevAcademicYear && (
                              <Bar
                                yAxisId="left"
                                dataKey="prevCollected"
                                name={
                                  bn
                                    ? `ফি আদায় ${toBanglaDigits(prevAcademicYear)} (${currency})`
                                    : `Collected ${prevAcademicYear} (${currency})`
                                }
                                fill="#94A3B8"
                                radius={[2, 2, 0, 0]}
                                maxBarSize={28}
                                isAnimationActive={false}
                              />
                            )}
                            <Bar
                              yAxisId="left"
                              dataKey="due"
                              name={bn ? `বকেয়া ফি (${currency})` : `Pending Dues (${currency})`}
                              fill="#D97706"
                              radius={[2, 2, 0, 0]}
                              maxBarSize={34}
                              isAnimationActive={false}
                            />
                            <Line
                              yAxisId="right"
                              type="monotone"
                              dataKey="attendanceRate"
                              name={bn ? 'উপস্থিতির হার (%)' : 'Attendance Rate (%)'}
                              stroke="#10B981"
                              strokeWidth={2}
                              dot={{ r: 3, fill: '#10B981' }}
                              connectNulls
                              isAnimationActive={false}
                            />
                            {comparePrevYear && prevAcademicYear && (
                              <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="prevAttendanceRate"
                                name={
                                  bn
                                    ? `উপস্থিতির হার ${toBanglaDigits(prevAcademicYear)} (%)`
                                    : `Attendance ${prevAcademicYear} (%)`
                                }
                                stroke="#64748B"
                                strokeWidth={1.5}
                                strokeDasharray="4 4"
                                dot={{ r: 2, fill: '#64748B' }}
                                connectNulls
                                isAnimationActive={false}
                              />
                            )}
                          </>
                        )}
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Tabular Data Breakdown */}
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] border-collapse border border-[#CBD5D8]">
                  <thead>
                    <tr className="bg-[#0E5A61] text-white">
                      <th className="border border-[#0A4349] px-2.5 py-1.5 text-left">
                        {trendMode === 'by-class' ? (bn ? 'শ্রেণি' : 'Class') : bn ? 'মাস' : 'Month'}
                      </th>
                      <th className="border border-[#0A4349] px-2.5 py-1.5 text-right">
                        {bn ? `ফি আদায় (${currency})` : `Collected (${currency})`}
                      </th>
                      {comparePrevYear && prevAcademicYear && (
                        <th className="border border-[#0A4349] px-2.5 py-1.5 text-right">
                          {bn
                            ? `ফি ${toBanglaDigits(prevAcademicYear)} (${currency})`
                            : `Collected ${prevAcademicYear}`}
                        </th>
                      )}
                      <th className="border border-[#0A4349] px-2.5 py-1.5 text-right">
                        {bn ? `বকেয়া ফি (${currency})` : `Pending Dues (${currency})`}
                      </th>
                      <th className="border border-[#0A4349] px-2.5 py-1.5 text-right">
                        {bn ? 'উপস্থিতির হার (%)' : 'Attendance (%)'}
                      </th>
                      {comparePrevYear && prevAcademicYear && (
                        <th className="border border-[#0A4349] px-2.5 py-1.5 text-right">
                          {bn
                            ? `উপস্থিতি ${toBanglaDigits(prevAcademicYear)} (%)`
                            : `Attendance ${prevAcademicYear}`}
                        </th>
                      )}
                      <th className="border border-[#0A4349] px-2.5 py-1.5 text-right">
                        {bn ? 'উপস্থিত / দেরি' : 'Attended / Late'}
                      </th>
                      <th className="border border-[#0A4349] px-2.5 py-1.5 text-right">
                        {bn ? 'মোট হাজিরা রেকর্ড' : 'Total Records'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTermSeries.map((row, idx) => (
                      <tr key={row.label} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F4F7F8]'}>
                        <td className="border border-[#CBD5D8] px-2.5 py-1 font-medium">{row.label}</td>
                        <td className="border border-[#CBD5D8] px-2.5 py-1 text-right font-mono tabular-nums">
                          {fmtMoney(row.collected)}
                        </td>
                        {comparePrevYear && prevAcademicYear && (
                          <td className="border border-[#CBD5D8] px-2.5 py-1 text-right font-mono tabular-nums text-[#64748B]">
                            {fmtMoney(row.prevCollected)}
                          </td>
                        )}
                        <td className="border border-[#CBD5D8] px-2.5 py-1 text-right font-mono tabular-nums">
                          {fmtMoney(row.due)}
                        </td>
                        <td className="border border-[#CBD5D8] px-2.5 py-1 text-right font-mono tabular-nums">
                          {row.attendanceRate !== null ? `${fmtNum(row.attendanceRate.toFixed(1))}%` : '—'}
                        </td>
                        {comparePrevYear && prevAcademicYear && (
                          <td className="border border-[#CBD5D8] px-2.5 py-1 text-right font-mono tabular-nums text-[#64748B]">
                            {row.prevAttendanceRate !== null ? `${fmtNum(row.prevAttendanceRate.toFixed(1))}%` : '—'}
                          </td>
                        )}
                        <td className="border border-[#CBD5D8] px-2.5 py-1 text-right font-mono tabular-nums">
                          {fmtNum(row.attendedCount)}
                        </td>
                        <td className="border border-[#CBD5D8] px-2.5 py-1 text-right font-mono tabular-nums">
                          {fmtNum(row.attendanceCount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#E6F1F2] font-semibold text-[#0A4349]">
                      <td className="border border-[#99B0B8] px-2.5 py-1.5">
                        {bn ? 'মোট / গড়' : 'Total / Overall'}
                      </td>
                      <td className="border border-[#99B0B8] px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {fmtMoney(trendTotals.collected)}
                      </td>
                      {comparePrevYear && prevAcademicYear && (
                        <td className="border border-[#99B0B8] px-2.5 py-1.5 text-right font-mono tabular-nums text-[#475569]">
                          {fmtMoney(trendTotals.prevCollected)}
                        </td>
                      )}
                      <td className="border border-[#99B0B8] px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {fmtMoney(trendTotals.due)}
                      </td>
                      <td className="border border-[#99B0B8] px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {trendTotals.rate !== null ? `${fmtNum(trendTotals.rate.toFixed(1))}%` : '—'}
                      </td>
                      {comparePrevYear && prevAcademicYear && (
                        <td className="border border-[#99B0B8] px-2.5 py-1.5 text-right font-mono tabular-nums text-[#475569]">
                          {trendTotals.prevRate !== null ? `${fmtNum(trendTotals.prevRate.toFixed(1))}%` : '—'}
                        </td>
                      )}
                      <td className="border border-[#99B0B8] px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {fmtNum(trendTotals.attended)}
                      </td>
                      <td className="border border-[#99B0B8] px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {fmtNum(trendTotals.totalRecords)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Compact Credit Footer */}
              <div className="pt-2 border-t border-[#CBD5D8] text-[9px] text-[#64748B] text-center">
                {developerCredit}
              </div>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
};
