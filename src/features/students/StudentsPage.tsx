import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  Download,
  Eye,
  FileBadge2,
  FileSpreadsheet,
  FileText,
  History,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { Student } from '../../domain/types';
import { StudentFormSchema } from '../../data/validation/schemas';
import { schoolRepo } from '../../data/repositories/SchoolRepository';
import { downloadExcelSheet } from '../../domain/export';
import { formatCurrency } from '../../domain/finance';
import { summarizeStudentAttendance } from '../../domain/enquiries';
import {
  compareRoll,
  downloadTextFile,
  escapeCsvCell,
  generateId,
  normalizeDigits,
  nowIso,
  parseCsv,
  toBanglaDigits,
} from '../../domain/utils';
import { t } from '../../domain/i18n';
import { ConfirmDialog } from '../../components/ConfirmDialog';

interface CsvPreviewRow {
  line: number;
  data: Partial<Student>;
  errors: string[];
}

export const StudentsPage: React.FC = () => {
  const { settings, students, subjects, fees, attendance, refreshAll, toast, currentActor } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const lang = settings.language;
  const isBn = lang === 'bn';
  const currency = settings.currencySymbol || '৳';
  const fmtMoney = (n: number) => formatCurrency(n, currency, isBn);
  const fileRef = useRef<HTMLInputElement>(null);
  const [profileTab, setProfileTab] = useState<'overview' | 'subjects' | 'fees' | 'attendance'>('overview');

  const [yearFilter, setYearFilter] = useState(settings.academicYear);
  const [classFilter, setClassFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('active');
  const [search, setSearch] = useState('');

  const [editing, setEditing] = useState<Student | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [profileStudent, setProfileStudent] = useState<Student | null>(null);
  useEffect(() => {
    setProfileTab('overview');
  }, [profileStudent?.id]);
  const [historyStudent, setHistoryStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [permanentDelete, setPermanentDelete] = useState(false);
  const [csvPreview, setCsvPreview] = useState<CsvPreviewRow[] | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    academicYear: settings.academicYear,
    className: settings.classes[0] ?? '6',
    section: settings.sections[0] ?? 'A',
    roll: '',
    name: '',
    fatherName: '',
    motherName: '',
    dateOfBirth: '',
    village: '',
    postOffice: '',
    upazila: '',
    district: '',
    mobile: '',
    photoDataUrl: '',
    signatureDataUrl: '',
    group: '',
    bloodGroup: '',
    religion: '',
    admissionNo: '',
    formRefNo: '',
    previousSchool: '',
    tcNumber: '',
    documentDataUrl: '',
    documentName: '',
    registrationNo: '',
    transportFeeEnabled: false,
    transportFeeAmount: 0,
    roomLabel: '',
    seatLabel: '',
    status: 'active' as Student['status'],
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (yearFilter !== 'ALL' && s.academicYear !== yearFilter) return false;
        if (classFilter !== 'ALL' && s.className !== classFilter) return false;
        if (sectionFilter !== 'ALL' && s.section !== sectionFilter) return false;
        if (groupFilter !== 'ALL' && (s.group || 'General') !== groupFilter) return false;
        if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
        if (q) {
          return (
            s.name.toLowerCase().includes(q) ||
            normalizeDigits(s.roll).toLowerCase().includes(normalizeDigits(q)) ||
            normalizeDigits(s.admissionNo || '').toLowerCase().includes(normalizeDigits(q)) ||
            s.fatherName.toLowerCase().includes(q) ||
            normalizeDigits(s.mobile).toLowerCase().includes(normalizeDigits(q))
          );
        }
        return true;
      })
      .sort(
        (a, b) =>
          a.className.localeCompare(b.className, 'en', { numeric: true }) ||
          a.section.localeCompare(b.section) ||
          compareRoll(a.roll, b.roll)
      );
  }, [students, yearFilter, classFilter, sectionFilter, groupFilter, statusFilter, search]);

  const openAdd = () => {
    setEditing(null);
    setFormErrors({});
    setForm({
      academicYear: settings.academicYear,
      className: classFilter !== 'ALL' ? classFilter : settings.classes[0] ?? '6',
      section: sectionFilter !== 'ALL' ? sectionFilter : settings.sections[0] ?? 'A',
      roll: '',
      name: '',
      fatherName: '',
      motherName: '',
      dateOfBirth: '',
      village: '',
      postOffice: '',
      upazila: '',
      district: '',
      mobile: '',
      photoDataUrl: '',
      signatureDataUrl: '',
      group: '',
      bloodGroup: '',
      religion: '',
      admissionNo: '',
      formRefNo: '',
      previousSchool: '',
      tcNumber: '',
      documentDataUrl: '',
      documentName: '',
      registrationNo: '',
      transportFeeEnabled: false,
      transportFeeAmount: 0,
      roomLabel: '',
      seatLabel: '',
      status: 'active',
    });
    setModalOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openAdd();
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    const viewId = searchParams.get('view');
    if (viewId) {
      const found = students.find((st) => st.id === viewId);
      if (found) {
        setProfileStudent(found);
        const next = new URLSearchParams(searchParams);
        next.delete('view');
        setSearchParams(next, { replace: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, students]);

  const openEdit = (s: Student) => {
    setEditing(s);
    setFormErrors({});
    setForm({
      academicYear: s.academicYear,
      className: s.className,
      section: s.section,
      roll: s.roll,
      name: s.name,
      fatherName: s.fatherName,
      motherName: s.motherName,
      dateOfBirth: s.dateOfBirth,
      village: s.village,
      postOffice: s.postOffice,
      upazila: s.upazila,
      district: s.district,
      mobile: s.mobile,
      photoDataUrl: s.photoDataUrl ?? '',
      signatureDataUrl: s.signatureDataUrl ?? '',
      group: s.group ?? '',
      bloodGroup: s.bloodGroup ?? '',
      religion: s.religion ?? '',
      admissionNo: s.admissionNo ?? '',
      formRefNo: s.formRefNo ?? '',
      previousSchool: s.previousSchool ?? '',
      tcNumber: s.tcNumber ?? '',
      documentDataUrl: s.documentDataUrl ?? '',
      documentName: s.documentName ?? '',
      registrationNo: s.registrationNo ?? '',
      transportFeeEnabled: Boolean(s.transportFeeEnabled),
      transportFeeAmount: Number(s.transportFeeAmount || 0),
      roomLabel: s.roomLabel ?? '',
      seatLabel: s.seatLabel ?? '',
      status: s.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});
    const parsed = StudentFormSchema.safeParse(form);
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        map[String(issue.path[0] ?? 'form')] = issue.message;
      }
      setFormErrors(map);
      return;
    }

    const ts = nowIso();
    const record: Student = editing
      ? {
          ...editing,
          ...parsed.data,
          updatedAt: ts,
        }
      : {
          id: generateId(),
          ...parsed.data,
          history: [
            {
              id: generateId(),
              academicYear: parsed.data.academicYear,
              className: parsed.data.className,
              section: parsed.data.section,
              roll: parsed.data.roll,
              action: 'enrolled',
              timestamp: ts,
            },
          ],
          createdAt: ts,
          updatedAt: ts,
          updatedBy: currentActor,
          revision: 1,
        };

    try {
      await schoolRepo.saveStudent(record, currentActor);
      await refreshAll();
      setModalOpen(false);
      toast('success', editing ? 'Student updated.' : 'Student added.');
    } catch (err) {
      setFormErrors({ form: err instanceof Error ? err.message : String(err) });
    }
  };

  const handleExportCsv = () => {
    // Documented stable column order: class, section, roll, name, father, mother, DOB, village, post, upazila, district, mobile, academic year
    const headers = [
      'class',
      'section',
      'roll',
      'name',
      'father',
      'mother',
      'DOB',
      'village',
      'post',
      'upazila',
      'district',
      'mobile',
      'academic year',
    ];
    const lines = [headers.join(',')];
    for (const s of filtered) {
      lines.push(
        [
          s.className,
          s.section,
          s.roll,
          s.name,
          s.fatherName,
          s.motherName,
          s.dateOfBirth,
          s.village,
          s.postOffice,
          s.upazila,
          s.district,
          s.mobile,
          s.academicYear,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    downloadTextFile(`students-${yearFilter}-${new Date().toISOString().slice(0, 10)}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
    toast('success', `Exported ${filtered.length} student row(s) to CSV.`);
  };

  const handleExportExcel = () => {
    const headers = ['Admission No', 'Class', 'Section', 'Roll', 'Student Name', 'Group', 'Father', 'Mother', 'Mobile', 'Blood Group', 'Status', 'Academic Year'];
    const rows = filtered.map((s) => [
      s.admissionNo || '',
      s.className,
      s.section,
      s.roll,
      s.name,
      s.group || 'সাধারণ',
      s.fatherName,
      s.motherName,
      s.mobile,
      s.bloodGroup || '',
      s.status,
      s.academicYear,
    ]);
    downloadExcelSheet(
      `students-${yearFilter}-${new Date().toISOString().slice(0, 10)}.xls`,
      `Students (${yearFilter})`,
      headers,
      rows
    );
    toast('success', isBn ? `${filtered.length} জন শিক্ষার্থীর Excel ফাইল ডাউনলোড হয়েছে।` : `Exported ${filtered.length} student(s) to Excel.`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const rows = parseCsv(text);
      if (rows.length < 2) {
        toast('error', 'CSV file has no data rows.');
        return;
      }
      const seenKeys = new Set<string>();
      const existingKeys = new Set(
        students.map((s) => `${s.academicYear}__${s.className}__${s.section}__${normalizeDigits(s.roll)}`)
      );

      const preview: CsvPreviewRow[] = rows.slice(1).map((cols, idx) => {
        const raw = {
          className: cols[0] ?? '',
          section: cols[1] ?? '',
          roll: normalizeDigits(cols[2] ?? ''),
          name: cols[3] ?? '',
          fatherName: cols[4] ?? '',
          motherName: cols[5] ?? '',
          dateOfBirth: cols[6] ?? '',
          village: cols[7] ?? '',
          postOffice: cols[8] ?? '',
          upazila: cols[9] ?? '',
          district: cols[10] ?? '',
          mobile: normalizeDigits(cols[11] ?? ''),
          academicYear: normalizeDigits(cols[12] || settings.academicYear),
          status: 'active' as const,
        };
        const checked = StudentFormSchema.safeParse(raw);
        const errs: string[] = [];
        if (!checked.success) {
          for (const iss of checked.error.issues) errs.push(`${iss.path.join('.')}: ${iss.message}`);
        }
        const key = `${raw.academicYear}__${raw.className}__${raw.section}__${raw.roll}`;
        if (existingKeys.has(key)) errs.push('Roll already exists in database for this year/class/section');
        if (seenKeys.has(key)) errs.push('Duplicate roll inside CSV file');
        seenKeys.add(key);
        return { line: idx + 2, data: raw, errors: errs };
      });

      setCsvPreview(preview);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const commitCsvImport = async () => {
    if (!csvPreview) return;
    const hasErrors = csvPreview.some((r) => r.errors.length > 0);
    if (hasErrors) {
      toast('error', 'Fix all CSV validation errors before importing. Partial silent import is blocked.');
      return;
    }
    const ts = nowIso();
    for (const row of csvPreview) {
      const parsed = StudentFormSchema.parse(row.data);
      await schoolRepo.saveStudent(
        {
          id: generateId(),
          ...parsed,
          history: [{ id: generateId(), academicYear: parsed.academicYear, className: parsed.className, section: parsed.section, roll: parsed.roll, action: 'enrolled', timestamp: ts }],
          createdAt: ts,
          updatedAt: ts,
          updatedBy: currentActor,
          revision: 1,
        },
        currentActor
      );
    }
    await refreshAll();
    toast('success', `Imported ${csvPreview.length} student(s) successfully.`);
    setCsvPreview(null);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">{t(lang, 'academicYear')}</label>
            <input
              type="text"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="w-24 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">{t(lang, 'classLabel')}</label>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
            >
              <option value="ALL">All</option>
              {settings.classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">{t(lang, 'section')}</label>
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
            >
              <option value="ALL">All</option>
              {settings.sections.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">{isBn ? 'বিভাগ' : 'Group'}</label>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
            >
              <option value="ALL">All</option>
              <option value="General">General</option>
              <option value="বিজ্ঞান (Science)">Science</option>
              <option value="মানবিক (Humanities)">Humanities</option>
              <option value="ব্যবসায় শিক্ষা (Business)">Business</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">{t(lang, 'status')}</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
            >
              <option value="active">Active</option>
              <option value="passed_out">Passed out</option>
              <option value="transferred">Transferred / TC</option>
              <option value="archived">Archived</option>
              <option value="ALL">All</option>
            </select>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-[#526B73] absolute left-2.5 top-1/2 -translate-y-1/2 mt-2.5" />
            <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">{t(lang, 'search')}</label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isBn ? 'নাম, রোল, ভর্তি নং বা মোবাইল' : 'Name, roll, adm no, mobile'}
              className="pl-8 pr-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] text-sm w-48"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileChange} />
          <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]">
            <Upload className="w-3.5 h-3.5" />
            {t(lang, 'importCsv')}
          </button>
          <button onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]">
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button onClick={handleExportExcel} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Excel
          </button>
          <button
            onClick={() =>
              navigate(
                `/documents?tab=id-cards&class=${encodeURIComponent(classFilter !== 'ALL' ? classFilter : settings.classes[0] || '6')}&section=${encodeURIComponent(sectionFilter)}`
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0E5A61]/40 text-[#0E5A61] dark:text-[#7CD0D8] text-xs font-medium hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35]"
          >
            <CreditCard className="w-3.5 h-3.5" />
            {isBn ? 'আইডি কার্ড শিট' : 'ID Card Sheet'}
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]">
            <Printer className="w-3.5 h-3.5" />
            {t(lang, 'print')}
          </button>
          <button onClick={openAdd} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349]">
            <Plus className="w-3.5 h-3.5" />
            {t(lang, 'addStudent')}
          </button>
        </div>
      </div>

      {/* Print Heading */}
      <div className="print-only text-center mb-4">
        <h2 className="text-xl font-bold">{settings.schoolNameBn || settings.schoolName}</h2>
        <p className="text-sm">{settings.address}</p>
        <p className="text-sm font-semibold mt-1">
          Student List — Year: {yearFilter} · Class: {classFilter} · Section: {sectionFilter}
        </p>
      </div>

      {/* Students Table */}
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg overflow-hidden">
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-xs text-[#526B73] dark:text-[#99B0B8]">
              <tr>
                <th className="text-left px-3.5 py-2.5 font-semibold whitespace-nowrap">{t(lang, 'classLabel')}-{t(lang, 'section')}</th>
                <th className="text-right px-3.5 py-2.5 font-semibold whitespace-nowrap">{t(lang, 'roll')}</th>
                <th className="text-left px-3.5 py-2.5 font-semibold whitespace-nowrap">{t(lang, 'studentName')}</th>
                <th className="text-left px-3.5 py-2.5 font-semibold whitespace-nowrap">{t(lang, 'fatherName')}</th>
                <th className="text-left px-3.5 py-2.5 font-semibold whitespace-nowrap">{t(lang, 'mobile')}</th>
                <th className="text-left px-3.5 py-2.5 font-semibold whitespace-nowrap">{t(lang, 'status')}</th>
                <th className="no-print text-right px-3.5 py-2.5 font-semibold whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#526B73] dark:text-[#99B0B8]">
                    {isBn ? 'কোনো শিক্ষার্থী পাওয়া যায়নি।' : 'No students match the selected filters.'}
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F4F7F8]/70 dark:hover:bg-[#1B2E35]/60">
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[#E6F1F2] text-[#0E5A61] dark:bg-[#1B2E35] dark:text-[#7CD0D8]">
                        {s.className} · {s.section}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-bold">
                      {s.roll}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium min-w-[210px]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full overflow-hidden border border-[#D4DEE1] dark:border-[#274049] bg-[#0E5A61]/10 flex items-center justify-center text-[11px] font-bold text-[#0E5A61] dark:text-[#7CD0D8] shrink-0">
                          {s.photoDataUrl ? (
                            <img src={s.photoDataUrl} alt={s.name} className="w-full h-full object-cover" />
                          ) : (
                            <span>{(s.name || '?').trim().charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setProfileStudent(s)}
                            className="text-left hover:text-[#0E5A61] dark:hover:text-[#7CD0D8] hover:underline font-medium truncate block"
                          >
                            {s.name}
                          </button>
                          <div className="text-[10px] font-mono text-[#526B73]">
                            {s.admissionNo ? `Adm: ${s.admissionNo}` : s.group || 'সাধারণ'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-[#526B73] dark:text-[#99B0B8]">{s.fatherName || '—'}</td>
                    <td className="px-3.5 py-2.5 font-mono tabular-nums text-xs">{s.mobile || '—'}</td>
                    <td className="px-3.5 py-2.5 text-xs">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                          s.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : s.status === 'passed_out'
                              ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                              : s.status === 'transferred'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {s.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="no-print px-3.5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => setProfileStudent(s)} className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8]" title={isBn ? 'প্রোফাইল ও অ্যাকশন' : 'Student Profile'}>
                          <Eye className="w-4 h-4" />
                        </button>
                        <button onClick={() => setHistoryStudent(s)} className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8]" title="Student history">
                          <History className="w-4 h-4" />
                        </button>
                        <button onClick={() => openEdit(s)} className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] text-[#16313A] dark:text-[#E8F0F2]" title="Edit">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setPermanentDelete(false);
                            setDeleteTarget(s);
                          }}
                          className="p-1.5 rounded hover:bg-[#FDF2F2] dark:hover:bg-[#3A1E1E] text-[#B3342F]"
                          title="Delete / Archive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="no-print px-4 py-2.5 bg-[#F4F7F8] dark:bg-[#1B2E35] border-t border-[#D4DEE1] dark:border-[#274049] text-xs text-[#526B73] dark:text-[#99B0B8] tabular-nums">
          Total: {filtered.length} student(s)
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 overflow-y-auto animate-modal-backdrop">
          <div className="w-full max-w-2xl bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 my-8 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">
                {editing ? (isBn ? 'শিক্ষার্থীর তথ্য সম্পাদনা' : 'Edit Student') : t(lang, 'addStudent')}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-[#526B73] hover:text-[#16313A]">
                <X className="w-5 h-5" />
              </button>
            </div>
            {formErrors.form && (
              <div className="mb-3 p-2.5 rounded-lg bg-[#FDF2F2] dark:bg-[#3A1E1E] text-xs text-[#B3342F]">
                {formErrors.form}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Year *</label>
                  <input value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Class *</label>
                  <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    {settings.classes.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Section *</label>
                  <select value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    {settings.sections.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Roll *</label>
                  <input value={form.roll} onChange={(e) => setForm({ ...form, roll: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums" placeholder="1 or ১" />
                  {formErrors.roll && <p className="text-[11px] text-[#B3342F] mt-0.5">{formErrors.roll}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Student Name (Bangla / English) *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                  {formErrors.name && <p className="text-[11px] text-[#B3342F] mt-0.5">{formErrors.name}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Mobile (01XXXXXXXXX)</label>
                  <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="017XXXXXXXX" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums" />
                  {formErrors.mobile && <p className="text-[11px] text-[#B3342F] mt-0.5">{formErrors.mobile}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Father Name</label>
                  <input value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Mother Name</label>
                  <input value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Date of Birth</label>
                  <input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Village</label>
                  <input value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Post Office</label>
                  <input value={form.postOffice} onChange={(e) => setForm({ ...form, postOffice: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Upazila</label>
                  <input value={form.upazila} onChange={(e) => setForm({ ...form, upazila: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">District</label>
                  <input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Group (বিভাগ)</label>
                  <select value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    <option value="">সাধারণ (General)</option>
                    <option value="বিজ্ঞান (Science)">বিজ্ঞান (Science)</option>
                    <option value="মানবিক (Humanities)">মানবিক (Humanities)</option>
                    <option value="ব্যবসায় শিক্ষা (Business)">ব্যবসায় শিক্ষা</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Blood Group</label>
                  <select value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    <option value="">—</option>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Reg. No (রেজিঃ)</label>
                  <input value={form.registrationNo} onChange={(e) => setForm({ ...form, registrationNo: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Room / Seat</label>
                  <input value={form.roomLabel} onChange={(e) => setForm({ ...form, roomLabel: e.target.value })} placeholder="কক্ষ-১০১" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">{isBn ? 'ভর্তি নম্বর' : 'Admission No'}</label>
                  <input value={form.admissionNo} onChange={(e) => setForm({ ...form, admissionNo: e.target.value })} placeholder="2026-001" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">{isBn ? 'ধর্ম' : 'Religion'}</label>
                  <select value={form.religion} onChange={(e) => setForm({ ...form, religion: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    <option value="">—</option>
                    <option value="ইসলাম (Islam)">ইসলাম (Islam)</option>
                    <option value="হিন্দু (Hinduism)">হিন্দু (Hinduism)</option>
                    <option value="বৌদ্ধ (Buddhism)">বৌদ্ধ (Buddhism)</option>
                    <option value="খ্রিস্টান (Christianity)">খ্রিস্টান (Christianity)</option>
                    <option value="অন্যান্য (Other)">অন্যান্য (Other)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">{isBn ? 'পূর্ববর্তী বিদ্যালয়' : 'Previous School'}</label>
                  <input value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">{isBn ? 'টিসি নম্বর (যদি থাকে)' : 'TC Number'}</label>
                  <input value={form.tcNumber} onChange={(e) => setForm({ ...form, tcNumber: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">
                    {isBn ? 'ভর্তি ফরম রেফারেন্স নং (ঐচ্ছিক)' : 'Admission Form Ref No (Optional)'}
                  </label>
                  <input
                    value={form.formRefNo}
                    onChange={(e) => setForm({ ...form, formRefNo: e.target.value })}
                    placeholder="FRM-2026-01"
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono"
                  />
                </div>
                {settings.featureFlags?.feesEnabled !== false && (
                  <>
                    <label className="flex items-center gap-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-[#F4F7F8]/60 dark:bg-[#1B2E35]/60 px-3 py-2 text-xs font-medium cursor-pointer h-[38px]">
                      <input
                        type="checkbox"
                        checked={form.transportFeeEnabled}
                        onChange={(e) => setForm({ ...form, transportFeeEnabled: e.target.checked })}
                      />
                      <span>{isBn ? 'পরিবহন ফি প্রযোজ্য' : 'Transport Fee Opt-In'}</span>
                    </label>
                    {form.transportFeeEnabled && (
                      <div>
                        <label className="block text-xs font-medium text-[#526B73] mb-1">
                          {isBn ? `মাসিক পরিবহন ফি (${currency})` : `Monthly Transport Fee (${currency})`}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.transportFeeAmount}
                          onChange={(e) => setForm({ ...form, transportFeeAmount: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono tabular-nums"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-14 border border-[#D4DEE1] rounded overflow-hidden bg-[#F4F7F8] flex items-center justify-center text-[10px] text-[#526B73] shrink-0">
                    {form.photoDataUrl ? (
                      <img src={form.photoDataUrl} alt="Student" className="w-full h-full object-cover" />
                    ) : (
                      <span>Photo</span>
                    )}
                  </div>
                  <div className="text-xs space-y-1 min-w-0">
                    <label className="block font-medium text-[#526B73]">
                      {isBn ? 'শিক্ষার্থীর ছবি (<300KB)' : 'Student Photo (<300KB)'}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 300 * 1024) {
                            toast('error', 'Please select an image smaller than 300 KB.');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => setForm((f) => ({ ...f, photoDataUrl: String(reader.result ?? '') }));
                          reader.readAsDataURL(file);
                        }}
                        className="text-xs w-full"
                      />
                      {form.photoDataUrl && (
                        <button type="button" onClick={() => setForm({ ...form, photoDataUrl: '' })} className="text-[#B3342F] hover:underline shrink-0">
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-16 h-10 border border-[#D4DEE1] rounded overflow-hidden bg-white flex items-center justify-center text-[10px] text-[#526B73] shrink-0">
                    {form.signatureDataUrl ? (
                      <img src={form.signatureDataUrl} alt="Signature" className="w-full h-full object-contain" />
                    ) : (
                      <span>Sign</span>
                    )}
                  </div>
                  <div className="text-xs space-y-1 min-w-0">
                    <label className="block font-medium text-[#526B73]">
                      {isBn ? 'শিক্ষার্থীর স্বাক্ষর (<150KB)' : 'Student Signature (<150KB)'}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 150 * 1024) {
                            toast('error', isBn ? 'স্বাক্ষরের ছবির আকার ১৫০ KB-এর কম হতে হবে।' : 'Please select a signature image smaller than 150 KB.');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => setForm((f) => ({ ...f, signatureDataUrl: String(reader.result ?? '') }));
                          reader.readAsDataURL(file);
                        }}
                        className="text-xs w-full"
                      />
                      {form.signatureDataUrl && (
                        <button type="button" onClick={() => setForm({ ...form, signatureDataUrl: '' })} className="text-[#B3342F] hover:underline shrink-0">
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-xs space-y-1">
                  <label className="block font-medium text-[#526B73]">
                    {isBn ? 'ডকুমেন্ট (জন্মসনদ/টিসি, <500KB)' : 'Document (Birth Cert/TC, <500KB)'}
                  </label>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 500 * 1024) {
                        toast('error', 'Please select a document smaller than 500 KB.');
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () =>
                        setForm((f) => ({
                          ...f,
                          documentDataUrl: String(reader.result ?? ''),
                          documentName: file.name,
                        }));
                      reader.readAsDataURL(file);
                    }}
                    className="text-xs w-full"
                  />
                  {form.documentName && (
                    <div className="flex items-center justify-between text-[11px] text-[#0E5A61] dark:text-[#7CD0D8]">
                      <span className="truncate">{form.documentName}</span>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, documentDataUrl: '', documentName: '' })}
                        className="text-[#B3342F] hover:underline shrink-0 ml-2"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-sm">
                  {t(lang, 'cancel')}
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]">
                  {t(lang, 'save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Profile & Quick Action Bar Modal */}
      {profileStudent && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 overflow-y-auto animate-modal-backdrop">
          <div className="w-full max-w-2xl bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 my-8 space-y-5 shadow-xl animate-modal-slide-in">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-16 h-20 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-[#F4F7F8] dark:bg-[#1B2E35] overflow-hidden flex items-center justify-center text-xs text-[#526B73] shrink-0">
                  {profileStudent.photoDataUrl ? (
                    <img src={profileStudent.photoDataUrl} alt={profileStudent.name} className="w-full h-full object-cover" />
                  ) : (
                    <span>Photo</span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-bold truncate">{profileStudent.name}</h3>
                  <p className="text-xs text-[#526B73] dark:text-[#99B0B8]">
                    {isBn ? `শ্রেণি ${profileStudent.className}-${profileStudent.section} · রোল ${profileStudent.roll}` : `Class ${profileStudent.className}-${profileStudent.section} · Roll ${profileStudent.roll}`} · {profileStudent.academicYear}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-2 text-[11px]">
                    {profileStudent.admissionNo && <span className="px-2 py-0.5 rounded bg-[#E6F1F2] dark:bg-[#1B2E35] font-mono">Adm: {profileStudent.admissionNo}</span>}
                    {profileStudent.bloodGroup && <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold">{profileStudent.bloodGroup}</span>}
                    <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 capitalize">{profileStudent.status}</span>
                  </div>
                </div>
              </div>
              <button onClick={() => setProfileStudent(null)} className="text-[#526B73] hover:text-[#16313A] dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Action Bar */}
            <div className="flex flex-wrap gap-2 p-3 rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] border border-[#D4DEE1] dark:border-[#274049]">
              <button
                onClick={() => navigate(`/documents?tab=admit&class=${encodeURIComponent(profileStudent.className)}&section=${encodeURIComponent(profileStudent.section)}&student=${profileStudent.id}`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:border-[#0E5A61]"
              >
                <FileText className="w-3.5 h-3.5 text-[#0E5A61]" />
                {isBn ? 'প্রবেশপত্র' : 'Admit Card'}
              </button>
              <button
                onClick={() => navigate('/results')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:border-[#0E5A61]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                {isBn ? 'রিপোর্ট কার্ড' : 'Report Card'}
              </button>
              <button
                onClick={() => navigate(`/documents?tab=id-cards&class=${encodeURIComponent(profileStudent.className)}&section=${encodeURIComponent(profileStudent.section)}&student=${profileStudent.id}`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:border-[#0E5A61]"
              >
                <CreditCard className="w-3.5 h-3.5 text-sky-600" />
                {isBn ? 'আইডি কার্ড' : 'ID Card'}
              </button>
              <button
                onClick={() => navigate(`/fees?student=${profileStudent.id}&new=1`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:border-[#0E5A61]"
              >
                <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                {isBn ? 'ফি স্লিপ' : 'Fee Slip'}
              </button>
              <button
                onClick={() => navigate(`/documents?tab=testimonial&student=${profileStudent.id}`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:border-[#0E5A61]"
              >
                <FileBadge2 className="w-3.5 h-3.5 text-amber-600" />
                {isBn ? 'টিসি / প্রশংসাপত্র' : 'TC / Testimonial'}
              </button>
              <button
                onClick={() => {
                  const target = profileStudent;
                  setProfileStudent(null);
                  openEdit(target);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:border-[#0E5A61]"
              >
                <Pencil className="w-3.5 h-3.5" />
                {isBn ? 'সম্পাদনা' : 'Edit'}
              </button>
              <button
                onClick={() => {
                  const target = profileStudent;
                  setProfileStudent(null);
                  setPermanentDelete(false);
                  setDeleteTarget(target);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isBn ? 'আর্কাইভ / মুছুন' : 'Archive / Delete'}
              </button>
            </div>

            {/* Profile Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-[#D4DEE1] dark:border-[#274049] pb-2 text-xs">
              {(
                [
                  { id: 'overview', label: isBn ? 'সাধারণ তথ্য' : 'Overview' },
                  { id: 'subjects', label: isBn ? 'নির্ধারিত বিষয়' : 'Assigned Subjects' },
                  { id: 'fees', label: isBn ? 'ফি সারসংক্ষেপ ও ইতিহাস' : 'Fees & History' },
                  { id: 'attendance', label: isBn ? 'হাজিরা সারসংক্ষেপ' : 'Attendance' },
                ] as const
              ).map((pt) => (
                <button
                  key={pt.id}
                  onClick={() => setProfileTab(pt.id)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition ${
                    profileTab === pt.id
                      ? 'bg-[#0E5A61] text-white'
                      : 'text-[#526B73] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
                  }`}
                >
                  {pt.label}
                </button>
              ))}
            </div>

            {profileTab === 'overview' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div><span className="text-[#526B73] block">{isBn ? 'পিতার নাম' : 'Father'}</span><span className="font-medium">{profileStudent.fatherName || '—'}</span></div>
                <div><span className="text-[#526B73] block">{isBn ? 'মাতার নাম' : 'Mother'}</span><span className="font-medium">{profileStudent.motherName || '—'}</span></div>
                <div><span className="text-[#526B73] block">{isBn ? 'জন্ম তারিখ' : 'DOB'}</span><span className="font-mono">{profileStudent.dateOfBirth || '—'}</span></div>
                <div><span className="text-[#526B73] block">{isBn ? 'মোবাইল' : 'Mobile'}</span><span className="font-mono">{profileStudent.mobile || '—'}</span></div>
                <div><span className="text-[#526B73] block">{isBn ? 'ধর্ম' : 'Religion'}</span><span>{profileStudent.religion || '—'}</span></div>
                <div><span className="text-[#526B73] block">{isBn ? 'বিভাগ' : 'Group'}</span><span>{profileStudent.group || '—'}</span></div>
                <div><span className="text-[#526B73] block">{isBn ? 'পূর্ববর্তী বিদ্যালয়' : 'Previous School'}</span><span>{profileStudent.previousSchool || '—'}</span></div>
                <div><span className="text-[#526B73] block">{isBn ? 'টিসি নম্বর' : 'TC No'}</span><span className="font-mono">{profileStudent.tcNumber || '—'}</span></div>
                <div><span className="text-[#526B73] block">{isBn ? 'ফরম রেফারেন্স' : 'Form Ref'}</span><span className="font-mono">{profileStudent.formRefNo || '—'}</span></div>
                <div><span className="text-[#526B73] block">{isBn ? 'কক্ষ / আসন' : 'Room / Seat'}</span><span>{profileStudent.roomLabel || '—'} {profileStudent.seatLabel || ''}</span></div>
                {settings.featureFlags?.feesEnabled !== false && (
                  <div>
                    <span className="text-[#526B73] block">{isBn ? 'পরিবহন ফি' : 'Transport Fee'}</span>
                    <span className="font-medium">
                      {profileStudent.transportFeeEnabled ? `${fmtMoney(profileStudent.transportFeeAmount || 0)}/mo` : isBn ? 'না' : 'No'}
                    </span>
                  </div>
                )}
                <div className="col-span-2 sm:col-span-3">
                  <span className="text-[#526B73] block">{isBn ? 'ঠিকানা' : 'Address'}</span>
                  <span>{[profileStudent.village, profileStudent.postOffice, profileStudent.upazila, profileStudent.district].filter(Boolean).join(', ') || '—'}</span>
                </div>
                {profileStudent.signatureDataUrl && (
                  <div className="col-span-2 sm:col-span-3">
                    <span className="text-[#526B73] block mb-1">{isBn ? 'শিক্ষার্থীর স্বাক্ষর' : 'Student Signature'}</span>
                    <img
                      src={profileStudent.signatureDataUrl}
                      alt="Student Signature"
                      className="h-10 border border-[#D4DEE1] bg-white rounded px-2 py-0.5 object-contain"
                    />
                  </div>
                )}
                {profileStudent.documentDataUrl && (
                  <div className="col-span-2 sm:col-span-3 pt-1">
                    <a
                      href={profileStudent.documentDataUrl}
                      download={profileStudent.documentName || 'student-document'}
                      className="inline-flex items-center gap-1.5 text-[#0E5A61] dark:text-[#7CD0D8] font-medium hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {profileStudent.documentName || (isBn ? 'সংযুক্ত ডকুমেন্ট ডাউনলোড' : 'Download attached document')}
                    </a>
                  </div>
                )}
              </div>
            )}

            {profileTab === 'subjects' && (() => {
              const assigned = subjects
                .filter(
                  (sub) =>
                    !sub.deletedAt &&
                    sub.className === profileStudent.className &&
                    (sub.sectionScope === 'ALL' || sub.sectionScope === profileStudent.section)
                )
                .sort((a, b) => a.sortOrder - b.sortOrder);
              return (
                <div className="overflow-x-auto border border-[#D4DEE1] dark:border-[#274049] rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] text-[#526B73]">
                      <tr>
                        <th className="text-left px-3 py-2">{isBn ? 'বিষয়' : 'Subject'}</th>
                        <th className="text-right px-2 py-2">{isBn ? 'লিখিত/CQ' : 'CQ'}</th>
                        <th className="text-right px-2 py-2">MCQ</th>
                        <th className="text-right px-2 py-2">{isBn ? 'ব্যবহারিক' : 'Prac'}</th>
                        <th className="text-right px-3 py-2">{isBn ? 'মোট' : 'Total'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                      {assigned.length === 0 ? (
                        <tr><td colSpan={5} className="py-6 text-center text-[#526B73]">{isBn ? 'এই শ্রেণির জন্য কোনো বিষয় নির্ধারিত নেই।' : 'No subjects assigned for this class yet.'}</td></tr>
                      ) : (
                        assigned.map((sub) => (
                          <tr key={sub.id}>
                            <td className="px-3 py-2 font-medium">
                              {isBn && sub.nameBn ? sub.nameBn : sub.name}
                              {sub.isFourthSubject && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">4th</span>}
                              {sub.pairedSubjectGroup && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px]">{sub.pairedSubjectGroup}</span>}
                            </td>
                            <td className="px-2 py-2 text-right font-mono">{sub.writtenMax}</td>
                            <td className="px-2 py-2 text-right font-mono">{sub.mcqMax}</td>
                            <td className="px-2 py-2 text-right font-mono">{sub.practicalMax}</td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-[#0E5A61] dark:text-[#7CD0D8]">{sub.writtenMax + sub.mcqMax + sub.practicalMax}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              );
            })()}

            {profileTab === 'fees' && (() => {
              const stuFees = fees
                .filter((f) => !f.deletedAt && f.studentId === profileStudent.id)
                .sort((a, b) => (b.paymentDate || b.createdAt).localeCompare(a.paymentDate || a.createdAt));
              const totalDue = stuFees.reduce((s, f) => s + (Number(f.amountDue) || 0), 0);
              const totalPaid = stuFees.reduce((s, f) => s + (Number(f.amountPaid) || 0), 0);
              const balance = Math.max(0, totalDue - totalPaid);
              return (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-2.5 rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35]">
                      <span className="text-[#526B73] block text-[10px]">{isBn ? 'মোট ধার্য' : 'Total Due'}</span>
                      <span className="font-mono font-bold text-sm">{fmtMoney(totalDue)}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                      <span className="text-emerald-700 dark:text-emerald-400 block text-[10px]">{isBn ? 'মোট জমা' : 'Total Paid'}</span>
                      <span className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-400">{fmtMoney(totalPaid)}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30">
                      <span className="text-amber-700 dark:text-amber-400 block text-[10px]">{isBn ? 'বকেয়া' : 'Balance'}</span>
                      <span className="font-mono font-bold text-sm text-amber-700 dark:text-amber-400">{fmtMoney(balance)}</span>
                    </div>
                  </div>
                  <div className="overflow-x-auto border border-[#D4DEE1] dark:border-[#274049] rounded-lg max-h-56 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] text-[#526B73]">
                        <tr>
                          <th className="text-left px-2.5 py-2">{isBn ? 'রসিদ' : 'Receipt'}</th>
                          <th className="text-left px-2.5 py-2">{isBn ? 'বিবরণ' : 'Fee Type'}</th>
                          <th className="text-right px-2.5 py-2">{isBn ? 'ধার্য' : 'Due'}</th>
                          <th className="text-right px-2.5 py-2">{isBn ? 'জমা' : 'Paid'}</th>
                          <th className="text-left px-2.5 py-2">{isBn ? 'তারিখ' : 'Date'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
                        {stuFees.length === 0 ? (
                          <tr><td colSpan={5} className="py-6 text-center text-[#526B73]">{isBn ? 'কোনো ফি লেনদেন পাওয়া যায়নি।' : 'No fee transactions recorded yet.'}</td></tr>
                        ) : (
                          stuFees.map((f) => (
                            <tr key={f.id}>
                              <td className="px-2.5 py-1.5 font-mono">{f.receiptNo}</td>
                              <td className="px-2.5 py-1.5">{f.feeType} {f.month ? `(${f.month})` : ''}</td>
                              <td className="px-2.5 py-1.5 text-right font-mono">{fmtMoney(f.amountDue)}</td>
                              <td className="px-2.5 py-1.5 text-right font-mono text-emerald-700 dark:text-emerald-400">{fmtMoney(f.amountPaid)}</td>
                              <td className="px-2.5 py-1.5 font-mono">{f.paymentDate}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {profileTab === 'attendance' && (() => {
              const stuAtt = attendance.filter((a) => a.studentId === profileStudent.id);
              const attSum = summarizeStudentAttendance(stuAtt);
              const today = new Date().toISOString().slice(0, 10);
              const markToday = async (st: 'present' | 'absent' | 'late' | 'leave') => {
                await schoolRepo.saveAttendance(
                  {
                    id: generateId(),
                    studentId: profileStudent.id,
                    academicYear: profileStudent.academicYear,
                    date: today,
                    status: st,
                    updatedAt: nowIso(),
                  },
                  currentActor
                );
                await refreshAll();
                toast('success', isBn ? `আজকের হাজিরা সংরক্ষিত: ${st}` : `Attendance marked ${st} for ${today}.`);
              };
              return (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-5 gap-2">
                    <div className="p-2.5 rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] text-center">
                      <div className="text-[10px] text-[#526B73]">{isBn ? 'মোট দিন' : 'Total'}</div>
                      <div className="text-lg font-bold font-mono">{isBn ? toBanglaDigits(attSum.totalDays) : attSum.totalDays}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-center">
                      <div className="text-[10px] text-emerald-700">{isBn ? 'উপস্থিত' : 'Present'}</div>
                      <div className="text-lg font-bold font-mono text-emerald-700">{isBn ? toBanglaDigits(attSum.present) : attSum.present}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-center">
                      <div className="text-[10px] text-rose-700">{isBn ? 'অনুপস্থিত' : 'Absent'}</div>
                      <div className="text-lg font-bold font-mono text-rose-700">{isBn ? toBanglaDigits(attSum.absent) : attSum.absent}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-center">
                      <div className="text-[10px] text-amber-700">{isBn ? 'ছুটি' : 'Leave'}</div>
                      <div className="text-lg font-bold font-mono text-amber-700">{isBn ? toBanglaDigits(attSum.leave) : attSum.leave}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#E6F1F2] dark:bg-[#1B2E35] text-center">
                      <div className="text-[10px] text-[#0E5A61] dark:text-[#7CD0D8]">{isBn ? 'হার' : 'Rate'}</div>
                      <div className="text-lg font-bold font-mono text-[#0E5A61] dark:text-[#7CD0D8]">{attSum.ratePercent}%</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049]">
                    <span className="font-medium">{isBn ? `আজকের হাজিরা (${today}):` : `Mark Today (${today}):`}</span>
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => markToday('present')} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-medium">{isBn ? 'উপস্থিত' : 'Present'}</button>
                      <button onClick={() => markToday('leave')} className="px-2.5 py-1 rounded bg-amber-500 text-white font-medium">{isBn ? 'ছুটি' : 'Leave'}</button>
                      <button onClick={() => markToday('absent')} className="px-2.5 py-1 rounded bg-rose-600 text-white font-medium">{isBn ? 'অনুপস্থিত' : 'Absent'}</button>
                    </div>
                  </div>
                  {stuAtt.length > 0 && (
                    <div className="max-h-36 overflow-y-auto divide-y divide-[#E4ECEE] dark:divide-[#21363E] border border-[#D4DEE1] dark:border-[#274049] rounded-lg">
                      {stuAtt.slice(0, 20).map((a) => (
                        <div key={a.id} className="flex items-center justify-between px-3 py-1.5">
                          <span className="font-mono">{a.date}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                            a.status === 'present' ? 'bg-emerald-100 text-emerald-800' : a.status === 'leave' || a.status === 'late' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                          }`}>{a.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* History Drawer */}
      {historyStudent && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <div className="w-full max-w-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-semibold">{historyStudent.name}</h3>
                <p className="text-xs text-[#526B73] dark:text-[#99B0B8]">
                  Academic History · Roll {historyStudent.roll} · Class {historyStudent.className}-{historyStudent.section}
                </p>
              </div>
              <button onClick={() => setHistoryStudent(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(historyStudent.history ?? []).length === 0 ? (
                <p className="text-sm text-[#526B73]">No history recorded yet.</p>
              ) : (
                historyStudent.history.map((h) => (
                  <div key={h.id} className="p-3 rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] text-xs space-y-0.5">
                    <div className="flex justify-between font-medium">
                      <span>{h.academicYear} · Class {h.className}-{h.section} · Roll {h.roll}</span>
                      <span className="capitalize text-[#0E5A61] dark:text-[#7CD0D8]">{h.action.replace('_', ' ')}</span>
                    </div>
                    {h.gpa !== undefined && (
                      <div className="text-[#526B73] dark:text-[#99B0B8] tabular-nums">
                        Total: {h.totalMarks} · GPA: {h.gpa.toFixed(2)} ({h.grade}) {h.meritPosition ? `· Merit #${h.meritPosition}` : ''}
                      </div>
                    )}
                    {h.note && <div className="text-[#526B73] dark:text-[#99B0B8]">{h.note}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Preview */}
      {csvPreview && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 overflow-y-auto animate-modal-backdrop">
          <div className="w-full max-w-4xl bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 my-8 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-semibold">CSV Import Preview ({csvPreview.length} rows)</h3>
                <p className="text-xs text-[#526B73]">
                  All rows must pass validation before importing. No partial silent import is performed.
                </p>
              </div>
              <button onClick={() => setCsvPreview(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-96 overflow-auto table-scroll border border-[#D4DEE1] dark:border-[#274049] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] sticky top-0">
                  <tr>
                    <th className="px-2 py-2 text-left">Line</th>
                    <th className="px-2 py-2 text-left">Class/Sec/Roll</th>
                    <th className="px-2 py-2 text-left">Name</th>
                    <th className="px-2 py-2 text-left">Mobile</th>
                    <th className="px-2 py-2 text-left">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
                  {csvPreview.map((r) => (
                    <tr key={r.line} className={r.errors.length > 0 ? 'bg-[#FDF2F2] dark:bg-[#3A1E1E]/40' : ''}>
                      <td className="px-2 py-2 font-mono">{r.line}</td>
                      <td className="px-2 py-2 font-mono">{r.data.className}-{r.data.section} · {r.data.roll}</td>
                      <td className="px-2 py-2">{r.data.name}</td>
                      <td className="px-2 py-2 font-mono">{r.data.mobile || '—'}</td>
                      <td className="px-2 py-2">
                        {r.errors.length === 0 ? (
                          <span className="text-[#1D7A4D] font-medium">Valid</span>
                        ) : (
                          <span className="text-[#B3342F]">{r.errors.join('; ')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setCsvPreview(null)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] text-sm">Cancel</button>
              <button
                onClick={commitCsvImport}
                disabled={csvPreview.some((r) => r.errors.length > 0)}
                className="px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium disabled:opacity-40"
              >
                Confirm Import ({csvPreview.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete / Archive Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        danger
        title={`Remove Student: ${deleteTarget?.name ?? ''}`}
        description={`Soft-delete (archive) keeps all historical marks & results intact.\nPermanent delete removes this student AND all associated marks records.\n\nChoose mode below or cancel.`}
        confirmLabel={permanentDelete ? 'Permanently Delete' : 'Archive Student'}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await schoolRepo.deleteStudent(deleteTarget.id, permanentDelete, currentActor);
          await refreshAll();
          toast('info', permanentDelete ? 'Student and marks permanently deleted.' : 'Student archived (historical marks preserved).');
          setDeleteTarget(null);
        }}
      />
      {deleteTarget && (
        <div className="no-print fixed bottom-20 left-1/2 -translate-x-1/2 z-[60] bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg px-4 py-2 shadow-sm text-xs flex items-center gap-2">
          <input
            id="perm-del-check"
            type="checkbox"
            checked={permanentDelete}
            onChange={(e) => setPermanentDelete(e.target.checked)}
          />
          <label htmlFor="perm-del-check" className="text-[#B3342F] font-medium">
            Also permanently delete all linked mark records (not recommended)
          </label>
        </div>
      )}
    </div>
  );
};
