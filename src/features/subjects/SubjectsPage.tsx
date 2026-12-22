import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { Subject } from '../../domain/types';
import { SubjectFormSchema } from '../../data/validation/schemas';
import { schoolRepo } from '../../data/repositories/SchoolRepository';
import { detectPairedGroupByName } from '../../domain/calculations';
import {
  applyPresetToSubjectFields,
  detectSubjectPreset,
  formatSubjectBreakdown,
  SUBJECT_PRESETS,
  SubjectPresetKey,
} from '../../domain/subjectPresets';
import { generateId, nowIso } from '../../domain/utils';
import { t } from '../../domain/i18n';
import { ConfirmDialog } from '../../components/ConfirmDialog';

export const SubjectsPage: React.FC = () => {
  const { settings, subjects, refreshAll, toast, currentActor } = useApp();
  const lang = settings.language;
  const isBn = lang === 'bn';

  const [classFilter, setClassFilter] = useState(settings.classes[0] ?? '6');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);
  const [removeMarks, setRemoveMarks] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    className: settings.classes[0] ?? '6',
    sectionScope: 'ALL',
    name: '',
    nameBn: '',
    code: '',
    isFourthSubject: false,
    isCompulsory: true,
    pairedSubjectGroup: '',
    writtenMax: 70,
    mcqMax: 30,
    practicalMax: 0,
    caMax: 0,
    writtenPass: 23,
    mcqPass: 10,
    practicalPass: 0,
    caPass: 0,
    sortOrder: 1,
  });

  const filtered = useMemo(
    () =>
      subjects
        .filter((s) => classFilter === 'ALL' || s.className === classFilter)
        .sort((a, b) => a.className.localeCompare(b.className, 'en', { numeric: true }) || a.sortOrder - b.sortOrder),
    [subjects, classFilter]
  );

  const openAdd = () => {
    setEditing(null);
    setFormErrors({});
    setForm({
      className: classFilter !== 'ALL' ? classFilter : settings.classes[0] ?? '6',
      sectionScope: 'ALL',
      name: '',
      nameBn: '',
      code: '',
      isFourthSubject: false,
      isCompulsory: true,
      pairedSubjectGroup: '',
      writtenMax: 70,
      mcqMax: 30,
      practicalMax: 0,
      caMax: 0,
      writtenPass: 23,
      mcqPass: 10,
      practicalPass: 0,
      caPass: 0,
      sortOrder: filtered.length + 1,
    });
    setModalOpen(true);
  };

  const openEdit = (s: Subject) => {
    setEditing(s);
    setFormErrors({});
    setForm({
      className: s.className,
      sectionScope: s.sectionScope || 'ALL',
      name: s.name,
      nameBn: s.nameBn || '',
      code: s.code || '',
      isFourthSubject: s.isFourthSubject,
      isCompulsory: s.isCompulsory,
      pairedSubjectGroup: s.pairedSubjectGroup || '',
      writtenMax: s.writtenMax,
      mcqMax: s.mcqMax,
      practicalMax: s.practicalMax,
      caMax: s.caMax,
      writtenPass: s.writtenPass,
      mcqPass: s.mcqPass,
      practicalPass: s.practicalPass,
      caPass: s.caPass,
      sortOrder: s.sortOrder,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});
    const parsed = SubjectFormSchema.safeParse({
      ...form,
      isCompulsory: !form.isFourthSubject,
      writtenMax: Number(form.writtenMax),
      mcqMax: Number(form.mcqMax),
      practicalMax: Number(form.practicalMax),
      caMax: Number(form.caMax),
      writtenPass: Number(form.writtenPass),
      mcqPass: Number(form.mcqPass),
      practicalPass: Number(form.practicalPass),
      caPass: Number(form.caPass),
      sortOrder: Number(form.sortOrder),
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) map[String(issue.path[0] ?? 'form')] = issue.message;
      setFormErrors(map);
      return;
    }

    const ts = nowIso();
    const record: Subject = editing
      ? { ...editing, ...parsed.data, updatedAt: ts }
      : {
          id: generateId(),
          ...parsed.data,
          createdAt: ts,
          updatedAt: ts,
          updatedBy: currentActor,
          revision: 1,
        };

    try {
      await schoolRepo.saveSubject(record, currentActor);
      await refreshAll();
      setModalOpen(false);
      toast('success', editing ? 'Subject updated.' : 'Subject added.');
    } catch (err) {
      setFormErrors({ form: err instanceof Error ? err.message : String(err) });
    }
  };

  const effectiveFull = (s: Subject) => {
    const base = s.writtenMax + s.mcqMax + s.practicalMax;
    return settings.monthlyCaEnabled ? Math.round((base * 0.8 + s.caMax) * 100) / 100 : base;
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
              {t(lang, 'classLabel')}
            </label>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm"
            >
              <option value="ALL">{isBn ? 'সকল শ্রেণি' : 'All Classes'}</option>
              {settings.classes.map((c) => <option key={c} value={c}>Class {c}</option>)}
            </select>
          </div>
          <div className="text-xs text-[#526B73] dark:text-[#99B0B8] pb-2">
            সাধারণ: ১০০ · ৬ষ্ঠ–৮ম আইসিটি: ৫০ (CQ 10 + MCQ 15 + Practical 25) · ৯ম–১০ম আইসিটি/বিজ্ঞান: ৫০ (MCQ 25 + Practical 25)
          </div>
        </div>

        <button onClick={openAdd} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349]">
          <Plus className="w-3.5 h-3.5" />
          {t(lang, 'addSubject')}
        </button>
      </div>

      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg overflow-hidden">
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-xs text-[#526B73] dark:text-[#99B0B8]">
              <tr>
                <th className="text-left px-3 py-2.5 font-semibold">Class / Scope</th>
                <th className="text-left px-3 py-2.5 font-semibold">Subject</th>
                <th className="text-left px-3 py-2.5 font-semibold">Role / Group</th>
                <th className="text-right px-3 py-2.5 font-semibold">Written / CQ</th>
                <th className="text-right px-3 py-2.5 font-semibold">MCQ</th>
                <th className="text-right px-3 py-2.5 font-semibold">Practical</th>
                <th className="text-left px-3 py-2.5 font-semibold">Distribution</th>
                <th className="text-right px-3 py-2.5 font-semibold">Total</th>
                <th className="text-right px-3 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-[#526B73] dark:text-[#99B0B8]">
                    {isBn ? 'এই শ্রেণির জন্য কোনো বিষয় যোগ করা হয়নি।' : 'No subjects configured for this class.'}
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F4F7F8]/70 dark:hover:bg-[#1B2E35]/60">
                    <td className="px-3 py-2.5 text-xs font-mono whitespace-nowrap">{s.className} · {s.sectionScope}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium">{s.name}</div>
                      {s.nameBn && <div className="text-xs text-[#526B73] dark:text-[#99B0B8]">{s.nameBn}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-[#526B73] dark:text-[#99B0B8] whitespace-nowrap">
                      {s.isFourthSubject ? '4th / Optional' : 'Compulsory'}
                      {s.pairedSubjectGroup ? ` · ${s.pairedSubjectGroup}` : ''}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">{s.writtenMax} ({s.writtenPass})</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">{s.mcqMax} ({s.mcqPass})</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">{s.practicalMax} ({s.practicalPass})</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#526B73] dark:text-[#99B0B8] whitespace-nowrap">{formatSubjectBreakdown(s)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0E5A61] dark:text-[#7CD0D8]">{effectiveFull(s)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <button onClick={() => openEdit(s)} className="p-1.5 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35]" title="Edit">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setRemoveMarks(false);
                          setDeleteTarget(s);
                        }}
                        className="p-1.5 rounded hover:bg-[#FDF2F2] dark:hover:bg-[#3A1E1E] text-[#B3342F]"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 overflow-y-auto animate-modal-backdrop">
          <div className="w-full max-w-2xl bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 my-8 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">{editing ? 'Edit Subject' : 'Add Subject'}</h3>
              <button onClick={() => setModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            {formErrors.form && (
              <div className="mb-3 p-2.5 rounded-lg bg-[#FDF2F2] dark:bg-[#3A1E1E] text-xs text-[#B3342F]">{formErrors.form}</div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Class *</label>
                  <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    {settings.classes.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Section Scope</label>
                  <select value={form.sectionScope} onChange={(e) => setForm({ ...form, sectionScope: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    <option value="ALL">All sections</option>
                    {settings.sections.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Code</label>
                  <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="101" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Sort Order</label>
                  <input type="number" min={0} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Subject Name *</label>
                  <input
                    value={form.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      const autoGroup = form.pairedSubjectGroup || detectPairedGroupByName(val);
                      const autoPreset = !editing ? detectSubjectPreset(form.className, val, form.nameBn) : null;
                      setForm({
                        ...form,
                        name: val,
                        pairedSubjectGroup: autoGroup,
                        ...(autoPreset ? applyPresetToSubjectFields(autoPreset) : {}),
                      });
                    }}
                    placeholder="e.g. ICT, Physics, Bangla 1st Paper"
                    className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm"
                  />
                  {formErrors.name && <p className="text-[11px] text-[#B3342F] mt-0.5">{formErrors.name}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Subject Name (Bangla)</label>
                  <input value={form.nameBn} onChange={(e) => setForm({ ...form, nameBn: e.target.value })} placeholder="বাংলা ১ম পত্র" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Paired Two-Paper Group</label>
                  <select value={form.pairedSubjectGroup} onChange={(e) => setForm({ ...form, pairedSubjectGroup: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    <option value="">None (Standalone subject)</option>
                    <option value="BANGLA">BANGLA (Combine 1st + 2nd paper)</option>
                    <option value="ENGLISH">ENGLISH (Combine 1st + 2nd paper)</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm pt-4">
                  <input
                    type="checkbox"
                    checked={form.isFourthSubject}
                    onChange={(e) => setForm({ ...form, isFourthSubject: e.target.checked })}
                  />
                  Fourth / Optional Subject (surplus &gt; 40, GP bonus &gt; 2.0)
                </label>
              </div>

              <div className="border-t border-[#D4DEE1] dark:border-[#274049] pt-3 space-y-3">
                <div>
                  <div className="text-xs font-semibold text-[#526B73] mb-1.5">দ্রুত প্রিসেট (Quick Mark Presets)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(SUBJECT_PRESETS) as SubjectPresetKey[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setForm({ ...form, ...applyPresetToSubjectFields(key) })}
                        className="px-2.5 py-1 rounded border border-[#D4DEE1] dark:border-[#274049] hover:border-[#0E5A61] hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] text-[11px] font-medium"
                      >
                        {isBn ? SUBJECT_PRESETS[key].labelBn : SUBJECT_PRESETS[key].label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="text-xs font-semibold text-[#526B73]">
                  Mark Distribution (Max / Pass) — Total: <span className="font-mono text-[#0E5A61] dark:text-[#7CD0D8]">{form.writtenMax + form.mcqMax + form.practicalMax}</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { k: 'written', label: 'Written / CQ' },
                    { k: 'mcq', label: 'MCQ' },
                    { k: 'practical', label: 'Practical' },
                  ].map(({ k, label }) => {
                    const maxKey = `${k}Max` as 'writtenMax' | 'mcqMax' | 'practicalMax';
                    const passKey = `${k}Pass` as 'writtenPass' | 'mcqPass' | 'practicalPass';
                    return (
                      <div key={k} className="space-y-1.5">
                        <div className="text-xs font-medium">{label}</div>
                        <input
                          type="number"
                          min={0}
                          value={form[maxKey]}
                          onChange={(e) => setForm({ ...form, [maxKey]: Number(e.target.value) })}
                          className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 text-sm tabular-nums"
                          placeholder="Max"
                        />
                        <input
                          type="number"
                          min={0}
                          value={form[passKey]}
                          onChange={(e) => setForm({ ...form, [passKey]: Number(e.target.value) })}
                          className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1.5 text-xs tabular-nums"
                          placeholder="Pass"
                        />
                        {formErrors[passKey] && <p className="text-[11px] text-[#B3342F]">{formErrors[passKey]}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]">Save Subject</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        danger
        title={`Delete Subject: ${deleteTarget?.name ?? ''}`}
        description="Archiving hides this subject while preserving linked historical marks. Permanently deleting removes linked mark entries."
        confirmLabel={removeMarks ? 'Delete Subject & Marks' : 'Archive Subject'}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await schoolRepo.deleteSubject(deleteTarget.id, removeMarks, currentActor);
          await refreshAll();
          toast('info', removeMarks ? 'Subject and linked marks removed.' : 'Subject archived.');
          setDeleteTarget(null);
        }}
      />
      {deleteTarget && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[60] bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg px-4 py-2 text-xs flex items-center gap-2">
          <input id="rm-marks" type="checkbox" checked={removeMarks} onChange={(e) => setRemoveMarks(e.target.checked)} />
          <label htmlFor="rm-marks" className="text-[#B3342F] font-medium">Also delete linked marks records</label>
        </div>
      )}
    </div>
  );
};
