import React, { useState } from 'react';
import { Globe, Lock, Printer, Search } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { buildPublicResultProjection, calculateCohortResults } from '../../domain/calculations';
import { PublicResultProjection } from '../../domain/types';
import { queryPublishedCloudResult } from '../../data/firebase/syncService';
import { formatDateTime, normalizeDigits } from '../../domain/utils';

export const PublicResultPage: React.FC = () => {
  const { settings, students, subjects, allMarks, archives, isOnline, firebaseUser } = useApp();

  const [mode, setMode] = useState<'local' | 'cloud'>(isOnline && firebaseUser ? 'cloud' : 'local');
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [examId, setExamId] = useState(settings.exams.find((e) => e.isFinal)?.id ?? settings.exams[0]?.id ?? 'annual');
  const [className, setClassName] = useState(settings.classes[0] ?? '6');
  const [section, setSection] = useState(settings.sections[0] ?? 'A');
  const [roll, setRoll] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<PublicResultProjection | null>(null);

  const pubKey = `${academicYear}__${examId}`;
  const pubCfg = settings.publicationSettingsByYearExam[pubKey];

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setResult(null);
    const normRoll = normalizeDigits(roll).trim();
    if (!normRoll) {
      setMessage('Please enter a roll number.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'cloud') {
        if (!isOnline) {
          setMessage('You are offline. Switch to Local Preview to inspect locally stored results.');
          return;
        }
        const remote = await queryPublishedCloudResult({
          academicYear,
          examId,
          className,
          section: section || undefined,
          roll: normRoll,
        });
        if (!remote) {
          setMessage('Result not found or not published yet.');
        } else if (!remote.enabled) {
          setMessage(
            `Result not published yet. Scheduled release: ${formatDateTime(remote.releaseAt, settings.timezone)}`
          );
        } else {
          setResult(remote);
        }
      } else {
        // Local preview respects publication enabled + scheduled releaseAt gate
        if (!pubCfg?.enabled) {
          setMessage('Result not published yet. Enable publication for this year/exam in Settings > Publication.');
          return;
        }
        if (pubCfg.releaseAt && new Date(pubCfg.releaseAt).getTime() > Date.now()) {
          setMessage(`Result not published yet. Scheduled release time: ${formatDateTime(pubCfg.releaseAt, settings.timezone)}`);
          return;
        }

        const archive = academicYear !== settings.academicYear ? archives.find((a) => a.academicYear === academicYear) : null;
        const srcStudents = archive ? archive.studentsSnapshot : students;
        const srcSubjects = archive ? archive.subjectsSnapshot : subjects;
        const srcMarks = archive ? archive.marksSnapshot : allMarks;
        const srcSettings = archive ? archive.settingsSnapshot : settings;

        const cohort = srcStudents.filter(
          (s) =>
            (archive ? true : s.status === 'active') &&
            s.academicYear === academicYear &&
            s.className === className &&
            (!section || s.section === section)
        );
        const examMarks = srcMarks.filter((m) => m.academicYear === academicYear && m.examId === examId);
        const ranked = calculateCohortResults(cohort, srcSubjects, examMarks, examId, srcSettings);
        const found = ranked.find((r) => normalizeDigits(r.student.roll) === normRoll);

        if (!found) {
          setMessage('No matching student record found for the given details.');
          return;
        }
        const examName = srcSettings.exams.find((x) => x.id === examId)?.name ?? examId;
        setResult(
          buildPublicResultProjection(
            found,
            examName,
            srcSettings,
            pubCfg.publishedAt ?? new Date().toISOString(),
            pubCfg.releaseAt,
            true
          )
        );
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#16313A] dark:text-[#E8F0F2]">Public Result Lookup</h2>
            <p className="text-xs text-[#526B73] dark:text-[#99B0B8]">
              Privacy-safe view: displays only approved academic fields (no guardian name, DOB, mobile, address, or internal IDs).
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F4F7F8] dark:bg-[#1B2E35] rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setMode('local')}
              className={`px-3 py-1 rounded font-medium ${mode === 'local' ? 'bg-white dark:bg-[#0E5A61] text-[#0E5A61] dark:text-white' : 'text-[#526B73]'}`}
            >
              Local Preview
            </button>
            <button
              type="button"
              onClick={() => setMode('cloud')}
              className={`px-3 py-1 rounded font-medium ${mode === 'cloud' ? 'bg-white dark:bg-[#0E5A61] text-[#0E5A61] dark:text-white' : 'text-[#526B73]'}`}
            >
              Online Published
            </button>
          </div>
        </div>

        <div className="mb-4 px-3 py-2 rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] text-xs flex items-center gap-2 text-[#526B73] dark:text-[#99B0B8]">
          {mode === 'local' ? (
            <>
              <Lock className="w-3.5 h-3.5 text-[#E0A22A] shrink-0" />
              <span>Local Preview mode — reads this browser's IndexedDB only, NOT internet-public.</span>
            </>
          ) : (
            <>
              <Globe className="w-3.5 h-3.5 text-[#0E5A61] dark:text-[#7CD0D8] shrink-0" />
              <span>Online Published mode — queries read-only minimized projections in Cloud Firestore.</span>
            </>
          )}
        </div>

        <form onSubmit={handleLookup} className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">Year</label>
            <input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">Exam</label>
            <select value={examId} onChange={(e) => setExamId(e.target.value)} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
              {settings.exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">Class</label>
            <select value={className} onChange={(e) => setClassName(e.target.value)} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
              {settings.classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">Section</label>
            <select value={section} onChange={(e) => setSection(e.target.value)} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
              <option value="">Any</option>
              {settings.sections.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526B73] mb-1">Roll *</label>
            <input value={roll} onChange={(e) => setRoll(e.target.value)} placeholder="1" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm tabular-nums" />
          </div>
          <div className="col-span-2 sm:col-span-5">
            <button type="submit" disabled={loading} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349] disabled:opacity-50">
              <Search className="w-4 h-4" />
              {loading ? 'Searching...' : 'Search Published Result'}
            </button>
          </div>
        </form>

        {message && (
          <div className="mt-4 rounded-lg bg-[#FDF8EC] dark:bg-[#332A14] border border-[#E0A22A]/40 px-4 py-3 text-sm text-[#7D580C] dark:text-[#F4D078]">
            {message}
          </div>
        )}
      </div>

      {result && (
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between border-b border-[#D4DEE1] dark:border-[#274049] pb-3">
            <div>
              <h3 className="text-lg font-bold text-[#0E5A61] dark:text-[#7CD0D8]">{result.schoolName}</h3>
              <p className="text-xs text-[#526B73]">
                {result.examName} · Year {result.academicYear} {result.eiin ? `· EIIN ${result.eiin}` : ''}
              </p>
            </div>
            <button onClick={() => window.print()} className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DEE1] text-xs font-medium">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="col-span-2"><span className="text-xs text-[#526B73]">Student Name</span><div className="font-semibold">{result.studentName}</div></div>
            <div><span className="text-xs text-[#526B73]">Class / Section</span><div className="font-mono font-medium">{result.className} / {result.section}</div></div>
            <div><span className="text-xs text-[#526B73]">Roll</span><div className="font-mono font-medium">{result.roll}</div></div>
          </div>

          <table className="w-full text-xs border border-[#D4DEE1] dark:border-[#274049]">
            <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35]">
              <tr>
                <th className="px-2.5 py-2 text-left border-b border-[#D4DEE1]">Subject</th>
                <th className="px-2.5 py-2 text-right border-b border-[#D4DEE1]">Obtained / Full</th>
                <th className="px-2.5 py-2 text-center border-b border-[#D4DEE1]">Grade</th>
                <th className="px-2.5 py-2 text-center border-b border-[#D4DEE1]">GP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4DEE1] dark:divide-[#274049]">
              {result.subjects.map((sub, i) => (
                <tr key={i}>
                  <td className="px-2.5 py-1.5">{sub.name} {sub.isFourthSubject ? '(4th)' : ''}</td>
                  <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                    {sub.missing ? 'INC' : sub.absent ? 'ABS' : `${sub.finalTotal} / ${sub.fullMarks}`}
                  </td>
                  <td className={`px-2.5 py-1.5 text-center font-semibold ${sub.passed ? '' : 'text-[#B3342F]'}`}>
                    {sub.missing ? 'INC' : sub.absent ? 'F' : sub.letter}
                  </td>
                  <td className="px-2.5 py-1.5 text-center font-mono tabular-nums">{sub.missing ? '—' : sub.gradePoint.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F4F7F8] dark:bg-[#1B2E35] rounded-lg p-3 text-center text-sm">
            <div><div className="text-[11px] text-[#526B73]">Total</div><div className="font-mono font-bold tabular-nums">{result.totalMarks} / {result.fullMarks}</div></div>
            <div><div className="text-[11px] text-[#526B73]">GPA</div><div className="font-mono font-bold text-[#0E5A61] dark:text-[#7CD0D8] tabular-nums">{result.gpa.toFixed(2)}</div></div>
            <div><div className="text-[11px] text-[#526B73]">Grade / Status</div><div className="font-bold">{result.letterGrade} · {result.status}</div></div>
            <div><div className="text-[11px] text-[#526B73]">Position</div><div className="font-mono font-bold tabular-nums">{result.position ? `#${result.position}` : '—'}</div></div>
          </div>
        </div>
      )}
    </div>
  );
};
