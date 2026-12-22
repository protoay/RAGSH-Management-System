import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  Pencil,
  Plus,
  Printer,
  Search,
  Settings2,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { EnquiryRecord, EnquiryStatus } from '../../domain/types';
import { computeEnquiryFormNetFee } from '../../domain/enquiries';
import { formatCurrency } from '../../domain/finance';
import { generateId, normalizeDigits, nowIso, toBanglaDigits } from '../../domain/utils';
import { schoolRepo } from '../../data/repositories/SchoolRepository';

const STATUS_META: Record<EnquiryStatus, { bn: string; en: string; badge: string }> = {
  new: { bn: 'নতুন', en: 'New', badge: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' },
  form_issued: { bn: 'ফর্ম ইস্যু', en: 'Form Issued', badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' },
  follow_up: { bn: 'ফলো-আপ', en: 'Follow Up', badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  converted: { bn: 'ভর্তি সম্পন্ন', en: 'Converted', badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  closed: { bn: 'বন্ধ', en: 'Closed', badge: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};

export const EnquiriesPage: React.FC = () => {
  const { settings, updateSettings, enquiries, students, refreshAll, toast, currentActor } = useApp();
  const navigate = useNavigate();
  const bn = settings.language === 'bn';
  const currency = settings.currencySymbol || '৳';
  const fmtMoney = (n: number) => formatCurrency(n, currency, bn);
  const schoolName = (bn ? settings.schoolNameBn || settings.schoolName : settings.schoolName || settings.schoolNameBn) || (bn ? 'স্কুল ম্যানেজমেন্ট সিস্টেম' : 'School Management System');

  const [statusFilter, setStatusFilter] = useState<'ALL' | EnquiryStatus>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnquiryRecord | null>(null);
  const [feeConfigOpen, setFeeConfigOpen] = useState(false);
  const [feeDraft, setFeeDraft] = useState<Record<string, number>>(settings.enquiryFormFees ?? {});
  const [printTarget, setPrintTarget] = useState<EnquiryRecord | null>(null);
  const [convertTarget, setConvertTarget] = useState<EnquiryRecord | null>(null);
  const [convertForm, setConvertForm] = useState({ section: settings.sections[0] || 'A', roll: '1', admissionNo: '' });

  const getClassFormFee = (cls: string) => Number(settings.enquiryFormFees?.[cls] ?? 0);

  const [form, setForm] = useState({
    studentName: '',
    fatherName: '',
    motherName: '',
    mobile: '',
    desiredClass: settings.classes[0] || '6',
    group: '',
    dateOfBirth: '',
    previousSchool: '',
    address: '',
    status: 'new' as EnquiryStatus,
    formIssued: false,
    formFee: String(getClassFormFee(settings.classes[0] || '6')),
    discountAmount: '0',
    discountReason: '',
    followUpDate: '',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = normalizeDigits(search.trim()).toLowerCase();
    return enquiries.filter((e) => {
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.enquiryNo.toLowerCase().includes(q) ||
        e.studentName.toLowerCase().includes(q) ||
        e.fatherName.toLowerCase().includes(q) ||
        normalizeDigits(e.mobile).toLowerCase().includes(q) ||
        e.desiredClass.toLowerCase().includes(q)
      );
    });
  }, [enquiries, statusFilter, search]);

  const counts = useMemo(() => {
    const res: Record<string, number> = { all: enquiries.length, new: 0, form_issued: 0, follow_up: 0, converted: 0, closed: 0 };
    for (const e of enquiries) res[e.status] = (res[e.status] || 0) + 1;
    return res;
  }, [enquiries]);

  const openAdd = () => {
    const defaultCls = settings.classes[0] || '6';
    setEditing(null);
    setForm({
      studentName: '',
      fatherName: '',
      motherName: '',
      mobile: '',
      desiredClass: defaultCls,
      group: '',
      dateOfBirth: '',
      previousSchool: '',
      address: '',
      status: 'new',
      formIssued: false,
      formFee: String(getClassFormFee(defaultCls)),
      discountAmount: '0',
      discountReason: '',
      followUpDate: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (e: EnquiryRecord) => {
    setEditing(e);
    setForm({
      studentName: e.studentName,
      fatherName: e.fatherName,
      motherName: e.motherName,
      mobile: e.mobile,
      desiredClass: e.desiredClass,
      group: e.group || '',
      dateOfBirth: e.dateOfBirth || '',
      previousSchool: e.previousSchool || '',
      address: e.address || '',
      status: e.status,
      formIssued: e.formIssued,
      formFee: String(e.formFee),
      discountAmount: String(e.discountAmount),
      discountReason: e.discountReason || '',
      followUpDate: e.followUpDate || '',
      notes: e.notes || '',
    });
    setModalOpen(true);
  };

  const previewFee = computeEnquiryFormNetFee(
    Number(normalizeDigits(form.formFee)) || 0,
    Number(normalizeDigits(form.discountAmount)) || 0
  );

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!form.studentName.trim()) {
      toast('error', bn ? 'শিক্ষার্থীর নাম লিখুন।' : 'Student name is required.');
      return;
    }
    const feeMath = computeEnquiryFormNetFee(
      Number(normalizeDigits(form.formFee)) || 0,
      Number(normalizeDigits(form.discountAmount)) || 0
    );
    const ts = nowIso();
    const seq = String(enquiries.length + 1).padStart(4, '0');
    const nextStatus: EnquiryStatus =
      form.formIssued && form.status === 'new' ? 'form_issued' : form.status;

    const record: EnquiryRecord = {
      id: editing?.id ?? generateId(),
      enquiryNo: editing?.enquiryNo ?? `ENQ-${settings.academicYear}-${seq}`,
      academicYear: editing?.academicYear ?? settings.academicYear,
      studentName: form.studentName.trim(),
      fatherName: form.fatherName.trim(),
      motherName: form.motherName.trim(),
      mobile: normalizeDigits(form.mobile).trim(),
      desiredClass: form.desiredClass,
      section: editing?.section,
      group: form.group || undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      previousSchool: form.previousSchool.trim() || undefined,
      address: form.address.trim() || undefined,
      status: nextStatus,
      formIssued: form.formIssued,
      formFee: feeMath.formFee,
      discountAmount: feeMath.discountAmount,
      discountReason: form.discountReason.trim() || undefined,
      netFormFee: feeMath.netFormFee,
      followUpDate: form.followUpDate || undefined,
      notes: form.notes.trim() || undefined,
      convertedStudentId: editing?.convertedStudentId ?? null,
      createdAt: editing?.createdAt ?? ts,
      updatedAt: ts,
      createdBy: editing?.createdBy ?? currentActor,
    };

    await schoolRepo.saveEnquiry(record, currentActor);
    await refreshAll();
    setModalOpen(false);
    toast('success', bn ? `অনুসন্ধান ${record.enquiryNo} সংরক্ষিত হয়েছে।` : `Enquiry ${record.enquiryNo} saved.`);
  };

  const openConvert = (e: EnquiryRecord) => {
    const sec = e.section || settings.sections[0] || 'A';
    const maxRoll = students
      .filter((s) => !s.deletedAt && s.academicYear === e.academicYear && s.className === e.desiredClass && s.section === sec)
      .reduce((m, s) => Math.max(m, Number(normalizeDigits(s.roll)) || 0), 0);
    setConvertTarget(e);
    setConvertForm({
      section: sec,
      roll: String(maxRoll + 1),
      admissionNo: `${e.academicYear}-${e.desiredClass}-${String(maxRoll + 1).padStart(3, '0')}`,
    });
  };

  const handleConfirmConvert = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!convertTarget) return;
    try {
      const stu = await schoolRepo.convertEnquiryToStudent(convertTarget.id, convertForm, currentActor);
      await refreshAll();
      setConvertTarget(null);
      toast(
        'success',
        bn
          ? `${stu.name}-কে শ্রেণি ${stu.className}-${stu.section}, রোল ${stu.roll}-এ ভর্তি সম্পন্ন হয়েছে।`
          : `Converted ${stu.name} into active Student (Class ${stu.className}-${stu.section}, Roll ${stu.roll}).`
      );
      navigate('/students');
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleSaveFeeConfig = async (ev: React.FormEvent) => {
    ev.preventDefault();
    await updateSettings({ ...settings, enquiryFormFees: feeDraft });
    setFeeConfigOpen(false);
    toast('success', bn ? 'শ্রেণিভিত্তিক ফর্ম ফি সংরক্ষিত হয়েছে।' : 'Class-wise form fees saved.');
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(['all', 'new', 'form_issued', 'follow_up', 'converted'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setStatusFilter(k === 'all' ? 'ALL' : k)}
            className={`text-left rounded-xl p-3.5 border transition ${
              (k === 'all' ? statusFilter === 'ALL' : statusFilter === k)
                ? 'bg-[#0E5A61] text-white border-[#0E5A61]'
                : 'bg-white dark:bg-[#15242A] border-[#D4DEE1] dark:border-[#274049] hover:border-[#0E5A61]'
            }`}
          >
            <p className="text-[11px] opacity-80">
              {k === 'all' ? (bn ? 'মোট অনুসন্ধান' : 'Total Enquiries') : bn ? STATUS_META[k].bn : STATUS_META[k].en}
            </p>
            <p className="mt-1 text-2xl font-bold font-mono">
              {bn ? toBanglaDigits(counts[k] || 0) : counts[k] || 0}
            </p>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#526B73] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={bn ? 'নম্বর / নাম / মোবাইল…' : 'Enquiry no / name / mobile…'}
              className="pl-8 pr-3 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] text-xs w-56"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | EnquiryStatus)}
            className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">{bn ? 'সকল অবস্থা' : 'All Statuses'}</option>
            {(Object.keys(STATUS_META) as EnquiryStatus[]).map((st) => (
              <option key={st} value={st}>{bn ? STATUS_META[st].bn : STATUS_META[st].en}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setFeeDraft(settings.enquiryFormFees ?? {});
              setFeeConfigOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]"
          >
            <Settings2 className="w-3.5 h-3.5" />
            {bn ? 'ফর্ম ফি সেটআপ' : 'Form Fee Setup'}
          </button>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349]"
          >
            <Plus className="w-3.5 h-3.5" />
            {bn ? 'নতুন অনুসন্ধান' : 'New Enquiry'}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-[#526B73]">
              <tr>
                <th className="text-left px-3 py-2.5">{bn ? 'নম্বর' : 'Enquiry No'}</th>
                <th className="text-left px-3 py-2.5">{bn ? 'শিক্ষার্থী ও অভিভাবক' : 'Student / Guardian'}</th>
                <th className="text-left px-3 py-2.5">{bn ? 'কাঙ্ক্ষিত শ্রেণি' : 'Class'}</th>
                <th className="text-right px-3 py-2.5">{bn ? 'ফর্ম ফি / ছাড় / নিট' : 'Form Fee / Disc / Net'}</th>
                <th className="text-left px-3 py-2.5">{bn ? 'অবস্থা' : 'Status'}</th>
                <th className="text-right px-3 py-2.5">{bn ? 'অ্যাকশন' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#526B73]">
                    <ClipboardList className="w-8 h-8 mx-auto mb-2 opacity-35" />
                    {bn ? 'কোনো ভর্তি অনুসন্ধান পাওয়া যায়নি।' : 'No admission enquiries recorded yet.'}
                  </td>
                </tr>
              ) : (
                filtered.map((enq) => {
                  const meta = STATUS_META[enq.status];
                  return (
                    <tr key={enq.id} className="hover:bg-[#F4F7F8]/60 dark:hover:bg-[#1B2E35]/40">
                      <td className="px-3 py-2.5 font-mono font-semibold">{enq.enquiryNo}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold">{enq.studentName}</div>
                        <div className="text-[10px] text-[#526B73]">
                          {enq.fatherName || '—'} · <span className="font-mono">{enq.mobile || '—'}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="px-2 py-0.5 rounded-full bg-[#E6F1F2] dark:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8] font-semibold text-[11px]">
                          {bn ? `শ্রেণি ${enq.desiredClass}` : `Class ${enq.desiredClass}`}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {enq.formIssued ? (
                          <div>
                            <span className="font-bold text-emerald-700 dark:text-emerald-400">{fmtMoney(enq.netFormFee)}</span>
                            {enq.discountAmount > 0 && (
                              <div className="text-[10px] text-[#526B73]">
                                {fmtMoney(enq.formFee)} − {fmtMoney(enq.discountAmount)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#526B73]">{bn ? 'ইস্যু হয়নি' : 'Not issued'}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${meta.badge}`}>
                          {bn ? meta.bn : meta.en}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                        {enq.status !== 'converted' && (
                          <button
                            onClick={() => openConvert(enq)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-medium hover:bg-emerald-700"
                            title={bn ? 'এক ক্লিকে ভর্তি করুন' : 'Convert to Admission'}
                          >
                            <UserCheck className="w-3 h-3" />
                            {bn ? 'ভর্তি করুন' : 'Admit'}
                          </button>
                        )}
                        <button
                          onClick={() => setPrintTarget(enq)}
                          className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8]"
                          title={bn ? 'প্রিন্ট ফর্ম' : 'Print Enquiry Form'}
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openEdit(enq)}
                          className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35]"
                          title={bn ? 'সম্পাদনা' : 'Edit'}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            await schoolRepo.deleteEnquiry(enq.id, currentActor);
                            await refreshAll();
                            toast('info', bn ? 'অনুসন্ধান মুছে ফেলা হয়েছে।' : 'Enquiry deleted.');
                          }}
                          className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                          title={bn ? 'মুছে ফেলুন' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Enquiry Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 overflow-y-auto animate-modal-backdrop">
          <div className="w-full max-w-2xl bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 my-8 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">
                {editing ? (bn ? 'ভর্তি অনুসন্ধান সম্পাদনা' : 'Edit Enquiry') : (bn ? 'নতুন ভর্তি অনুসন্ধান' : 'New Admission Enquiry')}
              </h3>
              <button onClick={() => setModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'শিক্ষার্থীর নাম *' : 'Student Name *'}</label>
                  <input required value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মোবাইল নম্বর' : 'Mobile'}</label>
                  <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="01XXXXXXXXX" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'পিতার নাম' : 'Father Name'}</label>
                  <input value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মাতার নাম' : 'Mother Name'}</label>
                  <input value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'কাঙ্ক্ষিত শ্রেণি' : 'Desired Class'}</label>
                  <select
                    value={form.desiredClass}
                    onChange={(e) => {
                      const cls = e.target.value;
                      setForm({ ...form, desiredClass: cls, formFee: String(getClassFormFee(cls)) });
                    }}
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  >
                    {settings.classes.map((c) => (
                      <option key={c} value={c}>{bn ? `শ্রেণি ${c}` : `Class ${c}`}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'অবস্থা' : 'Status'}</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as EnquiryStatus })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    {(Object.keys(STATUS_META) as EnquiryStatus[]).map((st) => (
                      <option key={st} value={st}>{bn ? STATUS_META[st].bn : STATUS_META[st].en}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'জন্ম তারিখ' : 'DOB'}</label>
                  <input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'ফলো-আপ তারিখ' : 'Follow-up'}</label>
                  <input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
              </div>

              {/* Form Issue & Optional Discount */}
              <div className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-[#F4F7F8] dark:bg-[#1B2E35] p-3 space-y-2.5">
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={form.formIssued} onChange={(e) => setForm({ ...form, formIssued: e.target.checked })} />
                  <span>{bn ? 'ভর্তি ফর্ম ইস্যু করা হয়েছে' : 'Admission Form Issued'}</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#526B73] mb-0.5">{bn ? `ফর্ম ফি (${currency})` : `Form Fee (${currency})`}</label>
                    <input value={form.formFee} onChange={(e) => setForm({ ...form, formFee: e.target.value })} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#526B73] mb-0.5">{bn ? `ছাড় / ডিসকাউন্ট (${currency})` : `Discount (${currency})`}</label>
                    <input value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: e.target.value })} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#526B73] mb-0.5">{bn ? 'নিট প্রদেয়' : 'Net Payable'}</label>
                    <div className="px-2.5 py-1.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-mono font-bold">
                      {fmtMoney(previewFee.netFormFee)}
                    </div>
                  </div>
                </div>
                {Number(normalizeDigits(form.discountAmount)) > 0 && (
                  <div>
                    <label className="block text-[11px] text-[#526B73] mb-0.5">{bn ? 'ছাড়ের কারণ' : 'Discount Reason'}</label>
                    <input value={form.discountReason} onChange={(e) => setForm({ ...form, discountReason: e.target.value })} placeholder={bn ? 'যেমন: ভাই-বোন কোটা / মেধাবী শিক্ষার্থী' : 'e.g. Sibling discount / Merit waiver'} className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'পূর্ববর্তী বিদ্যালয়' : 'Previous School'}</label>
                  <input value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'ঠিকানা' : 'Address'}</label>
                  <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মন্তব্য / নোট' : 'Notes'}</label>
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049]">
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white font-medium">
                  {bn ? 'সংরক্ষণ করুন' : 'Save Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Class-wise Form Fee Setup Modal */}
      {feeConfigOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <form onSubmit={handleSaveFeeConfig} className="w-full max-w-md bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 space-y-3 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{bn ? 'শ্রেণিভিত্তিক ফর্ম ফি নির্ধারণ' : 'Class-wise Form Fee Setup'}</h3>
              <button type="button" onClick={() => setFeeConfigOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
              {settings.classes.map((cls) => (
                <div key={cls} className="flex items-center justify-between gap-3">
                  <span className="font-medium">{bn ? `শ্রেণি ${cls}` : `Class ${cls}`}</span>
                  <div className="flex items-center gap-1.5">
                    <span>{currency}</span>
                    <input
                      type="number"
                      min={0}
                      value={feeDraft[cls] ?? 0}
                      onChange={(e) => setFeeDraft({ ...feeDraft, [cls]: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-28 rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5 font-mono text-right"
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setFeeConfigOpen(false)} className="px-4 py-1.5 rounded-lg border border-[#D4DEE1] text-xs">{bn ? 'বাতিল' : 'Cancel'}</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#0E5A61] text-white text-xs font-medium">{bn ? 'সংরক্ষণ' : 'Save'}</button>
            </div>
          </form>
        </div>
      )}

      {/* One-click Convert to Admission Modal */}
      {convertTarget && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <form onSubmit={handleConfirmConvert} className="w-full max-w-md bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 space-y-3 shadow-xl animate-modal-slide-in">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
              <h3 className="text-base font-semibold">{bn ? 'নতুন ভর্তিতে রূপান্তর করুন' : 'Convert to New Admission'}</h3>
            </div>
            <p className="text-xs text-[#526B73]">
              <strong>{convertTarget.studentName}</strong> — {bn ? `শ্রেণি ${convertTarget.desiredClass} (${convertTarget.academicYear})` : `Class ${convertTarget.desiredClass} (${convertTarget.academicYear})`}
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'শাখা' : 'Section'}</label>
                <select value={convertForm.section} onChange={(e) => setConvertForm({ ...convertForm, section: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                  {settings.sections.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'রোল নম্বর *' : 'Roll Number *'}</label>
                <input required value={convertForm.roll} onChange={(e) => setConvertForm({ ...convertForm, roll: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
              </div>
              <div className="col-span-2">
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'ভর্তি নম্বর' : 'Admission No'}</label>
                <input value={convertForm.admissionNo} onChange={(e) => setConvertForm({ ...convertForm, admissionNo: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setConvertTarget(null)} className="px-4 py-1.5 rounded-lg border border-[#D4DEE1] text-xs">{bn ? 'বাতিল' : 'Cancel'}</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
                {bn ? 'নিশ্চিত ভর্তি করুন' : 'Confirm Admission'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Enquiry Form */}
      {printTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4 overflow-y-auto animate-modal-backdrop print:static print:bg-transparent print:backdrop-blur-none print:p-0 print:block">
          <div className="w-full max-w-2xl bg-white text-[#16313A] rounded-xl p-8 border-2 border-[#0E5A61] space-y-5 shadow-2xl animate-modal-slide-in print:shadow-none print:max-w-none print:rounded-none">
            <div className="flex items-center justify-center gap-4 border-b-2 border-[#0E5A61] pb-4 text-center">
              {settings.logoDataUrl && (
                <img src={settings.logoDataUrl} alt="School Logo" className="w-14 h-14 object-contain" />
              )}
              <div>
                <h2 className="text-xl font-bold">{schoolName}</h2>
                {settings.address && <p className="text-xs text-[#526B73]">{settings.address}</p>}
                {settings.eiin && <p className="text-[11px] font-mono">EIIN: {settings.eiin}</p>}
                <p className="mt-1.5 inline-block px-3 py-0.5 rounded bg-[#0E5A61] text-white text-xs font-semibold">
                  {bn ? 'ভর্তি অনুসন্ধান ও ফর্ম ইস্যু স্লিপ' : 'Admission Enquiry & Form Issue Slip'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
              <div><span className="text-[#526B73] text-xs block">{bn ? 'অনুসন্ধান নং:' : 'Enquiry No:'}</span><strong className="font-mono">{printTarget.enquiryNo}</strong></div>
              <div><span className="text-[#526B73] text-xs block">{bn ? 'শিক্ষাবর্ষ / শ্রেণি:' : 'Year / Desired Class:'}</span><strong>{printTarget.academicYear} · {bn ? `শ্রেণি ${printTarget.desiredClass}` : `Class ${printTarget.desiredClass}`}</strong></div>
              <div><span className="text-[#526B73] text-xs block">{bn ? 'শিক্ষার্থীর নাম:' : 'Student Name:'}</span><strong>{printTarget.studentName}</strong></div>
              <div><span className="text-[#526B73] text-xs block">{bn ? 'মোবাইল:' : 'Mobile:'}</span><span className="font-mono">{printTarget.mobile || '—'}</span></div>
              <div><span className="text-[#526B73] text-xs block">{bn ? 'পিতার নাম:' : 'Father Name:'}</span><span>{printTarget.fatherName || '—'}</span></div>
              <div><span className="text-[#526B73] text-xs block">{bn ? 'মাতার নাম:' : 'Mother Name:'}</span><span>{printTarget.motherName || '—'}</span></div>
              <div><span className="text-[#526B73] text-xs block">{bn ? 'জন্ম তারিখ:' : 'Date of Birth:'}</span><span className="font-mono">{printTarget.dateOfBirth || '—'}</span></div>
              <div><span className="text-[#526B73] text-xs block">{bn ? 'পূর্ববর্তী বিদ্যালয়:' : 'Previous School:'}</span><span>{printTarget.previousSchool || '—'}</span></div>
              <div className="col-span-2"><span className="text-[#526B73] text-xs block">{bn ? 'ঠিকানা:' : 'Address:'}</span><span>{printTarget.address || '—'}</span></div>
            </div>

            <div className="border-t border-b border-dashed border-[#99B0B8] py-3 text-xs grid grid-cols-3 gap-3">
              <div><span className="text-[#526B73] block">{bn ? 'ফর্ম ফি' : 'Form Fee'}</span><strong className="font-mono text-sm">{fmtMoney(printTarget.formFee)}</strong></div>
              <div>
                <span className="text-[#526B73] block">{bn ? 'ছাড়' : 'Discount'}</span>
                <strong className="font-mono text-sm">{fmtMoney(printTarget.discountAmount)}</strong>
                {printTarget.discountReason && <span className="block text-[10px] text-[#526B73]">({printTarget.discountReason})</span>}
              </div>
              <div><span className="text-[#526B73] block">{bn ? 'নিট প্রদেয়' : 'Net Payable'}</span><strong className="font-mono text-sm text-emerald-800">{fmtMoney(printTarget.netFormFee)}</strong></div>
            </div>

            <div className="pt-10 flex justify-between text-xs text-[#526B73]">
              <span className="border-t border-[#526B73] px-4 pt-1">{bn ? 'অভিভাবকের স্বাক্ষর' : 'Guardian Signature'}</span>
              <span className="border-t border-[#526B73] px-4 pt-1">{bn ? 'অফিস সহকারী' : 'Office Assistant'}</span>
              <span className="border-t border-[#526B73] px-4 pt-1">{bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}</span>
            </div>

            <div className="no-print flex justify-end gap-2 pt-2">
              <button onClick={() => setPrintTarget(null)} className="px-4 py-1.5 rounded-lg border border-[#D4DEE1] text-xs">{bn ? 'বন্ধ করুন' : 'Close'}</button>
              <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0E5A61] text-white text-xs font-medium">
                <Printer className="w-3.5 h-3.5" />
                {bn ? 'প্রিন্ট করুন' : 'Print Form'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
