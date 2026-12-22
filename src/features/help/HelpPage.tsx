import React from 'react';
import { Link } from 'react-router-dom';
import { Code2, GraduationCap, Settings } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { DEVELOPER_PROFILE, getDeveloperCredit } from '../../domain/credits';

export const HelpPage: React.FC = () => {
  const { settings, firebaseUser } = useApp();
  const isBn = settings.language === 'bn';
  const dev = isBn ? DEVELOPER_PROFILE.bn : DEVELOPER_PROFILE.en;
  const activeCredit = getDeveloperCredit(settings);

  return (
    <div className="max-w-4xl space-y-5">
      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 space-y-3">
        <h2 className="text-lg font-semibold text-[#0E5A61] dark:text-[#7CD0D8]">
          {isBn ? 'পরিচিতি (About)' : 'About School Management System'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          <div><span className="text-[#526B73]">{isBn ? 'অ্যাপ্লিকেশন: ' : 'Application: '}</span><strong>School Management System 2.1.0</strong></div>
          <div><span className="text-[#526B73]">{isBn ? 'ডেটা মোড: ' : 'Data Mode: '}</span><strong>{firebaseUser ? 'Offline-first + Firebase Cloud Sync' : 'Offline / Local IndexedDB'}</strong></div>
          <div><span className="text-[#526B73]">{isBn ? 'প্রতিষ্ঠান অফিস: ' : 'Organization: '}</span><strong>{settings.appOrgName}</strong></div>
          <div><span className="text-[#526B73]">{isBn ? 'টাইমজোন: ' : 'Timezone: '}</span><strong className="font-mono">{settings.timezone}</strong></div>
        </div>
        <p className="text-xs text-[#526B73]">
          {isBn
            ? 'কোনো মেশিন আইডি নেই · কোনো ভেন্ডর অ্যাক্টিভেশন গেট নেই · আনএনক্রিপ্টেড পোর্টেবল JSON ব্যাকআপ।'
            : 'No Machine ID · No vendor activation gate · Unencrypted portable JSON backups.'}
        </p>
      </div>

      {/* Dedicated Developer Credit & Attribution Card */}
      <div className="bg-white dark:bg-[#15242A] border border-[#0E5A61]/35 dark:border-[#274049] rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#E6F1F2] dark:bg-[#1B2E35] text-[#0E5A61] dark:text-[#7CD0D8] flex items-center justify-center">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0E5A61] dark:text-[#7CD0D8]">
                {dev.heading}
              </h2>
              <p className="text-xs text-[#526B73]">
                {isBn ? 'অফিসিয়াল সিস্টেম ডেভেলপার অ্যাট্রিবিউশন' : 'Official System Developer Attribution'}
              </p>
            </div>
          </div>
          <Link
            to="/settings?tab=about"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium text-[#16313A] dark:text-[#E8F0F2] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] transition"
          >
            <Settings className="w-3.5 h-3.5" />
            {isBn ? 'সেটিংসে সম্পাদনা' : 'Edit in Settings'}
          </Link>
        </div>

        <div className="rounded-lg bg-[#F4F7F8] dark:bg-[#0F1A1E] border border-[#D4DEE1] dark:border-[#274049] p-4 space-y-2.5">
          <div className="flex items-start gap-3">
            <GraduationCap className="w-5 h-5 text-[#0E5A61] dark:text-[#7CD0D8] shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <div className="font-bold text-[#16313A] dark:text-[#E8F0F2]">{dev.name}</div>
              <div className="text-xs font-medium text-[#0E5A61] dark:text-[#7CD0D8]">{dev.role}</div>
              <div className="text-xs text-[#526B73]">
                {dev.indexLabel}: <strong className="font-mono text-[#16313A] dark:text-[#E8F0F2]">{DEVELOPER_PROFILE.indexNo}</strong> · {dev.school}
              </div>
            </div>
          </div>
          <div className="pt-2 border-t border-[#D4DEE1] dark:border-[#274049] text-xs text-[#526B73] leading-relaxed">
            {activeCredit}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 space-y-4">
        <h2 className="text-lg font-semibold">
          {isBn ? 'ব্যবহার নির্দেশিকা (সহজ বাংলা)' : 'Module Workflow Guide'}
        </h2>
        <div className="space-y-3 text-sm leading-relaxed">
          <p>
            <strong>১. প্রতিষ্ঠান ও শিক্ষাবর্ষ সেটআপ:</strong> সেটিংস মেনু থেকে বিদ্যালয়ের নাম, EIIN, লোগো, শ্রেণি, শাখা এবং পরীক্ষা নির্ধারণ করুন।
          </p>
          <p>
            <strong>২. বিষয় ও নম্বর বণ্টন:</strong> প্রতিটি শ্রেণির জন্য লিখিত/CQ, MCQ ও ব্যবহারিক নম্বর সেট করুন। সাধারণ বিষয় ১০০ নম্বর, ৬ষ্ঠ–৮ম আইসিটি ৫০ নম্বর (CQ 10 + MCQ 15 + Practical 25), এবং ৯ম–১০ম আইসিটি ও বিজ্ঞান ৫০ নম্বর (MCQ 25 + Practical 25)।
          </p>
          <p>
            <strong>৩. পরীক্ষা নীতিমালা:</strong> শুধুমাত্র <strong>অর্ধবার্ষিক (Half-Yearly)</strong> এবং <strong>বার্ষিক (Annual)</strong> পরীক্ষা চালু আছে। মাসিক/সাপ্তাহিক পরীক্ষা ও CA ৮০%/২০% রূপান্তর বন্ধ।
          </p>
          <p>
            <strong>৪. পাসের নিয়ম:</strong> ৬ষ্ঠ–৮ম শ্রেণিতে Written + MCQ + Practical মিলিয়ে কমপক্ষে ৩৩% পেতে হবে। ৯ম–১০ম শ্রেণিতে প্রতিটি সক্রিয় অংশে (max &gt; 0) আলাদাভাবে ৩৩% পেতে হবে; যেকোনো অংশে ৩৩%-এর কম বা অনুপস্থিত থাকলে ফেল (F)।
          </p>
          <p>
            <strong>৫. ৪র্থ/ঐচ্ছিক বিষয়:</strong> ৪০ এর উপরের অতিরিক্ত নম্বর মোট নম্বরে যোগ হয় এবং <code>max(GP - 2.00, 0)</code> জিপিএ বোনাস হিসেবে যোগ হয় (সর্বোচ্চ ৫.০০)। ঐচ্ছিক বিষয়ে ফেল করলেও সার্বিক ফলাফল ফেল হয় না।
          </p>
          <p>
            <strong>৬. প্রমোশন ও আর্কাইভ:</strong> বার্ষিক পরীক্ষার পর প্রমোশন উইজার্ডে স্বয়ংক্রিয় ব্যাকআপ নিয়ে আগের বছরের আর্কাইভ সংরক্ষণ করে নতুন শিক্ষাবর্ষে উত্তীর্ণ করুন। কোনো ত্রুটি হলে পুরো ট্রানজ্যাকশন রোলব্যাক হবে।
          </p>
          <p>
            <strong>৭. ব্যাকআপ ও পুনরুদ্ধার:</strong> নিয়মিত <strong>Settings &gt; Backup &amp; Restore</strong> থেকে JSON ব্যাকআপ ডাউনলোড করে রাখুন।
          </p>
        </div>
      </div>
    </div>
  );
};
