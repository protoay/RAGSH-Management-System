import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Globe, GraduationCap, ShieldX } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import {
  decodeReportVerificationToken,
  extractVerifyParamsFromLocation,
} from '../../domain/verification';
import { getDeveloperCredit } from '../../domain/credits';

export const VerifyPage: React.FC = () => {
  const { settings, students, allMarks } = useApp();
  const location = useLocation();
  const [lang, setLang] = useState<'bn' | 'en'>(settings.language || 'bn');
  const isBn = lang === 'bn';

  const { id, data } = useMemo(
    () => extractVerifyParamsFromLocation(location.search, window.location.hash),
    [location.search]
  );

  const decoded = useMemo(() => decodeReportVerificationToken(data), [data]);
  const payload = decoded.payload;

  // Optional local record cross-check when opened on the school's device
  const localMatch = useMemo(() => {
    if (!payload) return null;
    const stu = students.find(
      (s) =>
        s.academicYear === payload.year &&
        s.className === payload.cls &&
        s.section === payload.sec &&
        s.roll === payload.roll &&
        s.name.toLowerCase() === payload.name.toLowerCase()
    );
    if (!stu) return null;
    const hasMarks = allMarks.some(
      (m) => m.academicYear === payload.year && m.examId === payload.examId && m.studentId === stu.id
    );
    return { student: stu, hasMarks };
  }, [payload, students, allMarks]);

  const statusMeta =
    decoded.state === 'verified'
      ? {
          icon: CheckCircle2,
          bg: 'bg-emerald-50 border-emerald-300 text-emerald-900',
          title: isBn ? 'সনদপত্রটি যাচাইকৃত ও সঠিক' : 'Verified Authentic Report Card',
          desc: isBn
            ? 'এই ফলাফলপত্রের ডিজিটাল চেকসাম অক্ষত আছে এবং এটি যাচাইকৃত রেকর্ড হিসেবে নিশ্চিত।'
            : 'The cryptographic checksum embedded in this report card QR matches intact.',
        }
      : decoded.state === 'tampered'
        ? {
            icon: AlertTriangle,
            bg: 'bg-rose-50 border-rose-300 text-rose-900',
            title: isBn ? 'সতর্কতা: তথ্য পরিবর্তিত বা অসম্পূর্ণ' : 'Warning: Verification Checksum Mismatch',
            desc: isBn
              ? 'QR কোডের তথ্যে অসঙ্গতি পাওয়া গেছে। অনুগ্রহ করে বিদ্যালয়ের মূল রেকর্ডের সাথে যাচাই করুন।'
              : 'The embedded verification token appears altered or corrupted. Confirm with the school office.',
          }
        : {
            icon: ShieldX,
            bg: 'bg-amber-50 border-amber-300 text-amber-900',
            title: isBn ? 'যাচাইকরণ তথ্য পাওয়া যায়নি' : 'Verification Data Missing',
            desc: isBn
              ? 'বৈধ QR কোড স্ক্যান করে এই পাতায় আসুন অথবা প্রধান শিক্ষকের অফিসে যোগাযোগ করুন।'
              : 'Please scan a valid individual Report Card QR code to inspect authenticity details.',
          };

  const StatusIcon = statusMeta.icon;

  return (
    <div className="min-h-screen bg-[#E9EEF0] dark:bg-[#0F1A1E] p-4 sm:p-8 flex flex-col items-center justify-between">
      <div className="w-full max-w-xl space-y-4">
        <div className="flex items-center justify-between text-xs">
          <Link to="/" className="font-medium text-[#0E5A61] dark:text-[#7CD0D8] hover:underline">
            ← {isBn ? 'হোম পেজে ফিরে যান' : 'Back to Home'}
          </Link>
          <button
            type="button"
            onClick={() => setLang(isBn ? 'en' : 'bn')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A] text-[#0E5A61] dark:text-[#7CD0D8] font-semibold"
          >
            <Globe className="w-3.5 h-3.5" />
            {isBn ? 'বাংলা ↔ EN' : 'EN ↔ বাংলা'}
          </button>
        </div>

        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl overflow-hidden shadow-sm">
          <div className="bg-[#0A4349] text-white px-6 py-4 flex items-center gap-3">
            {settings.logoDataUrl ? (
              <img src={settings.logoDataUrl} alt="School Crest" className="w-11 h-11 rounded bg-white p-0.5 object-contain shrink-0" />
            ) : (
              <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base font-bold leading-tight truncate">
                {payload?.school || (isBn ? settings.schoolNameBn || settings.schoolName : settings.schoolName)}
              </h1>
              <p className="text-xs text-white/80">
                {isBn ? 'রিপোর্ট কার্ড যাচাইকরণ পোর্টাল' : 'Report Card Verification Portal'}
                {(payload?.eiin || settings.eiin) ? ` · EIIN: ${payload?.eiin || settings.eiin}` : ''}
              </p>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div className={`border rounded-lg p-3.5 flex items-start gap-3 ${statusMeta.bg}`}>
              <StatusIcon className="w-6 h-6 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-sm">{statusMeta.title}</div>
                <p className="text-xs mt-0.5 opacity-90">{statusMeta.desc}</p>
              </div>
            </div>

            {(id || payload?.id) && (
              <div className="text-xs bg-[#F4F7F8] dark:bg-[#0F1A1E] border border-[#D4DEE1] dark:border-[#274049] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-[#526B73]">{isBn ? 'যাচাইকরণ আইডি:' : 'Verification ID:'}</span>
                <span className="font-mono font-bold text-[#16313A] dark:text-[#E8F0F2] break-all text-right">
                  {payload?.id || id}
                </span>
              </div>
            )}

            {payload && (
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="col-span-2 border-b border-[#D4DEE1] dark:border-[#274049] pb-2">
                  <div className="text-[11px] text-[#526B73]">{isBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}</div>
                  <div className="font-bold text-base text-[#0A4349] dark:text-[#7CD0D8]">{payload.name}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#526B73]">{isBn ? 'শ্রেণি ও শাখা' : 'Class & Section'}</div>
                  <div className="font-semibold">{payload.cls} / {payload.sec}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#526B73]">{isBn ? 'রোল নম্বর' : 'Roll No'}</div>
                  <div className="font-mono font-bold">{payload.roll}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#526B73]">{isBn ? 'পরীক্ষা' : 'Examination'}</div>
                  <div className="font-semibold">{payload.exam}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#526B73]">{isBn ? 'শিক্ষাবর্ষ' : 'Academic Year'}</div>
                  <div className="font-mono font-semibold">{payload.year}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#526B73]">{isBn ? 'মোট নম্বর' : 'Total Marks'}</div>
                  <div className="font-mono font-semibold">{payload.total} / {payload.full}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#526B73]">{isBn ? 'জিপিএ / গ্রেড' : 'GPA / Grade'}</div>
                  <div className="font-mono font-bold text-[#0E5A61] dark:text-[#7CD0D8]">
                    {payload.gpa.toFixed(2)} ({payload.grade})
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#526B73]">{isBn ? 'ফলাফল' : 'Result Status'}</div>
                  <div className={`font-bold ${payload.status === 'Passed' ? 'text-[#1D7A4D]' : 'text-[#B3342F]'}`}>
                    {payload.status}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#526B73]">{isBn ? 'মেধাক্রম' : 'Merit Position'}</div>
                  <div className="font-mono font-semibold">{payload.pos ? `#${payload.pos}` : '—'}</div>
                </div>
                {localMatch && (
                  <div className="col-span-2 text-xs rounded-lg bg-[#E6F1F2] dark:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8] px-3 py-2">
                    {isBn
                      ? 'এই ডিভাইসের লোকাল স্কুল ডেটাবেসেও শিক্ষার্থী রেকর্ড পাওয়া গেছে।'
                      : 'Also matched with the active student record in local school storage on this device.'}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="mt-8 text-center text-[11px] text-[#526B73] max-w-xl">
        {getDeveloperCredit(settings, lang)}
      </footer>
    </div>
  );
};
