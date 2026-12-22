import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, CloudUpload, Download, RefreshCw, ShieldAlert, Upload } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { DEFAULT_FEATURE_FLAGS, FeatureFlags } from '../../domain/types';
import {
  DEFAULT_DEVELOPER_CREDIT_BN,
  DEFAULT_DEVELOPER_CREDIT_EN,
  LIFETIME_COPYRIGHT_BN,
  LIFETIME_COPYRIGHT_EN,
} from '../../domain/credits';
import { schoolRepo } from '../../data/repositories/SchoolRepository';
import { buildPublicResultProjection, calculateCohortResults } from '../../domain/calculations';
import { publishResultsToCloud, resolveConflict } from '../../data/firebase/syncService';
import { clearSampleData, loadSampleData } from '../../data/sampleData';
import { downloadTextFile, formatDateTime, hashPassword, nowIso, sha256Hex } from '../../domain/utils';
import { ConfirmDialog } from '../../components/ConfirmDialog';

type Section = 'institution' | 'academic' | 'publication' | 'backup' | 'sync' | 'security' | 'about';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings, changeLocalPassword, localAuthInfo, students, subjects, allMarks, outbox, backups, firebaseUser, syncNow, refreshAll, toast, currentActor } = useApp();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as Section | null;
  const validSections: Section[] = ['institution', 'academic', 'publication', 'backup', 'sync', 'security', 'about'];
  const [section, setSection] = useState<Section>(tabParam && validSections.includes(tabParam) ? tabParam : 'institution');
  const [draft, setDraft] = useState(settings);
  const [newClass, setNewClass] = useState('');
  const [newSection, setNewSection] = useState('');
  const [publishing, setPublishing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreText, setRestoreText] = useState<string | null>(null);
  const [restoreSummary, setRestoreSummary] = useState<ReturnType<typeof schoolRepo.validateBackupJson>['summary'] | null>(null);
  const [restoreConfirmPhrase, setRestoreConfirmPhrase] = useState('');
  const [lastBackupVerify, setLastBackupVerify] = useState<{
    filename: string;
    checksum: string;
    exportedAt: string;
    sizeKb: number;
    counts: { students: number; subjects: number; marks: number };
  } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  // Local password change / initial setup
  const [newUsername, setNewUsername] = useState(localAuthInfo?.adminUsername || 'admin');
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');

  useEffect(() => {
    const t = searchParams.get('tab') as Section | null;
    if (t && validSections.includes(t)) setSection(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const saveDraft = async () => {
    await updateSettings(draft);
    toast('success', 'Settings saved locally and queued for sync.');
  };

  const handleImageUpload = (file: File | undefined, key: 'logoDataUrl' | 'signatureDataUrl') => {
    if (!file) return;
    if (file.size > 400 * 1024) {
      toast('error', 'Please choose an image smaller than 400 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDraft((d) => ({ ...d, [key]: String(reader.result ?? '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleClassTeacherNameChange = (cls: string, name: string) => {
    setDraft((d) => {
      const current = d.classTeachers ?? {};
      return {
        ...d,
        classTeachers: {
          ...current,
          [cls]: { ...current[cls], name },
        },
      };
    });
  };

  const handleClassTeacherSigUpload = (cls: string, file: File | undefined) => {
    if (!file) return;
    if (file.size > 300 * 1024) {
      toast('error', 'Please choose a signature image smaller than 300 KB (PNG/JPG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      setDraft((d) => {
        const current = d.classTeachers ?? {};
        return {
          ...d,
          classTeachers: {
            ...current,
            [cls]: { name: current[cls]?.name ?? '', signatureDataUrl: dataUrl },
          },
        };
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveClassTeacherSig = (cls: string) => {
    setDraft((d) => {
      const current = d.classTeachers ?? {};
      return {
        ...d,
        classTeachers: {
          ...current,
          [cls]: { name: current[cls]?.name ?? '', signatureDataUrl: '' },
        },
      };
    });
  };

  const handleExportBackup = async () => {
    const json = await schoolRepo.buildBackupPayload();
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `school-backup-${settings.academicYear}-${dateStr}.json`;
    const checksum = await sha256Hex(json);
    const parsed = JSON.parse(json) as { students?: unknown[]; subjects?: unknown[]; marks?: unknown[]; exportedAt?: string };
    downloadTextFile(filename, json, 'application/json');
    await schoolRepo.createLocalSnapshot(`Manual download (${dateStr}) · #${checksum.slice(0, 8)}`, 'manual');
    setLastBackupVerify({
      filename,
      checksum,
      exportedAt: parsed.exportedAt || nowIso(),
      sizeKb: Math.max(1, Math.round((new Blob([json]).size / 1024) * 10) / 10),
      counts: {
        students: parsed.students?.length ?? 0,
        subjects: parsed.subjects?.length ?? 0,
        marks: parsed.marks?.length ?? 0,
      },
    });
    await refreshAll();
    toast('success', 'Unencrypted portable JSON backup downloaded & verified.');
  };

  const handleBackupFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const check = schoolRepo.validateBackupJson(text);
      if (!check.valid || !check.summary) {
        toast('error', check.error || 'Invalid backup file.');
        return;
      }
      setRestoreText(text);
      setRestoreSummary(check.summary);
      setRestoreConfirmPhrase('');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!restoreText) return;
    if (restoreConfirmPhrase.trim().toUpperCase() !== 'RESTORE') {
      toast('error', 'Please type RESTORE to confirm overwriting live data.');
      return;
    }
    try {
      await schoolRepo.restoreBackupJson(restoreText, currentActor);
      await refreshAll();
      const fresh = await schoolRepo.getSettings();
      setDraft(fresh);
      setRestoreText(null);
      setRestoreSummary(null);
      setRestoreConfirmPhrase('');
      toast('success', 'Backup restored successfully. A safety snapshot of previous data was saved.');
    } catch (e) {
      toast('error', e instanceof Error ? e.message : String(e));
    }
  };

  const handlePublishOnline = async (examId: string) => {
    if (!firebaseUser) {
      toast('info', 'Please sign in with Google to publish online results.');
      return;
    }
    setPublishing(true);
    try {
      const pubKey = `${settings.academicYear}__${examId}`;
      const pubCfg = draft.publicationSettingsByYearExam[pubKey] ?? {
        enabled: true,
        releaseAt: null,
        showPosition: true,
      };
      const examName = settings.exams.find((x) => x.id === examId)?.name ?? examId;
      const activeStudents = students.filter((s) => s.status === 'active' && s.academicYear === settings.academicYear);
      const examMarks = allMarks.filter((m) => m.academicYear === settings.academicYear && m.examId === examId);
      const ranked = calculateCohortResults(activeStudents, subjects, examMarks, examId, draft);
      const projections = ranked.map((r) =>
        buildPublicResultProjection(r, examName, draft, nowIso(), pubCfg.releaseAt, pubCfg.enabled)
      );
      const count = await publishResultsToCloud(projections);
      toast('success', `Published ${count} privacy-safe result record(s) to Cloud Firestore.`);
    } catch (e) {
      toast('error', e instanceof Error ? e.message : String(e));
    } finally {
      setPublishing(false);
    }
  };

  const handleChangeLocalPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) {
      toast('error', 'New password must be at least 6 characters.');
      return;
    }
    const la = await schoolRepo.getLocalAuth();
    if (la && !la.isDefaultPassword) {
      const { hash } = await hashPassword(oldPass, la.passwordSalt);
      if (hash !== la.passwordHash) {
        toast('error', 'Current password is incorrect.');
        return;
      }
    }
    await changeLocalPassword(newUsername, newPass);
    setOldPass('');
    setNewPass('');
  };

  const conflicts = outbox.filter((o) => o.state === 'conflict');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-5">
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-2 h-fit space-y-0.5">
        {[
          { id: 'institution' as Section, label: 'Institution Profile' },
          { id: 'academic' as Section, label: 'Academic & Grading' },
          { id: 'publication' as Section, label: 'Public Result Controls' },
          { id: 'backup' as Section, label: 'Backup & Restore' },
          { id: 'sync' as Section, label: `Cloud Sync (${outbox.filter((i) => i.state !== 'synced').length})` },
          { id: 'security' as Section, label: 'Account & Security' },
          { id: 'about' as Section, label: 'About / Credits' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setSection(item.id)}
            className={`w-full text-left px-3 py-2 rounded-md text-xs font-medium transition ${
              section === item.id ? 'bg-[#0E5A61] text-white' : 'text-[#526B73] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 space-y-5">
        {section === 'institution' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Institution Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">School Name (English)</label>
                <input value={draft.schoolName} onChange={(e) => setDraft({ ...draft, schoolName: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">School Name (Bengali)</label>
                <input value={draft.schoolNameBn} onChange={(e) => setDraft({ ...draft, schoolNameBn: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">EIIN</label>
                <input value={draft.eiin} onChange={(e) => setDraft({ ...draft, eiin: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Education Board (বোর্ড)</label>
                <input value={draft.boardName ?? ''} onChange={(e) => setDraft({ ...draft, boardName: e.target.value })} placeholder="e.g. Dhaka / Rajshahi" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Phone</label>
                <input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Email</label>
                <input value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Website</label>
                <input value={draft.website} onChange={(e) => setDraft({ ...draft, website: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Address</label>
                <input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Head Teacher Name</label>
                <input value={draft.headTeacherName} onChange={(e) => setDraft({ ...draft, headTeacherName: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Timezone</label>
                <input value={draft.timezone} onChange={(e) => setDraft({ ...draft, timezone: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Currency Symbol (মুদ্রার চিহ্ন)</label>
                <input value={draft.currencySymbol ?? '৳'} onChange={(e) => setDraft({ ...draft, currencySymbol: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm font-mono" placeholder="৳" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Currency Code</label>
                <input value={draft.currencyCode ?? 'BDT'} onChange={(e) => setDraft({ ...draft, currencyCode: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm font-mono" placeholder="BDT" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">System Theme (থিম)</label>
                <select
                  value={draft.theme ?? 'light'}
                  onChange={(e) => {
                    const nextTheme = e.target.value as 'light' | 'dark';
                    setDraft({ ...draft, theme: nextTheme });
                    updateSettings({ ...settings, theme: nextTheme });
                  }}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm"
                >
                  <option value="light">Light Mode (হালকা থিম)</option>
                  <option value="dark">Dark Mode (ডার্ক থিম)</option>
                </select>
                <p className="text-[11px] text-[#526B73] mt-1">
                  A4/Legal printing automatically uses high-contrast white paper output.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Default Language (ভাষা)</label>
                <select
                  value={draft.language ?? 'bn'}
                  onChange={(e) => {
                    const nextLang = e.target.value as 'bn' | 'en';
                    setDraft({ ...draft, language: nextLang });
                    updateSettings({ ...settings, language: nextLang });
                  }}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm"
                >
                  <option value="bn">বাংলা (Bangla)</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">School Logo (optional, &lt;400KB)</label>
                <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e.target.files?.[0], 'logoDataUrl')} className="text-xs" />
                {draft.logoDataUrl && <img src={draft.logoDataUrl} alt="Logo" className="mt-2 h-12 object-contain border rounded p-1 bg-white" />}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Head Teacher Signature</label>
                <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e.target.files?.[0], 'signatureDataUrl')} className="text-xs" />
                {draft.signatureDataUrl && <img src={draft.signatureDataUrl} alt="Head Teacher Signature" className="mt-2 h-10 object-contain border rounded p-1 bg-white" />}
              </div>
            </div>

            {/* Class-Wise Class Teacher Name & Signature Configuration */}
            <div className="border-t border-[#D4DEE1] dark:border-[#274049] pt-4 space-y-2.5">
              <div>
                <h3 className="text-sm font-semibold text-[#0E5A61] dark:text-[#7CD0D8]">
                  Class-Wise Class Teacher Name &amp; Signature (শ্রেণি শিক্ষক)
                </h3>
                <p className="text-xs text-[#526B73]">
                  Each student&apos;s Report Card automatically displays their assigned class&apos;s Class Teacher name and signature image (PNG/JPG, max 300 KB).
                </p>
              </div>
              <div className="overflow-x-auto border border-[#D4DEE1] dark:border-[#274049] rounded-lg">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] text-[#526B73]">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold w-28">Class</th>
                      <th className="px-3 py-2 text-left font-semibold">Class Teacher Name</th>
                      <th className="px-3 py-2 text-left font-semibold">Signature Image (PNG/JPG)</th>
                      <th className="px-3 py-2 text-center font-semibold w-32">Preview</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
                    {draft.classes.map((cls) => {
                      const entry = draft.classTeachers?.[cls];
                      return (
                        <tr key={cls}>
                          <td className="px-3 py-2 font-semibold text-[#0A4349] dark:text-[#7CD0D8]">
                            Class {cls}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              value={entry?.name ?? ''}
                              onChange={(e) => handleClassTeacherNameChange(cls, e.target.value)}
                              placeholder={`Class ${cls} Teacher Name`}
                              className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5 text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="file"
                              accept="image/png,image/jpeg"
                              onChange={(e) => handleClassTeacherSigUpload(cls, e.target.files?.[0])}
                              className="text-[11px] max-w-[190px]"
                            />
                          </td>
                          <td className="px-3 py-2 text-center">
                            {entry?.signatureDataUrl ? (
                              <div className="inline-flex flex-col items-center gap-1">
                                <img
                                  src={entry.signatureDataUrl}
                                  alt={`Class ${cls} Teacher Signature`}
                                  className="h-8 max-w-[100px] object-contain border rounded bg-white p-0.5"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveClassTeacherSig(cls)}
                                  className="text-[10px] text-[#B3342F] hover:underline"
                                >
                                  Remove
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-[#99B0B8]">No signature</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <button onClick={saveDraft} className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]">Save Profile</button>
          </div>
        )}

        {section === 'academic' && (
          <div className="space-y-5">
            <h2 className="text-base font-semibold">Academic Setup & Grading Policy</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Active Academic Year</label>
                <input value={draft.academicYear} onChange={(e) => setDraft({ ...draft, academicYear: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm tabular-nums" />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#D4DEE1] dark:border-[#274049] pt-4 text-sm">
              <div className="p-3 rounded-lg bg-[#E6F1F2] dark:bg-[#1B2E35] text-xs text-[#0E5A61] dark:text-[#7CD0D8] leading-relaxed">
                <strong>পরীক্ষা ও নম্বর নীতিমালা (Mandatory Override):</strong> মাসিক/সাপ্তাহিক পরীক্ষা ও CA ৮০%/২০% রূপান্তর বন্ধ করা হয়েছে। শুধুমাত্র <strong>অর্ধবার্ষিক (Half-Yearly)</strong> এবং <strong>বার্ষিক (Annual)</strong> পরীক্ষা চালু রয়েছে।
                <br />
                সাধারণ বিষয়: ১০০ · ৬ষ্ঠ–৮ম আইসিটি: ৫০ (CQ 10 + MCQ 15 + Practical 25) · ৯ম–১০ম আইসিটি ও বিজ্ঞান: ৫০ (MCQ 25 + Practical 25)।
              </div>
              <div className="p-3 rounded-lg bg-[#FDF8EE] dark:bg-[#231F16] border border-[#EBD6A8] dark:border-[#4A3F26] text-xs text-[#6E531A] dark:text-[#E8C97F] leading-relaxed">
                <strong>পাস নীতিমালা (Mandatory Pass-Rule Override):</strong>
                <br />
                • <strong>৬ষ্ঠ–৮ম শ্রেণি (Combined Pass):</strong> Written + MCQ + Practical (থাকলে) মিলিয়ে মোট নম্বরের ≥ ৩৩% পেলে পাস (অনুপস্থিত না হলে)।
                <br />
                • <strong>৯ম–১০ম শ্রেণি (Strict Component-Wise Pass):</strong> প্রতিটি সক্রিয় অংশ (max &gt; 0 — Written, MCQ, Practical) আলাদাভাবে নিজ পূর্ণমানের ≥ ৩৩% পেতে হবে; যেকোনো একটিতে ৩৩%-এর কম বা অনুপস্থিত হলে ফেল (মোট নম্বর বা পুরোনো D-গ্রেড নিয়ম প্রযোজ্য নয়)।
              </div>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={draft.gradingPolicy.requireOptionalForComplete}
                  onChange={(e) => setDraft({ ...draft, gradingPolicy: { ...draft.gradingPolicy, requireOptionalForComplete: e.target.checked } })}
                  className="mt-1"
                />
                <span>Require 4th/optional subject mark entry for Complete status</span>
              </label>

              <div className="pt-3 border-t border-[#D4DEE1] dark:border-[#274049]">
                <div className="text-xs font-semibold mb-1.5">
                  Combined Final Result Weighting (Half-Yearly + Annual Only)
                </div>
                <p className="text-[11px] text-[#526B73] mb-2">
                  Used strictly by the optional Combined Final Result sheet (no 3rd term, no tutorial/monthly CA). Must total 100%.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-md text-xs">
                  <div>
                    <label className="block font-medium text-[#526B73] mb-1">Half-Yearly (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.combinedFinalWeights?.halfYearly ?? 50}
                      onChange={(e) => {
                        const hy = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                        setDraft({
                          ...draft,
                          combinedFinalWeights: { halfYearly: hy, annual: 100 - hy },
                        });
                      }}
                      className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#526B73] mb-1">Annual (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.combinedFinalWeights?.annual ?? 50}
                      onChange={(e) => {
                        const an = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                        setDraft({
                          ...draft,
                          combinedFinalWeights: { halfYearly: 100 - an, annual: an },
                        });
                      }}
                      className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5 font-mono tabular-nums"
                    />
                  </div>
                  <div className="flex items-end pb-2 text-[11px] font-mono text-[#0E5A61] dark:text-[#7CD0D8] font-semibold">
                    Total: {(draft.combinedFinalWeights?.halfYearly ?? 50) + (draft.combinedFinalWeights?.annual ?? 50)}%
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#D4DEE1] dark:border-[#274049]">
                <div className="text-xs font-semibold mb-2">Optional Modules (Feature Flags)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['feesEnabled', 'Fees Collection & Deletion Log (ফি আদায়)'],
                      ['enquiriesEnabled', 'Admission Enquiry Pipeline (ভর্তি অনুসন্ধান)'],
                      ['expensesEnabled', 'Day-Book & Expenses (হিসাব ও ব্যয়)'],
                      ['seatMapEnabled', 'Hall / Room Seat Occupancy Map (রুম ম্যাপ)'],
                      ['noticesEnabled', 'Latest Notices Widget (নোটিশ)'],
                      ['timetableEnabled', 'Class Timetable Widget (ক্লাস রুটিন)'],
                    ] as Array<[keyof FeatureFlags, string]>
                  ).map(([key, label]) => {
                    const flags = { ...DEFAULT_FEATURE_FLAGS, ...(draft.featureFlags ?? {}) };
                    return (
                      <label key={key} className="flex items-center gap-2 p-2 rounded border border-[#D4DEE1] dark:border-[#274049]">
                        <input
                          type="checkbox"
                          checked={flags[key]}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              featureFlags: { ...flags, [key]: e.target.checked },
                            })
                          }
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#D4DEE1] dark:border-[#274049] pt-4">
              <div>
                <div className="text-xs font-semibold mb-1">Classes</div>
                <div className="flex flex-wrap gap-1 mb-2 text-xs font-mono">
                  {draft.classes.map((c) => (
                    <span key={c} className="px-2 py-0.5 rounded bg-[#F4F7F8] dark:bg-[#1B2E35]">{c}</span>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input value={newClass} onChange={(e) => setNewClass(e.target.value)} placeholder="Add class" className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1 text-xs" />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newClass.trim() || draft.classes.includes(newClass.trim())) return;
                      setDraft({ ...draft, classes: [...draft.classes, newClass.trim()] });
                      setNewClass('');
                    }}
                    className="px-2.5 py-1 rounded bg-[#0E5A61] text-white text-xs"
                  >Add</button>
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold mb-1">Sections</div>
                <div className="flex flex-wrap gap-1 mb-2 text-xs font-mono">
                  {draft.sections.map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-[#F4F7F8] dark:bg-[#1B2E35]">{s}</span>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input value={newSection} onChange={(e) => setNewSection(e.target.value)} placeholder="Add section" className="w-full rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1 text-xs" />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSection.trim() || draft.sections.includes(newSection.trim())) return;
                      setDraft({ ...draft, sections: [...draft.sections, newSection.trim()] });
                      setNewSection('');
                    }}
                    className="px-2.5 py-1 rounded bg-[#0E5A61] text-white text-xs"
                  >Add</button>
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold mb-1">Examinations (Fixed Policy)</div>
                <div className="space-y-1 mb-2 text-xs">
                  {draft.exams.map((ex) => (
                    <div key={ex.id} className="px-2 py-1 rounded bg-[#F4F7F8] dark:bg-[#1B2E35] font-medium">
                      {ex.nameBn ? `${ex.nameBn} (${ex.name})` : ex.name}
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-[#526B73]">
                  Only Half-Yearly &amp; Annual exams are enabled.
                </p>
              </div>
            </div>

            <button onClick={saveDraft} className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]">Save Academic Settings</button>
          </div>
        )}

        {section === 'publication' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Public Result Publication Controls</h2>
            <p className="text-xs text-[#526B73]">
              Only approved non-PII fields are exposed when published. Scheduled release timestamps prevent early access.
            </p>
            <div className="space-y-3">
              {draft.exams.map((ex) => {
                const key = `${draft.academicYear}__${ex.id}`;
                const cfg = draft.publicationSettingsByYearExam[key] ?? {
                  enabled: false,
                  releaseAt: null,
                  showPosition: true,
                };
                const patch = (p: Partial<typeof cfg>) =>
                  setDraft({
                    ...draft,
                    publicationSettingsByYearExam: {
                      ...draft.publicationSettingsByYearExam,
                      [key]: { ...cfg, ...p },
                    },
                  });

                return (
                  <div key={ex.id} className="border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{ex.name} ({draft.academicYear})</span>
                      <div className="flex items-center gap-3 text-xs">
                        <label className="flex items-center gap-1.5">
                          <input type="checkbox" checked={cfg.enabled} onChange={(e) => patch({ enabled: e.target.checked })} />
                          Enabled
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input type="checkbox" checked={cfg.showPosition} onChange={(e) => patch({ showPosition: e.target.checked })} />
                          Show Position
                        </label>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <label className="block text-xs text-[#526B73] mb-1">Scheduled Release Time (optional)</label>
                        <input
                          type="datetime-local"
                          value={cfg.releaseAt ? cfg.releaseAt.slice(0, 16) : ''}
                          onChange={(e) => patch({ releaseAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
                          className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <button
                        onClick={() => handlePublishOnline(ex.id)}
                        disabled={publishing || !firebaseUser}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium disabled:opacity-40"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        {publishing ? 'Publishing...' : 'Publish to Cloud'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <button onClick={saveDraft} className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]">Save Publication Settings</button>
          </div>
        )}

        {section === 'backup' && (
          <div className="space-y-5">
            <h2 className="text-base font-semibold">Portable Backup & Restore (Unencrypted JSON)</h2>
            <p className="text-xs text-[#526B73]">
              No locked ZIP or fixed archive password. Restore always validates the file schema and creates a safety snapshot first.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button onClick={handleExportBackup} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]">
                <Download className="w-4 h-4" />
                Download Full JSON Backup
              </button>
              <input ref={fileInputRef} type="file" accept=".json,application/json" className="hidden" onChange={handleBackupFileSelect} />
              <button onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-sm font-medium">
                <Upload className="w-4 h-4" />
                Import & Restore Backup
              </button>
              <button
                onClick={async () => {
                  const res = await loadSampleData();
                  await refreshAll();
                  setDraft(await schoolRepo.getSettings());
                  toast('success', `Loaded ${res.students} sample students & ${res.subjects} subjects.`);
                }}
                className="px-4 py-2 rounded-lg border border-[#0E5A61]/40 text-[#0E5A61] dark:text-[#7CD0D8] text-sm font-medium"
              >
                Load Sample Data
              </button>
            </div>

            {lastBackupVerify && (
              <div className="border border-emerald-400/70 rounded-lg p-4 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300 text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Post-Backup Verification Passed</span>
                </div>
                <div>File: <strong className="font-mono">{lastBackupVerify.filename}</strong> ({lastBackupVerify.sizeKb} KB)</div>
                <div className="font-mono text-[11px] break-all">SHA-256: {lastBackupVerify.checksum}</div>
                <div className="tabular-nums text-[#526B73] dark:text-[#99B0B8]">
                  Exported: {formatDateTime(lastBackupVerify.exportedAt, settings.timezone)} · Students: {lastBackupVerify.counts.students} · Subjects: {lastBackupVerify.counts.subjects} · Marks: {lastBackupVerify.counts.marks}
                </div>
                <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80 pt-1">
                  Verification note: Store a second copy of this unencrypted JSON file offline (USB / Drive). Restore enforces schema check + pre-restore safety snapshot.
                </p>
              </div>
            )}

            {restoreSummary && (
              <div className="border-2 border-[#0E5A61] rounded-lg p-4 bg-[#E6F1F2]/60 dark:bg-[#1B2E35] space-y-2.5 text-sm">
                <div className="font-semibold">Safe Restore Preview — Pre-Restore Snapshot Enforced</div>
                <div className="text-xs tabular-nums">
                  Institution: <strong>{restoreSummary.schoolName}</strong> · Year: <strong>{restoreSummary.academicYear}</strong> · Exported: {formatDateTime(restoreSummary.exportedAt, settings.timezone)}
                </div>
                <div className="text-xs tabular-nums">
                  Students: {restoreSummary.students} · Subjects: {restoreSummary.subjects} · Marks: {restoreSummary.marks} · Archives: {restoreSummary.archives} · Alumni: {restoreSummary.alumni}
                </div>
                <p className="text-[11px] text-[#526B73] dark:text-[#99B0B8]">
                  A local safety snapshot of your current live database will be automatically saved before overwriting. Type <strong className="font-mono text-[#B3342F]">RESTORE</strong> below to proceed.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    value={restoreConfirmPhrase}
                    onChange={(e) => setRestoreConfirmPhrase(e.target.value)}
                    placeholder="Type RESTORE to confirm"
                    className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-1.5 text-xs font-mono w-48"
                  />
                  <button
                    onClick={handleConfirmRestore}
                    disabled={restoreConfirmPhrase.trim().toUpperCase() !== 'RESTORE'}
                    className="px-4 py-1.5 rounded bg-[#0E5A61] text-white text-xs font-semibold disabled:opacity-40"
                  >
                    Confirm Restore
                  </button>
                  <button
                    onClick={() => { setRestoreText(null); setRestoreSummary(null); setRestoreConfirmPhrase(''); }}
                    className="px-4 py-1.5 rounded border border-[#D4DEE1] text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="border-t border-[#D4DEE1] dark:border-[#274049] pt-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-[#526B73]">Backup &amp; Safety Snapshot History ({backups.length})</h3>
                <span className="text-[11px] text-[#526B73]">Local-first · Optional cloud sync only when signed in</span>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {backups.length === 0 ? (
                  <div className="text-xs text-[#526B73] py-4 text-center bg-[#F4F7F8] dark:bg-[#1B2E35] rounded">
                    No backup snapshots yet. Click &ldquo;Download Full JSON Backup&rdquo; to create your first verified backup.
                  </div>
                ) : (
                  backups.map((b) => (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 text-xs p-2.5 rounded bg-[#F4F7F8] dark:bg-[#1B2E35]">
                      <div className="min-w-0">
                        <div className="font-medium flex items-center gap-2">
                          <span className="truncate">{b.label}</span>
                          <span className="px-1.5 py-0.5 rounded bg-[#E6F1F2] dark:bg-[#0F1A1E] text-[#0E5A61] dark:text-[#7CD0D8] text-[10px] font-mono uppercase">
                            {b.reason.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[#526B73] tabular-nums">
                          {formatDateTime(b.createdAt, settings.timezone)} · v{b.schemaVersion} · {b.counts.students} students · {b.counts.marks} marks
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          onClick={() => {
                            const check = schoolRepo.validateBackupJson(b.dataJson);
                            if (!check.valid || !check.summary) {
                              toast('error', check.error || 'Snapshot validation failed.');
                              return;
                            }
                            setRestoreText(b.dataJson);
                            setRestoreSummary(check.summary);
                            setRestoreConfirmPhrase('');
                          }}
                          className="text-amber-700 dark:text-amber-400 font-medium hover:underline"
                        >
                          Safe Restore
                        </button>
                        <button
                          onClick={() => downloadTextFile(`snapshot-${b.createdAt.slice(0, 10)}.json`, b.dataJson, 'application/json')}
                          className="text-[#0E5A61] dark:text-[#7CD0D8] font-medium hover:underline"
                        >
                          Download
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border-t border-[#B3342F]/30 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#B3342F] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" /> Danger Zone: Reset All Data
                  </h3>
                  <p className="text-xs text-[#526B73]">Clears all active records, archives, alumni, and sample data after creating a safety snapshot.</p>
                </div>
                <button onClick={() => setResetOpen(true)} className="px-4 py-2 rounded-lg bg-[#B3342F] text-white text-xs font-semibold">
                  Reset All Data
                </button>
              </div>
            </div>
          </div>
        )}

        {section === 'sync' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Cloud Sync Outbox & Conflict Resolution</h2>
              <button onClick={syncNow} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-semibold">
                <RefreshCw className="w-3.5 h-3.5" /> Sync Now
              </button>
            </div>

            {conflicts.length > 0 && (
              <div className="space-y-2 border border-[#B3342F]/40 rounded-lg p-4 bg-[#FDF2F2] dark:bg-[#3A1E1E]/30">
                <div className="text-sm font-semibold text-[#B3342F]">Conflicts requiring manual resolution ({conflicts.length})</div>
                {conflicts.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-xs bg-white dark:bg-[#15242A] p-2.5 rounded border border-[#D4DEE1]">
                    <span>{c.entity} / {c.entityId} — {c.lastError}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          await resolveConflict(c, 'use_local');
                          await refreshAll();
                          toast('success', 'Kept local version and pushed to cloud.');
                        }}
                        className="px-2.5 py-1 rounded bg-[#0E5A61] text-white"
                      >Keep Local</button>
                      <button
                        onClick={async () => {
                          await resolveConflict(c, 'use_remote');
                          await refreshAll();
                          toast('success', 'Accepted remote cloud version.');
                        }}
                        className="px-2.5 py-1 rounded border border-[#D4DEE1]"
                      >Use Cloud</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="text-xs text-[#526B73]">
              Total outbox entries: {outbox.length} · Pending: {outbox.filter((i) => i.state === 'pending').length} · Synced: {outbox.filter((i) => i.state === 'synced').length}
            </div>
          </div>
        )}

        {section === 'security' && (
          <div className="space-y-4 max-w-md">
            <h2 className="text-base font-semibold">
              {localAuthInfo && !localAuthInfo.isDefaultPassword
                ? 'Change Local Administrator Password / PIN'
                : 'Set Local Administrator Credentials'}
            </h2>
            <p className="text-xs text-[#526B73]">
              Passwords are hashed using Web Crypto PBKDF2-SHA256 with a random salt. There is no Machine ID, vendor license, or fixed default PIN.
            </p>
            <form onSubmit={handleChangeLocalPassword} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Admin Username</label>
                <input type="text" required value={newUsername} onChange={(e) => setNewUsername(e.target.value)} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
              </div>
              {localAuthInfo && !localAuthInfo.isDefaultPassword && (
                <div>
                  <label className="block text-xs font-medium text-[#526B73] mb-1">Current Password</label>
                  <input type="password" required value={oldPass} onChange={(e) => setOldPass(e.target.value)} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">New Password (min 6 chars)</label>
                <input type="password" required value={newPass} onChange={(e) => setNewPass(e.target.value)} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium">
                {localAuthInfo && !localAuthInfo.isDefaultPassword ? 'Update Password' : 'Save Admin Credentials'}
              </button>
            </form>
          </div>
        )}

        {section === 'about' && (
          <div className="space-y-4 max-w-2xl">
            <h2 className="text-base font-semibold">About &amp; Developer Credits</h2>
            <div className="rounded-lg border border-[#0E5A61]/30 bg-[#E6F1F2]/60 dark:bg-[#1B2E35] p-3.5 text-xs space-y-1">
              <div className="font-semibold text-[#0E5A61] dark:text-[#7CD0D8]">
                {settings.language === 'bn' ? 'লাইফটাইম কপিরাইট ও মালিকানা' : 'Lifetime Copyright & Ownership'}
              </div>
              <p className="text-[#16313A] dark:text-[#E8F0F2] leading-relaxed">{LIFETIME_COPYRIGHT_EN}</p>
              <p className="text-[#526B73] dark:text-[#99B0B8] leading-relaxed">{LIFETIME_COPYRIGHT_BN}</p>
            </div>
            <p className="text-xs text-[#526B73]">
              Shown in the app footer, Help/About page, and compact footer lines on printed documents (switches automatically with the বাংলা | EN toggle).
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Organization / Office Label</label>
                <input
                  value={draft.appOrgName}
                  onChange={(e) => setDraft({ ...draft, appOrgName: e.target.value })}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">Developer Credit (English)</label>
                <textarea
                  rows={2}
                  value={draft.appCredits}
                  onChange={(e) => setDraft({ ...draft, appCredits: e.target.value })}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-xs leading-relaxed"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526B73] mb-1">ডেভেলপার ক্রেডিট (বাংলা)</label>
                <textarea
                  rows={2}
                  value={draft.appCreditsBn ?? DEFAULT_DEVELOPER_CREDIT_BN}
                  onChange={(e) => setDraft({ ...draft, appCreditsBn: e.target.value })}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-xs leading-relaxed"
                />
              </div>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  onClick={saveDraft}
                  className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349]"
                >
                  Save Credits
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      appCredits: DEFAULT_DEVELOPER_CREDIT_EN,
                      appCreditsBn: DEFAULT_DEVELOPER_CREDIT_BN,
                    })
                  }
                  className="px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]"
                >
                  Reset to Official Default
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={resetOpen}
        danger
        requirePhrase="RESET ALL DATA"
        title="Reset All School Records?"
        description="A safety snapshot will be created before wiping all students, subjects, marks, archives, and alumni."
        confirmLabel="Confirm Reset"
        onCancel={() => setResetOpen(false)}
        onConfirm={async () => {
          await clearSampleData();
          await refreshAll();
          setDraft(await schoolRepo.getSettings());
          setResetOpen(false);
          toast('info', 'All school data has been reset cleanly.');
        }}
      />
    </div>
  );
};
