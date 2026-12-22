import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Banknote,
  Copy,
  History,
  Layers,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { FeeFrequency, FeeRecord, FeeStructureRecord, Language } from '../../domain/types';
import { calculateFinanceSummary, formatCurrency } from '../../domain/finance';
import { FEE_RECEIPT_TEMPLATES, FeeReceiptTemplateId } from '../../domain/printThemes';
import { generateId, normalizeDigits, nowIso, toBanglaDigits } from '../../domain/utils';
import { schoolRepo } from '../../data/repositories/SchoolRepository';
import { PrintToolbar } from '../../components/PrintToolbar';
import { FeeReceiptTemplate } from '../../print/FeeReceiptTemplate';

const FEE_TYPES = [
  { value: 'Tuition Fee', bn: 'বেতন (মাসিক)' },
  { value: 'Admission Fee', bn: 'ভর্তি ফি' },
  { value: 'Exam Fee', bn: 'পরীক্ষার ফি' },
  { value: 'Session Fee', bn: 'সেশন ফি' },
  { value: 'Lab / Practical Fee', bn: 'ব্যবহারিক ফি' },
  { value: 'Library / Sports Fee', bn: 'লাইব্রেরি / ক্রীড়া ফি' },
  { value: 'Other Fee', bn: 'অন্যান্য ফি' },
];

