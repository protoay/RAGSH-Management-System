import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Banknote,
  BookOpen,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  Printer,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { calculateCohortResults } from '../../domain/calculations';
import { calculateFinanceSummary, formatCurrency } from '../../domain/finance';
import { downloadCsvSheet, downloadExcelSheet } from '../../domain/export';
import { toBanglaDigits } from '../../domain/utils';

export const ReportsHubPage: React.FC = () => {
  const { settings, students, subjects, allMarks, fees, feeStructures, enquiries, expenses, hallRooms, auditEvents, activeExamId, toast } = useApp();
  const bn = settings.language === 'bn';
  const currency = settings.currencySymbol || '৳';
  const fmtMoney = (n: number) => formatCurrency(n, currency, bn);
  const year = settings.academicYear;

  const activeStudents = useMemo(
    () => students.filter((s) => !s.deletedAt && s.status === 'active' && s.academicYear === year),
    [students, year]
  );

  const examMarks = useMemo(
    () => allMarks.filter((m) => m.academicYear === year && m.examId === activeExamId),
    [allMarks, year, activeExamId]
  );

  const results = useMemo(
    () => calculateCohortResults(activeStudents, subjects, examMarks, activeExamId, settings),
    [activeStudents, subjects, examMarks, activeExamId, settings]
  );

  const finance = useMemo(
    () => calculateFinanceSummary(fees, expenses, year),
    [fees, expenses, year]
  );

  const exportStudents = (kind: 'excel' | 'csv') => {
    const headers = ['Admission No', 'Class', 'Section', 'Roll', 'Name', 'Group', 'Father', 'Mother', 'Mobile', 'Blood Group', 'Religion', 'Status'];
    const rows = activeStudents.map((s) => [
      s.admissionNo || '', s.className, s.section, s.roll, s.name, s.group || 'সাধারণ',
      s.fatherName, s.motherName, s.mobile, s.bloodGroup || '', s.religion || '', s.status,
    ]);
    if (kind === 'excel') downloadExcelSheet(`students-report-${year}.xls`, `Students Report (${year})`, headers, rows);
    else downloadCsvSheet(`students-report-${year}.csv`, headers, rows);
    toast('success', bn ? 'শিক্ষার্থী রিপোর্ট ডাউনলোড হয়েছে।' : 'Student report downloaded.');
  };

  const exportResults = (kind: 'excel' | 'csv') => {
    const headers = ['Position', 'Class', 'Section', 'Roll', 'Student Name', 'Total Marks', 'Full Marks', 'GPA', 'Grade', 'Status', 'Comment'];
    const rows = results.map((r) => [
      r.position ?? '', r.student.className, r.student.section, r.student.roll, r.student.name,
      r.totalMarks, r.fullMarks, r.gpa.toFixed(2), r.letterGrade, r.status, r.comment,
    ]);
    if (kind === 'excel') downloadExcelSheet(`results-report-${year}-${activeExamId}.xls`, `Exam Results (${year})`, headers, rows);
    else downloadCsvSheet(`results-report-${year}-${activeExamId}.csv`, headers, rows);
    toast('success', bn ? 'ফলাফল রিপোর্ট ডাউনলোড হয়েছে।' : 'Results report downloaded.');
  };

  const exportFees = (kind: 'excel' | 'csv') => {
    const headers = ['Receipt No', 'Date', 'Student', 'Class', 'Sec', 'Roll', 'Fee Type', 'Month', 'Due', 'Paid', 'Balance', 'Method'];
    const rows = fees.filter((f) => !f.deletedAt).map((f) => [
      f.receiptNo, f.paymentDate, f.studentName, f.className, f.section, f.roll,
      f.feeType, f.month || '', f.amountDue, f.amountPaid, Math.max(0, f.amountDue - f.amountPaid), f.paymentMethod,
    ]);
    if (kind === 'excel') downloadExcelSheet(`fees-report-${year}.xls`, `Fee Collection (${year})`, headers, rows);
    else downloadCsvSheet(`fees-report-${year}.csv`, headers, rows);
    toast('success', bn ? 'ফি রিপোর্ট ডাউনলোড হয়েছে।' : 'Fee report downloaded.');
  };

  const exportDues = (kind: 'excel' | 'csv') => {
    const headers = ['Student Name', 'Class', 'Section', 'Roll', 'Total Due', 'Total Paid', 'Pending Balance'];
    const rows = finance.topDues.map((d) => [
      d.studentName, d.className, d.section, d.roll, d.totalDue, d.totalPaid, d.balance,
    ]);
    if (kind === 'excel') downloadExcelSheet(`dues-report-${year}.xls`, `Pending Dues (${year})`, headers, rows);
    else downloadCsvSheet(`dues-report-${year}.csv`, headers, rows);
    toast('success', bn ? 'বকেয়া তালিকা ডাউনলোড হয়েছে।' : 'Dues report downloaded.');
  };

  const exportExpenses = (kind: 'excel' | 'csv') => {
    const headers = ['Voucher No', 'Date', 'Category', 'Title', 'Amount', 'Method', 'Note'];
    const rows = expenses.map((ex) => [ex.voucherNo, ex.date, ex.category, ex.title, ex.amount, ex.paymentMethod, ex.note || '']);
    if (kind === 'excel') downloadExcelSheet(`expenses-report-${year}.xls`, `Expenses (${year})`, headers, rows);
    else downloadCsvSheet(`expenses-report-${year}.csv`, headers, rows);
    toast('success', bn ? 'ব্যয় রিপোর্ট ডাউনলোড হয়েছে।' : 'Expenses report downloaded.');
  };

  const exportSubjects = (kind: 'excel' | 'csv') => {
    const headers = ['Class', 'Section Scope', 'Code', 'Subject Name', 'Written Max', 'MCQ Max', 'Practical Max', '4th Subject', 'Paired Group'];
    const rows = subjects.filter((s) => !s.deletedAt).map((s) => [
      s.className, s.sectionScope, s.code || '', s.name, s.writtenMax, s.mcqMax, s.practicalMax, s.isFourthSubject ? 'Yes' : 'No', s.pairedSubjectGroup || '',
    ]);
    if (kind === 'excel') downloadExcelSheet(`subjects-report-${year}.xls`, 'Subjects Config', headers, rows);
    else downloadCsvSheet(`subjects-report-${year}.csv`, headers, rows);
    toast('success', bn ? 'বিষয় তালিকা ডাউনলোড হয়েছে।' : 'Subjects report downloaded.');
  };

  const exportAudit = (kind: 'excel' | 'csv') => {
    const headers = ['Timestamp', 'Actor', 'Entity', 'Action', 'Summary'];
    const rows = auditEvents.map((ev) => [ev.timestamp, ev.actor, ev.entityType, ev.action, ev.summary]);
    if (kind === 'excel') downloadExcelSheet(`audit-log-${year}.xls`, 'Activity & Audit Log', headers, rows);
    else downloadCsvSheet(`audit-log-${year}.csv`, headers, rows);
    toast('success', bn ? 'অডিট লগ ডাউনলোড হয়েছে।' : 'Audit log downloaded.');
  };

  const exportFeeStructures = (kind: 'excel' | 'csv') => {
    const headers = ['Academic Year', 'Class', 'Fee Head', 'Category', 'Frequency', 'Amount', 'Due Date', 'Active'];
    const rows = feeStructures.map((fs) => [fs.academicYear, fs.className, fs.title, fs.feeType, fs.frequency, fs.amount, fs.dueDate || '', fs.active ? 'Yes' : 'No']);
    if (kind === 'excel') downloadExcelSheet(`fee-structures-${year}.xls`, 'Fee Structures', headers, rows);
    else downloadCsvSheet(`fee-structures-${year}.csv`, headers, rows);
    toast('success', bn ? 'ফি কাঠামো ডাউনলোড হয়েছে।' : 'Fee structure report downloaded.');
  };

  const exportEnquiries = (kind: 'excel' | 'csv') => {
    const headers = ['Enquiry No', 'Year', 'Student Name', 'Father', 'Mobile', 'Desired Class', 'Status', 'Form Issued', 'Form Fee', 'Discount', 'Net Fee', 'Follow-up'];
    const rows = enquiries.map((e) => [
      e.enquiryNo, e.academicYear, e.studentName, e.fatherName, e.mobile, e.desiredClass,
      e.status, e.formIssued ? 'Yes' : 'No', e.formFee, e.discountAmount, e.netFormFee, e.followUpDate || '',
    ]);
    if (kind === 'excel') downloadExcelSheet(`admission-enquiries-${year}.xls`, 'Admission Enquiries', headers, rows);
    else downloadCsvSheet(`admission-enquiries-${year}.csv`, headers, rows);
    toast('success', bn ? 'ভর্তি অনুসন্ধান তালিকা ডাউনলোড হয়েছে।' : 'Admission enquiries exported.');
  };

  const cards = [
    {
      cat: bn ? 'একাডেমিক' : 'Academic',
      title: bn ? 'পরীক্ষার ফলাফল ও মেধাতালিকা' : 'Exam Results & Merit List',
      metric: bn ? `${toBanglaDigits(String(results.length))} জন শিক্ষার্থী` : `${results.length} student result(s)`,
      icon: FileSpreadsheet,
      onExcel: () => exportResults('excel'),
      onCsv: () => exportResults('csv'),
      printTo: '/results',
      empty: results.length === 0,
    },
    {
      cat: bn ? 'একাডেমিক' : 'Academic',
      title: bn ? 'বিষয় ও নম্বর বণ্টন' : 'Subjects & Marks Distribution',
      metric: bn ? `${toBanglaDigits(String(subjects.length))} টি বিষয়` : `${subjects.length} subject(s)`,
      icon: BookOpen,
      onExcel: () => exportSubjects('excel'),
      onCsv: () => exportSubjects('csv'),
      printTo: '/subjects',
      empty: subjects.length === 0,
    },
    {
      cat: bn ? 'আর্থিক' : 'Financial',
      title: bn ? 'ফি আদায় বিবরণী' : 'Fee Collection Ledger',
      metric: fmtMoney(finance.collectedFees),
      icon: Banknote,
      onExcel: () => exportFees('excel'),
      onCsv: () => exportFees('csv'),
      printTo: '/documents?tab=income-statement',
      empty: fees.length === 0,
    },
    {
      cat: bn ? 'আর্থিক' : 'Financial',
      title: bn ? 'বকেয়া ফি তালিকা' : 'Pending Dues Report',
      metric: fmtMoney(finance.pendingDues),
      icon: Banknote,
      onExcel: () => exportDues('excel'),
      onCsv: () => exportDues('csv'),
      printTo: '/fees',
      empty: finance.topDues.length === 0,
    },
    {
      cat: bn ? 'আর্থিক' : 'Financial',
      title: bn ? 'দৈনিক ব্যয় রেজিস্টার' : 'Day-Book & Expenses',
      metric: fmtMoney(finance.totalExpenses),
      icon: Wallet,
      onExcel: () => exportExpenses('excel'),
      onCsv: () => exportExpenses('csv'),
      printTo: '/documents?tab=income-statement',
      empty: expenses.length === 0,
    },
    {
      cat: bn ? 'পরিচিতি ও আসন' : 'Directory & Seating',
      title: bn ? 'সক্রিয় শিক্ষার্থী তালিকা' : 'Active Student Directory',
      metric: bn ? `${toBanglaDigits(String(activeStudents.length))} জন সক্রিয়` : `${activeStudents.length} active`,
      icon: Users,
      onExcel: () => exportStudents('excel'),
      onCsv: () => exportStudents('csv'),
      printTo: '/documents?tab=id-cards',
      empty: activeStudents.length === 0,
    },
    {
      cat: bn ? 'পরিচিতি ও আসন' : 'Directory & Seating',
      title: bn ? 'হল ও সিট প্ল্যান রিপোর্ট' : 'Hall & Seat Plan Summary',
      metric: bn ? `${toBanglaDigits(String(hallRooms.length))} টি কক্ষ` : `${hallRooms.length} room(s)`,
      icon: LayoutGrid,
      onExcel: () =>
        downloadExcelSheet(
          `hall-rooms-${year}.xls`,
          'Hall Rooms',
          ['Room', 'Building', 'Rows', 'Cols', 'Seats/Bench', 'Capacity', 'Occupied'],
          hallRooms.map((r) => [r.roomName, r.building, r.rows, r.cols, r.seatsPerBench, r.capacity, r.occupiedCount])
        ),
      onCsv: () =>
        downloadCsvSheet(
          `hall-rooms-${year}.csv`,
          ['Room', 'Building', 'Rows', 'Cols', 'Seats/Bench', 'Capacity', 'Occupied'],
          hallRooms.map((r) => [r.roomName, r.building, r.rows, r.cols, r.seatsPerBench, r.capacity, r.occupiedCount])
        ),
      printTo: '/documents?tab=photo-seat-cards',
      empty: hallRooms.length === 0,
    },
    {
      cat: bn ? 'আর্থিক' : 'Financial',
      title: bn ? 'শ্রেণিভিত্তিক ফি কাঠামো' : 'Class-wise Fee Structure',
      metric: bn ? `${toBanglaDigits(String(feeStructures.length))} টি খাত` : `${feeStructures.length} fee head(s)`,
      icon: Banknote,
      onExcel: () => exportFeeStructures('excel'),
      onCsv: () => exportFeeStructures('csv'),
      printTo: '/fees',
      empty: feeStructures.length === 0,
    },
    {
      cat: bn ? 'ভর্তি ও পরিচিতি' : 'Admissions & Directory',
      title: bn ? 'ভর্তি অনুসন্ধান পাইপলাইন' : 'Admission Enquiries',
      metric: bn ? `${toBanglaDigits(String(enquiries.length))} টি অনুসন্ধান` : `${enquiries.length} enquiry(s)`,
      icon: Users,
      onExcel: () => exportEnquiries('excel'),
      onCsv: () => exportEnquiries('csv'),
      printTo: '/enquiries',
      empty: enquiries.length === 0,
    },
    {
      cat: bn ? 'অডিট' : 'Audit',
      title: bn ? 'কার্যক্রম ও অডিট লগ' : 'Activity & Audit Trail',
      metric: bn ? `${toBanglaDigits(String(auditEvents.length))} টি রেকর্ড` : `${auditEvents.length} event(s)`,
      icon: Activity,
      onExcel: () => exportAudit('excel'),
      onCsv: () => exportAudit('csv'),
      printTo: '/users',
      empty: auditEvents.length === 0,
    },
  ];

  const quickChips = [
    { label: bn ? 'শিক্ষার্থী (.xls)' : 'Students (.xls)', onClick: () => exportStudents('excel'), disabled: activeStudents.length === 0 },
    { label: bn ? 'শিক্ষার্থী (.csv)' : 'Students (.csv)', onClick: () => exportStudents('csv'), disabled: activeStudents.length === 0 },
    { label: bn ? 'ফলাফল (.xls)' : 'Results (.xls)', onClick: () => exportResults('excel'), disabled: results.length === 0 },
    { label: bn ? 'ফি আদায় (.xls)' : 'Fees (.xls)', onClick: () => exportFees('excel'), disabled: fees.length === 0 },
    { label: bn ? 'বকেয়া (.csv)' : 'Dues (.csv)', onClick: () => exportDues('csv'), disabled: finance.topDues.length === 0 },
    { label: bn ? 'ভর্তি অনুসন্ধান (.xls)' : 'Enquiries (.xls)', onClick: () => exportEnquiries('excel'), disabled: enquiries.length === 0 },
    { label: bn ? 'অডিট লগ (.csv)' : 'Audit Log (.csv)', onClick: () => exportAudit('csv'), disabled: auditEvents.length === 0 },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 space-y-3">
        <div>
          <h2 className="text-base font-semibold">
            {bn ? `রিপোর্টস ও এক্সপোর্ট হাব (${toBanglaDigits(year)})` : `Reports & Export Hub (${year})`}
          </h2>
          <p className="text-xs text-[#526B73] mt-0.5">
            {bn
              ? 'সকল রিপোর্ট সরাসরি লোকাল IndexedDB রেকর্ড থেকে তৈরি হয়। এক ক্লিকে Excel (.xls), CSV বা প্রিন্ট ভিউ চালু করুন।'
              : 'All reports are generated live from real IndexedDB records with one-click Excel (.xls), CSV, and print views.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-semibold text-[#526B73] mr-1">{bn ? 'দ্রুত এক্সপোর্ট:' : 'Quick Exports:'}</span>
          {quickChips.map((chip) => (
            <button
              key={chip.label}
              onClick={chip.onClick}
              disabled={chip.disabled}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#0E5A61]/30 bg-[#E6F1F2]/60 dark:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8] text-[11px] font-medium hover:bg-[#0E5A61] hover:text-white transition disabled:opacity-35 disabled:hover:bg-[#E6F1F2]/60 disabled:hover:text-[#0E5A61]"
            >
              <Download className="w-3 h-3" />
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.title}
              className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0E5A61] dark:text-[#7CD0D8]">
                    {c.cat}
                  </span>
                  <h3 className="text-sm font-bold mt-0.5">{c.title}</h3>
                  <p className="text-xs font-mono text-[#526B73] mt-1">{c.empty ? (bn ? 'কোনো রেকর্ড নেই' : 'No records yet') : c.metric}</p>
                </div>
                <div className="w-9 h-9 rounded-lg bg-[#E6F1F2] dark:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E4ECEE] dark:border-[#21363E]">
                <button
                  onClick={c.onExcel}
                  disabled={c.empty}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0E5A61] text-white text-[11px] font-medium hover:bg-[#0A4349] disabled:opacity-40"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Excel
                </button>
                <button
                  onClick={c.onCsv}
                  disabled={c.empty}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-[11px] font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <Link
                  to={c.printTo}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-[11px] font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] ml-auto"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {bn ? 'খুলুন / প্রিন্ট' : 'Open / Print'}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
