import React, { useMemo, useState } from 'react';
import { Bolt, Brain, Download, Image as ImageIcon, Loader2 } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { calculateCohortResults } from '../../domain/calculations';

const ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;

export const AiAssistantPage: React.FC = () => {
  const { settings, students, subjects, allMarks, activeExamId, updateSettings, toast } = useApp();
  const lang = settings.language;

  const [tab, setTab] = useState<'thinking' | 'quick' | 'image'>('thinking');

  // Deep Thinking state (gemini-4-carbon, thinking_level: high)
  const [analysisPrompt, setAnalysisPrompt] = useState(
    'Analyze our current class-wise pass/fail trends and propose a practical 4-week academic improvement plan for weak subjects.'
  );
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState('');
  const [thoughtSummary, setThoughtSummary] = useState('');

  // Quick Low-Latency state (gemini-3.5-flash-lite)
  const [quickPrompt, setQuickPrompt] = useState(
    'Write a short, respectful notice informing parents that Annual Examination results will be published next Sunday at 10:00 AM.'
  );
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickResult, setQuickResult] = useState('');

  // Image Generation state (gemini-nano-banana-3 with aspect ratio selector)
  const [imagePrompt, setImagePrompt] = useState(
    'Clean dignified geometric emblem crest for a Bangladeshi high school in deep teal and gold, white background, flat vector style, no text'
  );
  const [aspectRatio, setAspectRatio] = useState<(typeof ASPECT_RATIOS)[number]>('1:1');
  const [imageLoading, setImageLoading] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState('');

  // Anonymized aggregate academic context (zero student PII sent to AI)
  const aggregateContext = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'active' && s.academicYear === settings.academicYear);
    const examMarks = allMarks.filter((m) => m.academicYear === settings.academicYear && m.examId === activeExamId);
    const summaryLines = settings.classes.map((cls) => {
      const clsStudents = activeStudents.filter((s) => s.className === cls);
      if (clsStudents.length === 0) return `Class ${cls}: 0 students`;
      const res = calculateCohortResults(clsStudents, subjects, examMarks, activeExamId, settings);
      const passed = res.filter((r) => r.status === 'Passed').length;
      const failed = res.filter((r) => r.status === 'Failed').length;
      const inc = res.filter((r) => r.status === 'Incomplete' || r.status === 'NoSubjects').length;
      const avgGpa =
        passed > 0
          ? (res.filter((r) => r.status === 'Passed').reduce((a, b) => a + b.gpa, 0) / passed).toFixed(2)
          : '0.00';
      return `Class ${cls}: ${clsStudents.length} active, ${passed} passed, ${failed} failed, ${inc} incomplete, avg GPA of passed=${avgGpa}`;
    });
    return `Academic Year: ${settings.academicYear}, Monthly/CA=${settings.monthlyCaEnabled ? 'ON' : 'OFF'}\n${summaryLines.join('\n')}`;
  }, [settings, students, subjects, allMarks, activeExamId]);

  const runDeepAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalysisLoading(true);
    setAnalysisResult('');
    setThoughtSummary('');
    try {
      const resp = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: analysisPrompt, context: aggregateContext, language: lang }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Analysis failed');
      setAnalysisResult(data.text || '');
      setThoughtSummary(data.thoughtSummary || '');
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err));
    } finally {
      setAnalysisLoading(false);
    }
  };

  const runQuickDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickLoading(true);
    setQuickResult('');
    try {
      const resp = await fetch('/api/ai/quick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: quickPrompt, language: lang }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Quick draft failed');
      setQuickResult(data.text || '');
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err));
    } finally {
      setQuickLoading(false);
    }
  };

  const runImageGen = async (e: React.FormEvent) => {
    e.preventDefault();
    setImageLoading(true);
    setGeneratedImageUrl('');
    try {
      const resp = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: imagePrompt, aspectRatio }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Image generation failed');
      setGeneratedImageUrl(data.imageDataUrl || '');
      toast('success', `Image generated (${aspectRatio}).`);
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err));
    } finally {
      setImageLoading(false);
    }
  };

  const useAsSchoolLogo = async () => {
    if (!generatedImageUrl) return;
    await updateSettings({ ...settings, logoDataUrl: generatedImageUrl });
    toast('success', 'Applied generated crest as the official School Logo.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg w-fit">
        <button
          onClick={() => setTab('thinking')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium ${tab === 'thinking' ? 'bg-[#0E5A61] text-white' : 'text-[#526B73]'}`}
        >
          <Brain className="w-3.5 h-3.5" />
          Deep Analysis
        </button>
        <button
          onClick={() => setTab('quick')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium ${tab === 'quick' ? 'bg-[#0E5A61] text-white' : 'text-[#526B73]'}`}
        >
          <Bolt className="w-3.5 h-3.5" />
          Quick Notice & Help
        </button>
        <button
          onClick={() => setTab('image')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium ${tab === 'image' ? 'bg-[#0E5A61] text-white' : 'text-[#526B73]'}`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          School Crest & Banner
        </button>
      </div>

      {tab === 'thinking' && (
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold">Deep Academic Analysis</h2>
            <p className="text-xs text-[#526B73] mt-0.5">
              Uses anonymized class-level counts only (never sends student names, guardian info, or mobile numbers). High-depth reasoning mode.
            </p>
          </div>
          <pre className="text-xs font-mono bg-[#F4F7F8] dark:bg-[#1B2E35] p-3 rounded-lg overflow-x-auto text-[#526B73] dark:text-[#99B0B8]">
            {aggregateContext}
          </pre>
          <form onSubmit={runDeepAnalysis} className="space-y-3">
            <textarea
              rows={3}
              value={analysisPrompt}
              onChange={(e) => setAnalysisPrompt(e.target.value)}
              className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] p-3 text-sm"
            />
            <button
              type="submit"
              disabled={analysisLoading}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349] disabled:opacity-50"
            >
              {analysisLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
              {analysisLoading ? 'Analyzing...' : 'Run Deep Analysis'}
            </button>
          </form>
          {thoughtSummary && (
            <details className="text-xs bg-[#F4F7F8] dark:bg-[#1B2E35] rounded-lg p-3">
              <summary className="cursor-pointer font-medium text-[#526B73]">Reasoning Summary</summary>
              <p className="mt-2 whitespace-pre-wrap text-[#526B73]">{thoughtSummary}</p>
            </details>
          )}
          {analysisResult && (
            <div className="p-4 rounded-lg border border-[#D4DEE1] dark:border-[#274049] whitespace-pre-wrap text-sm leading-relaxed">
              {analysisResult}
            </div>
          )}
        </div>
      )}

      {tab === 'quick' && (
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold">Fast Administrative Drafting</h2>
            <p className="text-xs text-[#526B73] mt-0.5">
              Low-latency drafting for parent notices, marksheet remarks, and quick workflow guidance.
            </p>
          </div>
          <form onSubmit={runQuickDraft} className="space-y-3">
            <textarea
              rows={3}
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] p-3 text-sm"
            />
            <button
              type="submit"
              disabled={quickLoading}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349] disabled:opacity-50"
            >
              {quickLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bolt className="w-4 h-4" />}
              {quickLoading ? 'Generating...' : 'Generate Quick Draft'}
            </button>
          </form>
          {quickResult && (
            <div className="p-4 rounded-lg border border-[#D4DEE1] dark:border-[#274049] whitespace-pre-wrap text-sm leading-relaxed">
              {quickResult}
            </div>
          )}
        </div>
      )}

      {tab === 'image' && (
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold">School Crest, Logo & Event Banner Generator</h2>
            <p className="text-xs text-[#526B73] mt-0.5">
              Create print-ready crests, certificate headers, or event banners with custom aspect ratio control.
            </p>
          </div>
          <form onSubmit={runImageGen} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#526B73] mb-1">Image Description</label>
              <textarea
                rows={3}
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] p-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#526B73] mb-2">Aspect Ratio</label>
              <div className="flex flex-wrap gap-2">
                {ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-medium transition ${
                      aspectRatio === ratio
                        ? 'bg-[#0E5A61] text-white border-[#0E5A61]'
                        : 'border-[#D4DEE1] dark:border-[#274049] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={imageLoading}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0E5A61] text-white text-sm font-medium hover:bg-[#0A4349] disabled:opacity-50"
            >
              {imageLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
              {imageLoading ? 'Generating...' : `Generate Image (${aspectRatio})`}
            </button>
          </form>

          {generatedImageUrl && (
            <div className="space-y-3 pt-2 border-t border-[#D4DEE1] dark:border-[#274049]">
              <img
                src={generatedImageUrl}
                alt="Generated school visual"
                className="max-w-full max-h-[420px] rounded-lg border border-[#D4DEE1] dark:border-[#274049]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={useAsSchoolLogo}
                  className="px-4 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349]"
                >
                  Use as School Logo
                </button>
                <a
                  href={generatedImageUrl}
                  download={`school-asset-${aspectRatio.replace(':', 'x')}.png`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D4DEE1] text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" /> Download PNG
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