export const FeesPage: React.FC = () => {
  const { settings, students, fees, feeStructures, feeDeletionLogs, expenses, refreshAll, toast, currentActor } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const bn = settings.language === 'bn';
  const currency = settings.currencySymbol || '৳';
  const fmtMoney = (n: number) => formatCurrency(n, currency, bn);

  const [tab, setTab] = useState<'ledger' | 'structures' | 'deletions'>('ledger');
  const [search, setSearch] = useState(searchParams.get('receipt') || '');
  const [collectOpen, setCollectOpen] = useState(false);
  const [slipFee, setSlipFee] = useState<FeeRecord | null>(null);
  const [receiptTemplateId, setReceiptTemplateId] = useState<FeeReceiptTemplateId>('standard-receipt');
  const [receiptColor, setReceiptColor] = useState<string>('#0E5A61');
  const [receiptLang, setReceiptLang] = useState<Language>(settings.language);
  const [deleteTarget, setDeleteTarget] = useState<FeeRecord | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  // Fee Structure state
  const [structClassFilter, setStructClassFilter] = useState('ALL');
  const [structYearFilter, setStructYearFilter] = useState(settings.academicYear);
  const [structModalOpen, setStructModalOpen] = useState(false);
  const [editingStruct, setEditingStruct] = useState<FeeStructureRecord | null>(null);
  const [structForm, setStructForm] = useState({
    academicYear: settings.academicYear,
    className: settings.classes[0] || '6',
    title: '',
    feeType: 'Tuition Fee',
    amount: '',
    frequency: 'monthly' as FeeFrequency,
    dueDate: '',
    notes: '',
    active: true,
  });
  const [assignMonth, setAssignMonth] = useState(new Date().toISOString().slice(0, 7));
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyTargetYear, setCopyTargetYear] = useState(String((Number(settings.academicYear) || new Date().getFullYear()) + 1));

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => !s.deletedAt && s.status === 'active' && s.academicYear === settings.academicYear)
        .sort((a, b) => a.className.localeCompare(b.className, 'en', { numeric: true }) || a.roll.localeCompare(b.roll, 'en', { numeric: true })),
    [students, settings.academicYear]
  );

  const [form, setForm] = useState({
    studentId: '',
    feeType: 'Tuition Fee',
    month: new Date().toISOString().slice(0, 7),
    amountDue: '',
    amountPaid: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMethod: 'cash' as FeeRecord['paymentMethod'],
    note: '',
  });

  useEffect(() => {
    const stuId = searchParams.get('student');
    const isNew = searchParams.get('new') === '1';
    const rec = searchParams.get('receipt');
    if (rec) setSearch(rec);
    if (isNew) {
      setForm((prev) => ({
        ...prev,
        studentId: stuId || prev.studentId || activeStudents[0]?.id || '',
      }));
      setCollectOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      next.delete('student');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, activeStudents.length]);

  const finance = useMemo(
    () => calculateFinanceSummary(fees, expenses, settings.academicYear),
    [fees, expenses, settings.academicYear]
  );

  const filteredFees = useMemo(() => {
    const q = normalizeDigits(search.trim()).toLowerCase();
    return fees.filter((f) => {
      if (f.deletedAt) return false;
      if (!q) return true;
      return (
        normalizeDigits(f.receiptNo).toLowerCase().includes(q) ||
        f.studentName.toLowerCase().includes(q) ||
        normalizeDigits(f.roll).toLowerCase().includes(q) ||
        f.feeType.toLowerCase().includes(q)
      );
    });
  }, [fees, search]);

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = activeStudents.find((s) => s.id === form.studentId);
    if (!stu) {
      toast('error', bn ? 'শিক্ষার্থী নির্বাচন করুন।' : 'Please select a student.');
      return;
    }
    const due = Math.max(0, Number(normalizeDigits(form.amountDue)) || 0);
    const paid = Math.max(0, Number(normalizeDigits(form.amountPaid)) || 0);
    if (due <= 0 && paid <= 0) {
      toast('error', bn ? 'ফি পরিমাণ লিখুন।' : 'Enter a valid fee amount.');
      return;
    }
    const seq = String(fees.length + feeDeletionLogs.length + 1).padStart(4, '0');
    const record: FeeRecord = {
      id: generateId(),
      receiptNo: `RCP-${settings.academicYear}-${seq}`,
      studentId: stu.id,
      studentName: stu.name,
      className: stu.className,
      section: stu.section,
      roll: stu.roll,
      academicYear: settings.academicYear,
      feeType: form.feeType,
      month: form.month,
      amountDue: due || paid,
      amountPaid: paid,
      paymentDate: form.paymentDate,
      paymentMethod: form.paymentMethod,
      note: form.note.trim(),
      createdAt: nowIso(),
      createdBy: currentActor,
    };
    await schoolRepo.saveFee(record, currentActor);
    await refreshAll();
    setCollectOpen(false);
    setSlipFee(record);
    setForm((prev) => ({ ...prev, amountDue: '', amountPaid: '', note: '' }));
    toast('success', bn ? `রসিদ ${record.receiptNo} সংরক্ষিত হয়েছে।` : `Receipt ${record.receiptNo} saved.`);
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    if (!deleteReason.trim()) {
      toast('error', bn ? 'রসিদ মুছে ফেলার কারণ লিখুন।' : 'Deletion reason is required.');
      return;
    }
    try {
      await schoolRepo.deleteFee(deleteTarget.id, deleteReason.trim(), currentActor);
      await refreshAll();
      setDeleteTarget(null);
      setDeleteReason('');
      toast('info', bn ? 'রসিদ মুছে ফেলা হয়েছে এবং লগে সংরক্ষিত।' : 'Fee receipt deleted and logged.');
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const filteredStructures = useMemo(
    () =>
      feeStructures.filter(
        (fs) =>
          (structYearFilter === 'ALL' || fs.academicYear === structYearFilter) &&
          (structClassFilter === 'ALL' || fs.className === structClassFilter)
      ),
    [feeStructures, structYearFilter, structClassFilter]
  );

  const structYears = useMemo(() => {
    const s = new Set<string>([settings.academicYear, ...feeStructures.map((f) => f.academicYear)]);
    return Array.from(s).sort().reverse();
  }, [settings.academicYear, feeStructures]);

  const openAddStruct = () => {
    setEditingStruct(null);
    setStructForm({
      academicYear: settings.academicYear,
      className: settings.classes[0] || '6',
      title: '',
      feeType: 'Tuition Fee',
      amount: '',
      frequency: 'monthly',
      dueDate: '',
      notes: '',
      active: true,
    });
    setStructModalOpen(true);
  };

  const openEditStruct = (fs: FeeStructureRecord) => {
    setEditingStruct(fs);
    setStructForm({
      academicYear: fs.academicYear,
      className: fs.className,
      title: fs.title,
      feeType: fs.feeType,
      amount: String(fs.amount),
      frequency: fs.frequency,
      dueDate: fs.dueDate || '',
      notes: fs.notes || '',
      active: fs.active,
    });
    setStructModalOpen(true);
  };

  const handleSaveStruct = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(normalizeDigits(structForm.amount)) || 0);
    if (!structForm.title.trim() || amt <= 0) {
      toast('error', bn ? 'ফি শিরোনাম ও সঠিক পরিমাণ লিখুন।' : 'Enter a valid fee title and amount.');
      return;
    }
    const ts = nowIso();
    await schoolRepo.saveFeeStructure(
      {
        id: editingStruct?.id ?? generateId(),
        academicYear: structForm.academicYear.trim() || settings.academicYear,
        className: structForm.className,
        title: structForm.title.trim(),
        feeType: structForm.feeType,
        amount: amt,
        frequency: structForm.frequency,
        dueDate: structForm.dueDate || undefined,
        notes: structForm.notes.trim() || undefined,
        active: structForm.active,
        createdAt: editingStruct?.createdAt ?? ts,
        updatedAt: ts,
      },
      currentActor
    );
    await refreshAll();
    setStructModalOpen(false);
    toast('success', bn ? 'ফি কাঠামো সংরক্ষিত হয়েছে।' : 'Fee structure saved.');
  };

  const handleBulkAssign = async (fs: FeeStructureRecord) => {
    try {
      const res = await schoolRepo.bulkAssignFeeStructure(fs.id, fs.frequency === 'monthly' ? assignMonth : undefined, currentActor);
      await refreshAll();
      toast(
        res.created > 0 ? 'success' : 'info',
        bn
          ? `${toBanglaDigits(res.created)} জন শিক্ষার্থীর নামে ফি বরাদ্দ হয়েছে (${toBanglaDigits(res.skipped)} টি ডুপ্লিকেট বাদ)`
          : `Assigned to ${res.created} student(s); skipped ${res.skipped} duplicate(s).`
      );
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleCopyNextYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const src = structYearFilter === 'ALL' ? settings.academicYear : structYearFilter;
      const res = await schoolRepo.copyFeeStructuresToYear(src, copyTargetYear, currentActor);
      await refreshAll();
      setCopyOpen(false);
      setStructYearFilter(copyTargetYear.trim());
      toast(
        res.cloned > 0 ? 'success' : 'info',
        bn
          ? `${src} থেকে ${copyTargetYear}-এ ${toBanglaDigits(res.cloned)} টি ফি খাত কপি হয়েছে (${toBanglaDigits(res.skipped)} টি ডুপ্লিকেট বাদ)`
          : `Copied ${res.cloned} fee head(s) to ${copyTargetYear}; skipped ${res.skipped} duplicate(s).`
      );
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'মোট আদায়কৃত ফি' : 'Total Collected'}</p>
          <p className="mt-1 text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">{fmtMoney(finance.collectedFees)}</p>
        </div>
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'মোট বকেয়া ফি' : 'Total Pending Dues'}</p>
          <p className="mt-1 text-2xl font-bold font-mono text-amber-700 dark:text-amber-400">{fmtMoney(finance.pendingDues)}</p>
        </div>
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'রসিদ সংখ্যা / মোছা লগ' : 'Active Receipts / Deletion Log'}</p>
          <p className="mt-1 text-2xl font-bold font-mono text-[#0E5A61] dark:text-[#7CD0D8]">
            {bn ? `${toBanglaDigits(filteredFees.length)} / ${toBanglaDigits(feeDeletionLogs.length)}` : `${filteredFees.length} / ${feeDeletionLogs.length}`}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTab('ledger')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${tab === 'ledger' ? 'bg-[#0E5A61] text-white' : 'border border-[#D4DEE1] dark:border-[#274049]'}`}
          >
            <Banknote className="w-3.5 h-3.5" />
            {bn ? 'ফি আদায় তালিকা' : 'Fee Receipts'}
          </button>
          <button
            onClick={() => setTab('structures')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${tab === 'structures' ? 'bg-[#0E5A61] text-white' : 'border border-[#D4DEE1] dark:border-[#274049]'}`}
          >
            <Layers className="w-3.5 h-3.5" />
            {bn ? `ফি কাঠামো (${toBanglaDigits(feeStructures.length)})` : `Fee Structure (${feeStructures.length})`}
          </button>
          <button
            onClick={() => setTab('deletions')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${tab === 'deletions' ? 'bg-[#0E5A61] text-white' : 'border border-[#D4DEE1] dark:border-[#274049]'}`}
          >
            <History className="w-3.5 h-3.5" />
            {bn ? `মুছে ফেলার লগ (${toBanglaDigits(feeDeletionLogs.length)})` : `Deletion Log (${feeDeletionLogs.length})`}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'ledger' && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#526B73] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={bn ? 'রসিদ / রোল / নাম…' : 'Receipt / roll / name…'}
                className="pl-8 pr-3 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] text-xs w-52"
              />
            </div>
          )}
          {tab === 'structures' && (
            <>
              <button
                onClick={() => setCopyOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0E5A61]/40 text-[#0E5A61] dark:text-[#7CD0D8] text-xs font-medium hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35]"
              >
                <Copy className="w-3.5 h-3.5" />
                {bn ? 'পরবর্তী বছরে কপি' : 'Copy to Next Year'}
              </button>
              <button
                onClick={openAddStruct}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349]"
              >
                <Plus className="w-3.5 h-3.5" />
                {bn ? 'নতুন ফি খাত' : 'Add Fee Head'}
              </button>
            </>
          )}
          {tab !== 'structures' && (
            <button
              onClick={() => {
                setForm((prev) => ({ ...prev, studentId: prev.studentId || activeStudents[0]?.id || '' }));
                setCollectOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349]"
            >
              <Plus className="w-3.5 h-3.5" />
              {bn ? 'দ্রুত ফি আদায়' : 'Collect Fee'}
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl overflow-hidden">
        {tab === 'ledger' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-[#526B73]">
                <tr>
                  <th className="text-left px-3 py-2.5">{bn ? 'রসিদ নং' : 'Receipt'}</th>
                  <th className="text-left px-3 py-2.5">{bn ? 'তারিখ' : 'Date'}</th>
                  <th className="text-left px-3 py-2.5">{bn ? 'শিক্ষার্থী' : 'Student'}</th>
                  <th className="text-left px-3 py-2.5">{bn ? 'ফি ধরন' : 'Fee Type'}</th>
                  <th className="text-right px-3 py-2.5">{bn ? 'ধার্য' : 'Due'}</th>
                  <th className="text-right px-3 py-2.5">{bn ? 'জমা' : 'Paid'}</th>
                  <th className="text-right px-3 py-2.5">{bn ? 'বকেয়া' : 'Balance'}</th>
                  <th className="text-right px-3 py-2.5">{bn ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                {filteredFees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[#526B73]">
                      {bn ? 'কোনো ফি রসিদ পাওয়া যায়নি।' : 'No fee receipts recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  filteredFees.map((f) => {
                    const bal = Math.max(0, f.amountDue - f.amountPaid);
                    return (
                      <tr key={f.id} className="hover:bg-[#F4F7F8]/60 dark:hover:bg-[#1B2E35]/40">
                        <td className="px-3 py-2 font-mono font-semibold">{f.receiptNo}</td>
                        <td className="px-3 py-2 font-mono">{f.paymentDate}</td>
                        <td className="px-3 py-2">
                          <div className="font-medium">{f.studentName}</div>
                          <div className="text-[10px] text-[#526B73]">{f.className}-{f.section} · Roll {f.roll}</div>
                        </td>
                        <td className="px-3 py-2">
                          {f.feeType} {f.month ? <span className="text-[#526B73] font-mono text-[10px]">({f.month})</span> : null}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">{fmtMoney(f.amountDue)}</td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-700 dark:text-emerald-400 font-semibold">{fmtMoney(f.amountPaid)}</td>
                        <td className="px-3 py-2 text-right font-mono text-amber-700 dark:text-amber-400">{fmtMoney(bal)}</td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <button
                            onClick={() => setSlipFee(f)}
                            className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8]"
                            title={bn ? 'ফি স্লিপ প্রিন্ট' : 'Print Fee Slip'}
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setDeleteTarget(f);
                              setDeleteReason('');
                            }}
                            className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                            title={bn ? 'মুছে ফেলুন (কারণ সহ)' : 'Delete with reason'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : tab === 'structures' ? (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={structYearFilter}
                  onChange={(e) => setStructYearFilter(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5"
                >
                  <option value="ALL">{bn ? 'সকল বছর' : 'All Years'}</option>
                  {structYears.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <select
                  value={structClassFilter}
                  onChange={(e) => setStructClassFilter(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5"
                >
                  <option value="ALL">{bn ? 'সকল শ্রেণি' : 'All Classes'}</option>
                  {settings.classes.map((c) => (
                    <option key={c} value={c}>{bn ? `শ্রেণি ${c}` : `Class ${c}`}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#526B73]">{bn ? 'মাসিক বরাদ্দের মাস:' : 'Bulk Assign Month:'}</span>
                <input
                  type="month"
                  value={assignMonth}
                  onChange={(e) => setAssignMonth(e.target.value)}
                  className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1"
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-[#D4DEE1] dark:border-[#274049] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-[#526B73]">
                  <tr>
                    <th className="text-left px-3 py-2.5">{bn ? 'শিক্ষাবর্ষ' : 'Year'}</th>
                    <th className="text-left px-3 py-2.5">{bn ? 'শ্রেণি' : 'Class'}</th>
                    <th className="text-left px-3 py-2.5">{bn ? 'ফি খাতের নাম' : 'Fee Head'}</th>
                    <th className="text-left px-3 py-2.5">{bn ? 'ধরন / পুনরাবৃত্তি' : 'Type / Frequency'}</th>
                    <th className="text-right px-3 py-2.5">{bn ? 'পরিমাণ' : 'Amount'}</th>
                    <th className="text-left px-3 py-2.5">{bn ? 'অবস্থা' : 'Status'}</th>
                    <th className="text-right px-3 py-2.5">{bn ? 'অ্যাকশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                  {filteredStructures.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#526B73]">
                        {bn ? 'কোনো শ্রেণিভিত্তিক ফি খাত যোগ করা হয়নি।' : 'No class-wise fee heads configured yet.'}
                      </td>
                    </tr>
                  ) : (
                    filteredStructures.map((fs) => (
                      <tr key={fs.id} className="hover:bg-[#F4F7F8]/60 dark:hover:bg-[#1B2E35]/40">
                        <td className="px-3 py-2 font-mono">{fs.academicYear}</td>
                        <td className="px-3 py-2 font-semibold">{bn ? `শ্রেণি ${fs.className}` : `Class ${fs.className}`}</td>
                        <td className="px-3 py-2">
                          <div className="font-medium">{fs.title}</div>
                          {fs.notes && <div className="text-[10px] text-[#526B73]">{fs.notes}</div>}
                        </td>
                        <td className="px-3 py-2 capitalize">
                          {fs.feeType} · <span className="text-[#526B73]">{fs.frequency.replace('_', ' ')}</span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-[#0E5A61] dark:text-[#7CD0D8]">{fmtMoney(fs.amount)}</td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${fs.active ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-slate-200 text-slate-700'}`}>
                            {fs.active ? (bn ? 'সক্রিয়' : 'Active') : (bn ? 'নিষ্ক্রিয়' : 'Inactive')}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap space-x-1">
                          <button
                            onClick={() => handleBulkAssign(fs)}
                            disabled={!fs.active}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0E5A61] text-white text-[11px] font-medium hover:bg-[#0A4349] disabled:opacity-40"
                            title={bn ? 'সক্রিয় শিক্ষার্থীদের নামে একত্রে বরাদ্দ করুন (ডুপ্লিকেট বাদ দিয়ে)' : 'Bulk assign to active students (skipping duplicates)'}
                          >
                            <UserPlus className="w-3 h-3" />
                            {bn ? 'বরাদ্দ' : 'Bulk Assign'}
                          </button>
                          <button
                            onClick={() => openEditStruct(fs)}
                            className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35]"
                            title={bn ? 'সম্পাদনা' : 'Edit'}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async () => {
                              await schoolRepo.deleteFeeStructure(fs.id, currentActor);
                              await refreshAll();
                              toast('info', bn ? 'ফি খাত মুছে ফেলা হয়েছে।' : 'Fee head removed.');
                            }}
                            className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                            title={bn ? 'মুছে ফেলুন' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-[#526B73]">
                <tr>
                  <th className="text-left px-3 py-2.5">{bn ? 'রসিদ নং' : 'Receipt'}</th>
                  <th className="text-left px-3 py-2.5">{bn ? 'শিক্ষার্থী' : 'Student'}</th>
                  <th className="text-right px-3 py-2.5">{bn ? 'পরিমাণ' : 'Amount'}</th>
                  <th className="text-left px-3 py-2.5">{bn ? 'কারণ' : 'Reason'}</th>
                  <th className="text-left px-3 py-2.5">{bn ? 'মুছেছেন ও সময়' : 'Deleted By / At'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                {feeDeletionLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[#526B73]">
                      {bn ? 'কোনো মোছা ফি রসিদের লগ নেই।' : 'No deleted fee receipts logged.'}
                    </td>
                  </tr>
                ) : (
                  feeDeletionLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 font-mono">{l.receiptNo}</td>
                      <td className="px-3 py-2 font-medium">{l.studentName}</td>
                      <td className="px-3 py-2 text-right font-mono text-rose-700 dark:text-rose-400">{fmtMoney(l.amountPaid)}</td>
                      <td className="px-3 py-2">{l.reason}</td>
                      <td className="px-3 py-2 font-mono text-[10px] text-[#526B73]">
                        {l.deletedBy} · {new Date(l.deletedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Collect Fee Modal */}
      {collectOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <div className="w-full max-w-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">{bn ? 'দ্রুত ফি আদায়' : 'Collect Fee'}</h3>
              <button onClick={() => setCollectOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCollect} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'শিক্ষার্থী *' : 'Student *'}</label>
                <select
                  required
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                >
                  <option value="">{bn ? 'নির্বাচন করুন…' : 'Select student…'}</option>
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      Class {s.className}-{s.section} | Roll {s.roll} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              {(() => {
                const selectedStu = activeStudents.find((s) => s.id === form.studentId);
                const matchingHeads = selectedStu
                  ? feeStructures.filter(
                      (fs) =>
                        fs.active &&
                        fs.academicYear === selectedStu.academicYear &&
                        fs.className === selectedStu.className
                    )
                  : [];
                if (matchingHeads.length === 0) return null;
                return (
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-[#526B73]">
                      {bn ? 'কনফিগারকৃত ফি খাত থেকে দ্রুত নির্বাচন:' : 'Quick-fill from class fee heads:'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {matchingHeads.map((fs) => (
                        <button
                          key={fs.id}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              feeType: fs.feeType,
                              amountDue: String(fs.amount),
                              amountPaid: String(fs.amount),
                              note: fs.title,
                            }))
                          }
                          className="px-2 py-1 rounded-md border border-[#0E5A61]/30 bg-[#E6F1F2]/60 dark:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8] text-[11px] font-medium hover:bg-[#0E5A61] hover:text-white transition"
                        >
                          {fs.title} · {fmtMoney(fs.amount)}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'ফি ধরন' : 'Fee Type'}</label>
                  <select
                    value={form.feeType}
                    onChange={(e) => setForm({ ...form, feeType: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  >
                    {FEE_TYPES.map((ft) => (
                      <option key={ft.value} value={ft.value}>{bn ? `${ft.bn} (${ft.value})` : ft.value}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মাস' : 'Month'}</label>
                  <input
                    type="month"
                    value={form.month}
                    onChange={(e) => setForm({ ...form, month: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? `ধার্য পরিমাণ (${currency})` : `Amount Due (${currency})`}</label>
                  <input
                    required
                    value={form.amountDue}
                    onChange={(e) => setForm({ ...form, amountDue: e.target.value })}
                    placeholder="500"
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? `জমা পরিমাণ (${currency})` : `Amount Paid (${currency})`}</label>
                  <input
                    required
                    value={form.amountPaid}
                    onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
                    placeholder="500"
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'তারিখ' : 'Payment Date'}</label>
                  <input
                    type="date"
                    value={form.paymentDate}
                    onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মাধ্যম' : 'Method'}</label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as FeeRecord['paymentMethod'] })}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  >
                    <option value="cash">Cash (নগদ)</option>
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="bank">Bank</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মন্তব্য' : 'Note'}</label>
                <input
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCollectOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049]">
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white font-medium">
                  {bn ? 'সংরক্ষণ ও স্লিপ দেখুন' : 'Save & View Slip'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Reason Modal */}
      {deleteTarget && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <form onSubmit={handleConfirmDelete} className="w-full max-w-md bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 space-y-3 shadow-xl animate-modal-slide-in">
            <h3 className="text-base font-semibold text-rose-700 dark:text-rose-400">
              {bn ? `রসিদ মুছুন: ${deleteTarget.receiptNo}` : `Delete Receipt: ${deleteTarget.receiptNo}`}
            </h3>
            <p className="text-xs text-[#526B73]">
              {bn
                ? 'অডিট নিরাপত্তার জন্য রসিদ মুছে ফেলার কারণ লেখা বাধ্যতামূলক। এটি ফি ডিলিশন লগে স্থায়ীভাবে সংরক্ষিত থাকবে।'
                : 'For audit safety, a deletion reason is mandatory and will be permanently recorded in the Fee Deletion Log.'}
            </p>
            <textarea
              required
              rows={3}
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder={bn ? 'কারণ লিখুন (যেমন: ভুল এন্ট্রি / ডুপ্লিকেট রসিদ)…' : 'Enter reason (e.g., duplicate entry / wrong amount)…'}
              className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] p-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs">
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium">
                {bn ? 'নিশ্চিতভাবে মুছুন' : 'Confirm Delete'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Fee Slip */}
      {slipFee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4 overflow-y-auto animate-modal-backdrop print:static print:bg-transparent print:backdrop-blur-none print:p-0 print:block">
          <div className="w-full max-w-2xl bg-white dark:bg-[#15242A] rounded-xl shadow-2xl border border-[#D4DEE1] dark:border-[#274049] overflow-hidden animate-modal-slide-in print:max-w-none print:shadow-none print:border-0 print:rounded-none print:bg-white">
            <div className="no-print px-4 py-3 bg-[#0A4349] text-white flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">
                {receiptLang === 'bn' ? 'ফি রসিদ প্রিভিউ' : 'Fee Receipt Preview'} — {slipFee.receiptNo}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white text-[#0A4349] text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {receiptLang === 'bn' ? 'প্রিন্ট করুন' : 'Print'}
                </button>
                <button onClick={() => setSlipFee(null)} className="p-1 hover:bg-white/10 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="no-print p-3 bg-[#F4F7F8] dark:bg-[#0F1A1E] border-b border-[#D4DEE1] dark:border-[#274049]">
              <PrintToolbar
                lang={receiptLang}
                onToggleLang={() => setReceiptLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                templates={FEE_RECEIPT_TEMPLATES}
                selectedTemplate={receiptTemplateId}
                onSelectTemplate={setReceiptTemplateId}
                primaryColor={receiptColor}
                onChangeColor={setReceiptColor}
                compact
              />
            </div>
            <div className="p-5 bg-[#E9EEF0] print:p-0 print:bg-white">
              <FeeReceiptTemplate
                fee={slipFee}
                settings={settings}
                templateId={receiptTemplateId}
                primaryColor={receiptColor}
                langOverride={receiptLang}
              />
            </div>
          </div>
        </div>
      )}

      {/* Fee Structure Modal */}
      {structModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <div className="w-full max-w-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">
                {editingStruct ? (bn ? 'ফি খাত সম্পাদনা' : 'Edit Fee Head') : (bn ? 'নতুন শ্রেণিভিত্তিক ফি খাত' : 'Add Fee Head')}
              </h3>
              <button onClick={() => setStructModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveStruct} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'শিক্ষাবর্ষ' : 'Academic Year'}</label>
                  <input
                    required
                    value={structForm.academicYear}
                    onChange={(e) => setStructForm({ ...structForm, academicYear: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'শ্রেণি' : 'Class'}</label>
                  <select
                    value={structForm.className}
                    onChange={(e) => setStructForm({ ...structForm, className: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  >
                    {settings.classes.map((c) => (
                      <option key={c} value={c}>{bn ? `শ্রেণি ${c}` : `Class ${c}`}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'ফি খাতের নাম *' : 'Fee Head Title *'}</label>
                <input
                  required
                  value={structForm.title}
                  onChange={(e) => setStructForm({ ...structForm, title: e.target.value })}
                  placeholder={bn ? 'যেমন: মাসিক টিউশন ফি' : 'e.g. Monthly Tuition Fee'}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'ফি ধরন' : 'Category'}</label>
                  <select
                    value={structForm.feeType}
                    onChange={(e) => setStructForm({ ...structForm, feeType: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  >
                    {FEE_TYPES.map((ft) => (
                      <option key={ft.value} value={ft.value}>{bn ? `${ft.bn} (${ft.value})` : ft.value}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'পুনরাবৃত্তি' : 'Frequency'}</label>
                  <select
                    value={structForm.frequency}
                    onChange={(e) => setStructForm({ ...structForm, frequency: e.target.value as FeeFrequency })}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  >
                    <option value="monthly">{bn ? 'মাসিক (Monthly)' : 'Monthly'}</option>
                    <option value="annual">{bn ? 'বার্ষিক (Annual)' : 'Annual'}</option>
                    <option value="exam">{bn ? 'পরীক্ষাভিত্তিক (Exam)' : 'Exam'}</option>
                    <option value="one_time">{bn ? 'এককালীন (One Time)' : 'One Time'}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? `পরিমাণ (${currency}) *` : `Amount (${currency}) *`}</label>
                  <input
                    required
                    value={structForm.amount}
                    onChange={(e) => setStructForm({ ...structForm, amount: e.target.value })}
                    placeholder="500"
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'শেষ তারিখ (ঐচ্ছিক)' : 'Due Date (Optional)'}</label>
                  <input
                    type="date"
                    value={structForm.dueDate}
                    onChange={(e) => setStructForm({ ...structForm, dueDate: e.target.value })}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'নোট' : 'Notes'}</label>
                <input
                  value={structForm.notes}
                  onChange={(e) => setStructForm({ ...structForm, notes: e.target.value })}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  checked={structForm.active}
                  onChange={(e) => setStructForm({ ...structForm, active: e.target.checked })}
                />
                <span>{bn ? 'সক্রিয় ফি খাত' : 'Active fee head'}</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setStructModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049]">
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white font-medium">
                  {bn ? 'সংরক্ষণ করুন' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Copy to Next Year Modal */}
      {copyOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <form onSubmit={handleCopyNextYear} className="w-full max-w-md bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 space-y-3 shadow-xl animate-modal-slide-in">
            <h3 className="text-base font-semibold">
              {bn ? 'পরবর্তী বছরে ফি কাঠামো কপি করুন' : 'Copy Fee Structure to Next Year'}
            </h3>
            <p className="text-xs text-[#526B73]">
              {bn
                ? `উৎস বছর (${structYearFilter === 'ALL' ? settings.academicYear : structYearFilter}) থেকে সকল সক্রিয় ফি খাত নতুন বছরে ক্লোন হবে। ডুপ্লিকেট খাত স্বয়ংক্রিয়ভাবে বাদ দেওয়া হবে।`
                : `Clones all active fee heads from ${structYearFilter === 'ALL' ? settings.academicYear : structYearFilter} into the target year while automatically skipping duplicates.`}
            </p>
            <div>
              <label className="block text-xs font-medium text-[#526B73] mb-1">{bn ? 'লক্ষ্য শিক্ষাবর্ষ' : 'Target Academic Year'}</label>
              <input
                required
                value={copyTargetYear}
                onChange={(e) => setCopyTargetYear(e.target.value)}
                className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCopyOpen(false)} className="px-4 py-1.5 rounded-lg border border-[#D4DEE1] text-xs">
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#0E5A61] text-white text-xs font-medium">
                {bn ? 'কপি করুন' : 'Clone Fee Heads'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
