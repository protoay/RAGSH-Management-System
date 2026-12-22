import React, { useMemo, useState } from 'react';
import { Archive, ArrowRight, CheckCircle2, RotateCcw, Users } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { calculateCohortResults } from '../../domain/calculations';
import { assignPromotionRolls, buildPromotionProposals, getNextClassName } from '../../domain/promotion';
import { PromotionAction, PromotionProposal } from '../../domain/types';
import { schoolRepo } from '../../data/repositories/SchoolRepository';
import { formatDateTime } from '../../domain/utils';
import { ConfirmDialog } from '../../components/ConfirmDialog';

type Tab = 'wizard' | 'archives' | 'alumni';

export const PromotionPage: React.FC = () => {
  const { settings, students, subjects, allMarks, archives, alumni, refreshAll, toast, currentActor } = useApp();
  const [tab, setTab] = useState<Tab>('wizard');

  const [step, setStep] = useState(1);
  const [nextYear, setNextYear] = useState(String(Number(settings.academicYear || 2026) + 1));
  const [finalExamId, setFinalExamId] = useState(
    settings.exams.find((e) => e.isFinal)?.id ?? settings.exams[0]?.id ?? 'annual'
  );
  const [rollMode, setRollMode] = useState<'merit' | 'keep'>('merit');
  const [proposals, setProposals] = useState<PromotionProposal[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [report, setReport] = useState<{
    promoted: number;
    retained: number;
    passedOut: number;
    transferred: number;
    archiveYear: string;
  } | null>(null);

  const activeYearStudents = useMemo(
    () => students.filter((s) => s.status === 'active' && s.academicYear === settings.academicYear),
    [students, settings.academicYear]
  );

  const examMarks = useMemo(
    () => allMarks.filter((m) => m.academicYear === settings.academicYear && m.examId === finalExamId),
    [allMarks, settings.academicYear, finalExamId]
  );

  const generateProposals = () => {
    const results = calculateCohortResults(activeYearStudents, subjects, examMarks, finalExamId, settings);
    const props = buildPromotionProposals(results, settings.classes, settings.gradingPolicy);
    setProposals(assignPromotionRolls(props, rollMode));
    setStep(2);
  };

  const handleActionChange = (studentId: string, action: PromotionAction) => {
    setProposals((prev) => {
      const updated = prev.map((p) => {
        if (p.studentId !== studentId) return p;
        const nextCls = getNextClassName(p.fromClass, settings.classes);
        const toClass = action === 'promote' && nextCls ? nextCls : p.fromClass;
        return { ...p, action, toClass };
      });
      return assignPromotionRolls(updated, rollMode);
    });
  };

  const handleSectionChange = (studentId: string, toSection: string) => {
    setProposals((prev) => {
      const updated = prev.map((p) => (p.studentId === studentId ? { ...p, toSection } : p));
      return assignPromotionRolls(updated, rollMode);
    });
  };

  const handleRollModeChange = (mode: 'merit' | 'keep') => {
    setRollMode(mode);
    setProposals((prev) => assignPromotionRolls(prev, mode));
  };

  const executeTransition = async () => {
    setConfirmOpen(false);
    setExecuting(true);
    try {
      const res = await schoolRepo.executeYearEndPromotion({
        currentYear: settings.academicYear,
        nextYear: nextYear.trim(),
        finalExamId,
        proposals,
        actor: currentActor,
      });
      await refreshAll();
      setReport({
        promoted: res.promoted,
        retained: res.retained,
        passedOut: res.passedOut,
        transferred: res.transferred,
        archiveYear: res.archive.academicYear,
      });
      setStep(4);
      toast('success', `Year transition complete. Archived ${res.archive.academicYear}.`);
    } catch (e) {
      toast('error', `Promotion rolled back cleanly: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setExecuting(false);
    }
  };

  const summary = useMemo(
    () => ({
      promote: proposals.filter((p) => p.action === 'promote').length,
      retain: proposals.filter((p) => p.action === 'retain').length,
      pass_out: proposals.filter((p) => p.action === 'pass_out').length,
      transferred: proposals.filter((p) => p.action === 'transferred').length,
    }),
    [proposals]
  );

  return (
    <div className="space-y-5">
      {/* Segmented Navigation */}
      <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg w-fit">
        {[
          { id: 'wizard' as Tab, label: 'Year-End Promotion Wizard', icon: ArrowRight },
          { id: 'archives' as Tab, label: `Archives (${archives.length})`, icon: Archive },
          { id: 'alumni' as Tab, label: `Alumni / TC (${alumni.length})`, icon: Users },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition ${
              tab === id ? 'bg-[#0E5A61] text-white' : 'text-[#526B73] hover:text-[#16313A] dark:hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'wizard' && (
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium border-b border-[#D4DEE1] dark:border-[#274049] pb-3">
            {[
              { n: 1, label: '1. Select Years & Exam' },
              { n: 2, label: '2. Review Actions & Roll Mode' },
              { n: 3, label: '3. Backup & Confirm' },
              { n: 4, label: '4. Completion Report' },
            ].map((s) => (
              <span key={s.n} className={step === s.n ? 'text-[#0E5A61] dark:text-[#7CD0D8] font-semibold' : step > s.n ? 'text-[#1D7A4D]' : 'text-[#526B73]'}>
                {s.label}
              </span>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4 max-w-2xl">
              <p className="text-sm text-[#526B73] dark:text-[#99B0B8]">
                This guided process snapshots the entire outgoing year into an immutable archive, creates a safety backup automatically, appends student history, moves pass-out/TC records to Alumni, and updates rolls atomically. If any error occurs, everything rolls back.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Current Year</label>
                  <input value={settings.academicYear} disabled className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-[#F4F7F8] dark:bg-[#1B2E35] px-3 py-2 text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Next Academic Year *</label>
                  <input value={nextYear} onChange={(e) => setNextYear(e.target.value)} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Final Examination</label>
                  <select value={finalExamId} onChange={(e) => setFinalExamId(e.target.value)} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm">
                    {settings.exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="text-xs text-[#526B73]">
                Active students eligible for evaluation: <strong className="font-mono">{activeYearStudents.length}</strong>
              </div>
              <button
                onClick={generateProposals}
                disabled={activeYearStudents.length === 0 || !nextYear.trim() || nextYear.trim() === settings.academicYear}
                className="px-5 py-2.5 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349] disabled:opacity-40"
              >
                Calculate Results & Build Proposal →
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-medium text-[#526B73]">Roll Mode:</span>
                  <button
                    onClick={() => handleRollModeChange('merit')}
                    className={`px-3 py-1.5 rounded border text-xs font-medium ${rollMode === 'merit' ? 'bg-[#0E5A61] text-white border-[#0E5A61]' : 'border-[#D4DEE1] dark:border-[#274049]'}`}
                  >
                    Merit Mode (Promoted first)
                  </button>
                  <button
                    onClick={() => handleRollModeChange('keep')}
                    className={`px-3 py-1.5 rounded border text-xs font-medium ${rollMode === 'keep' ? 'bg-[#0E5A61] text-white border-[#0E5A61]' : 'border-[#D4DEE1] dark:border-[#274049]'}`}
                  >
                    Keep Mode (Preserve roll)
                  </button>
                </div>
                <div className="text-xs text-[#526B73] tabular-nums">
                  Promote: <strong>{summary.promote}</strong> · Retain: <strong>{summary.retain}</strong> · Pass-out: <strong>{summary.pass_out}</strong> · TC: <strong>{summary.transferred}</strong>
                </div>
              </div>

              <div className="overflow-auto table-scroll max-h-[55vh] border border-[#D4DEE1] dark:border-[#274049] rounded-lg">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] sticky top-0">
                    <tr>
                      <th className="px-2.5 py-2 text-left">From</th>
                      <th className="px-2.5 py-2 text-left">Student</th>
                      <th className="px-2.5 py-2 text-right">Total / GPA</th>
                      <th className="px-2.5 py-2 text-center">Result</th>
                      <th className="px-2.5 py-2 text-left">Action</th>
                      <th className="px-2.5 py-2 text-left">To Class / Sec</th>
                      <th className="px-2.5 py-2 text-right">New Roll</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
                    {proposals.map((p) => (
                      <tr key={p.studentId}>
                        <td className="px-2.5 py-2 font-mono">{p.fromClass}-{p.fromSection} · {p.fromRoll}</td>
                        <td className="px-2.5 py-2 font-medium">{p.studentName}</td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">{p.totalMarks} · {p.gpa.toFixed(2)}</td>
                        <td className="px-2.5 py-2 text-center font-medium">
                          <span className={p.resultStatus === 'Passed' ? 'text-[#1D7A4D]' : p.resultStatus === 'Failed' ? 'text-[#B3342F]' : 'text-[#E0A22A]'}>
                            {p.resultStatus}
                          </span>
                        </td>
                        <td className="px-2.5 py-2">
                          <select
                            value={p.action}
                            onChange={(e) => handleActionChange(p.studentId, e.target.value as PromotionAction)}
                            className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1 text-xs"
                          >
                            <option value="promote">Promote</option>
                            <option value="retain">Retain</option>
                            <option value="pass_out">Pass-out / Alumni</option>
                            <option value="transferred">TC / Left</option>
                          </select>
                        </td>
                        <td className="px-2.5 py-2">
                          {p.action === 'pass_out' || p.action === 'transferred' ? (
                            <span className="text-[#526B73]">Alumni Registry</span>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono">{p.toClass}-</span>
                              <select
                                value={p.toSection}
                                onChange={(e) => handleSectionChange(p.studentId, e.target.value)}
                                className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-1.5 py-0.5 text-xs"
                              >
                                {settings.sections.map((s) => <option key={s} value={s}>{s}</option>)}
                              </select>
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums">
                          {p.action === 'pass_out' || p.action === 'transferred' ? '—' : p.toRoll}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between pt-2">
                <button onClick={() => setStep(1)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] text-sm">
                  ← Back
                </button>
                <button onClick={() => setStep(3)} className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]">
                  Preview & Confirm →
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 max-w-xl">
              <h3 className="text-base font-semibold">Final Confirmation Summary</h3>
              <div className="rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span>Transition:</span><strong className="font-mono">{settings.academicYear} → {nextYear}</strong></div>
                <div className="flex justify-between"><span>Roll assignment mode:</span><strong className="capitalize">{rollMode}</strong></div>
                <div className="flex justify-between"><span>Promoted students:</span><strong className="font-mono text-[#1D7A4D]">{summary.promote}</strong></div>
                <div className="flex justify-between"><span>Retained students:</span><strong className="font-mono text-[#E0A22A]">{summary.retain}</strong></div>
                <div className="flex justify-between"><span>Pass-out to Alumni:</span><strong className="font-mono">{summary.pass_out}</strong></div>
                <div className="flex justify-between"><span>TC / Transferred:</span><strong className="font-mono">{summary.transferred}</strong></div>
              </div>
              <p className="text-xs text-[#526B73]">
                An automatic local safety backup snapshot will be created before archiving {settings.academicYear} and transitioning to {nextYear}.
              </p>
              <div className="flex gap-2">
                <button onClick={() => setStep(2)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] text-sm">← Back</button>
                <button
                  onClick={() => setConfirmOpen(true)}
                  disabled={executing}
                  className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-semibold hover:bg-[#0A4349] disabled:opacity-40"
                >
                  {executing ? 'Processing...' : 'Create Backup & Execute Promotion'}
                </button>
              </div>
            </div>
          )}

          {step === 4 && report && (
            <div className="space-y-4 max-w-lg">
              <div className="flex items-center gap-2.5 text-[#1D7A4D]">
                <CheckCircle2 className="w-6 h-6" />
                <h3 className="text-lg font-semibold">Year-End Transition Completed</h3>
              </div>
              <div className="rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] p-4 text-sm space-y-1.5 tabular-nums">
                <div>Immutable archive saved for year: <strong>{report.archiveYear}</strong></div>
                <div>Promoted: <strong>{report.promoted}</strong> · Retained: <strong>{report.retained}</strong></div>
                <div>Passed out: <strong>{report.passedOut}</strong> · TC/Left: <strong>{report.transferred}</strong></div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setTab('archives')} className="px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium">
                  View Archive
                </button>
                <button
                  onClick={() => {
                    setStep(1);
                    setReport(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D4DEE1] text-sm"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Start Another
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'archives' && (
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg overflow-hidden">
          {archives.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#526B73]">
              No academic year archives yet. Archives are created atomically during year-end promotion.
            </div>
          ) : (
            <table className="w-full text-sm border-collapse">
              <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-xs text-[#526B73]">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Academic Year</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Archived At</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Students</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Subjects</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Marks</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Checksum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
                {archives.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{a.academicYear} (Read-only)</td>
                    <td className="px-4 py-2.5 text-xs">{formatDateTime(a.archivedAt, settings.timezone)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{a.studentsSnapshot.length}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{a.subjectsSnapshot.length}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{a.marksSnapshot.length}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[#526B73]">{a.checksum.slice(0, 12)}…</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'alumni' && (
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg overflow-hidden">
          {alumni.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#526B73]">
              No alumni or TC/transferred records yet.
            </div>
          ) : (
            <table className="w-full text-sm border-collapse">
              <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-xs text-[#526B73]">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Name</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Exit Year</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Status</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Last Class/Sec/Roll</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Final Total / GPA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
                {alumni.map((al) => (
                  <tr key={al.id}>
                    <td className="px-4 py-2.5 font-medium">{al.name}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{al.outYear}</td>
                    <td className="px-4 py-2.5 capitalize text-xs">{al.outStatus.replace('_', ' ')}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{al.lastClass}-{al.lastSection} · {al.lastRoll}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs">
                      {al.finalTotal !== undefined ? `${al.finalTotal} · GPA ${al.finalGpa?.toFixed(2)} (${al.finalGrade})` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Atomic Year-End Promotion"
        description={`Proceed with archiving ${settings.academicYear} and switching active academic year to ${nextYear}? Active marks for ${settings.academicYear} will be cleared ONLY after the archive and student updates succeed.`}
        confirmLabel="Execute Promotion"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={executeTransition}
      />
    </div>
  );
};
