import React, { useMemo } from 'react';
import { GraduationCap } from 'lucide-react';
import { ExpenseRecord, FeeRecord, Language, SchoolSettings } from '../domain/types';
import { calculateFinanceSummary, formatCurrency } from '../domain/finance';
import { ANNUAL_REPORT_TEMPLATES, AnnualReportTemplateId, resolveThemeColors } from '../domain/printThemes';
import { PrintCreditLine } from '../components/PrintCreditLine';

interface IncomeStatementTemplateProps {
  fees: FeeRecord[];
  expenses: ExpenseRecord[];
  settings: SchoolSettings;
  year: string;
  langOverride?: Language;
  templateId?: AnnualReportTemplateId;
  primaryColor?: string;
}

/**
 * Printable Annual Income & Fee Statement Report.
 * Supports 4 distinct color-customizable templates and one-click BN/EN toggle.
 * Intentionally excludes QR codes / barcodes (reserved strictly for individual Report Cards).
 */
export const IncomeStatementTemplate: React.FC<IncomeStatementTemplateProps> = ({
  fees,
  expenses,
  settings,
  year,
  langOverride,
  templateId = 'executive-teal',
  primaryColor,
}) => {
  const lang = langOverride ?? settings.language;
  const bn = lang === 'bn';
  const theme = resolveThemeColors(ANNUAL_REPORT_TEMPLATES, templateId, primaryColor);
  const currency = settings.currencySymbol || '৳';
  const fmtMoney = (n: number) => formatCurrency(n, currency, bn);
  const schoolName = (bn ? settings.schoolNameBn || settings.schoolName : settings.schoolName || settings.schoolNameBn) || 'বিদ্যালয়ের নাম';

  const isExecutive = templateId === 'executive-teal';
  const isSlate = templateId === 'corporate-slate';
  const isMinimal = templateId === 'minimal-print';

  const summary = useMemo(() => calculateFinanceSummary(fees, expenses, year), [fees, expenses, year]);

  const incomeByType = useMemo(() => {
    const map = new Map<string, { due: number; paid: number; count: number }>();
    for (const f of fees) {
      if (f.deletedAt || f.academicYear !== year) continue;
      const cur = map.get(f.feeType) ?? { due: 0, paid: 0, count: 0 };
      cur.due += Math.max(0, Number(f.amountDue) || 0);
      cur.paid += Math.max(0, Number(f.amountPaid) || 0);
      cur.count += 1;
      map.set(f.feeType, cur);
    }
    return Array.from(map.entries()).map(([type, v]) => ({ type, ...v, balance: Math.max(0, v.due - v.paid) }));
  }, [fees, year]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, { amount: number; count: number }>();
    for (const ex of expenses) {
      if (!ex.date.startsWith(year)) continue;
      const cur = map.get(ex.category) ?? { amount: 0, count: 0 };
      cur.amount += Math.max(0, Number(ex.amount) || 0);
      cur.count += 1;
      map.set(ex.category, cur);
    }
    return Array.from(map.entries()).map(([category, v]) => ({ category, ...v }));
  }, [expenses, year]);

  return (
    <div
      className={`marksheet-page bg-white text-[#16313A] ${
        isMinimal ? 'border border-[#18181B]/60 rounded-sm' : 'border-2 rounded-lg'
      } p-6 sm:p-8 max-w-[210mm] mx-auto space-y-5`}
      style={{ borderColor: isMinimal ? '#18181B' : theme.primary }}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-center gap-4 text-center ${
          isSlate ? 'p-4 rounded-md' : 'border-b-2 pb-4'
        }`}
        style={
          isSlate
            ? { backgroundColor: theme.primary, color: theme.headerText }
            : { borderColor: isMinimal ? '#18181B' : theme.primary }
        }
      >
        {settings.logoDataUrl ? (
          <img
            src={settings.logoDataUrl}
            alt="Logo"
            className={`w-14 h-14 object-contain ${isSlate ? 'bg-white rounded p-1' : ''}`}
          />
        ) : (
          <div
            className="w-14 h-14 rounded-full border-2 flex items-center justify-center"
            style={{
              borderColor: isSlate ? theme.headerText : theme.primary,
              color: isSlate ? theme.headerText : theme.primary,
            }}
          >
            <GraduationCap className="w-7 h-7" />
          </div>
        )}
        <div>
          <h2
            className="text-xl font-bold leading-tight"
            style={{ color: isSlate ? theme.headerText : theme.primary }}
          >
            {schoolName}
          </h2>
          {settings.address && (
            <p className="text-xs" style={{ color: isSlate ? 'rgba(255,255,255,0.85)' : '#526B73' }}>
              {settings.address}
              {settings.eiin ? ` · EIIN: ${settings.eiin}` : ''}
            </p>
          )}
          <div
            className="mt-1 inline-block px-3 py-0.5 border text-xs font-bold rounded-sm"
            style={
              isSlate
                ? { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.45)', color: '#FFFFFF' }
                : { backgroundColor: isMinimal ? '#FFFFFF' : theme.softBg, borderColor: theme.primary, color: theme.primary }
            }
          >
            {bn ? `বার্ষিক আয়-ব্যয় ও ফি বিবরণী (${year})` : `Annual Income & Fee Statement (${year})`}
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center print-avoid-break">
        <div className="border border-[#D4DEE1] rounded p-2.5 bg-[#F4F7F8]">
          <div className="text-[10px] text-[#526B73]">{bn ? 'মোট আদায়কৃত ফি' : 'Collected Fees'}</div>
          <div className="text-sm font-bold font-mono text-emerald-700">{fmtMoney(summary.collectedFees)}</div>
        </div>
        <div className="border border-[#D4DEE1] rounded p-2.5 bg-[#F4F7F8]">
          <div className="text-[10px] text-[#526B73]">{bn ? 'মোট বকেয়া' : 'Pending Dues'}</div>
          <div className="text-sm font-bold font-mono text-amber-700">{fmtMoney(summary.pendingDues)}</div>
        </div>
        <div className="border border-[#D4DEE1] rounded p-2.5 bg-[#F4F7F8]">
          <div className="text-[10px] text-[#526B73]">{bn ? 'মোট ব্যয়' : 'Total Expenses'}</div>
          <div className="text-sm font-bold font-mono text-rose-700">{fmtMoney(summary.totalExpenses)}</div>
        </div>
        <div
          className="border rounded p-2.5"
          style={{
            borderColor: theme.primary,
            backgroundColor: isMinimal ? '#F4F4F5' : theme.softBg,
          }}
        >
          <div className="text-[10px] font-semibold" style={{ color: theme.primary }}>
            {bn ? 'নিট হাতে নগদ' : 'Net Cash-in-Hand'}
          </div>
          <div className="text-sm font-bold font-mono" style={{ color: theme.primary }}>
            {fmtMoney(summary.cashInHand)}
          </div>
        </div>
      </div>

      {/* Income & Expense Tables */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div>
          <h3 className="font-bold mb-1.5" style={{ color: theme.primary }}>
            {bn ? 'খাতওয়ারি ফি আয়' : 'Fee Income by Type'}
          </h3>
          <table className="w-full border-collapse border border-[#16313A]/35">
            <thead>
              <tr
                style={
                  isMinimal
                    ? { backgroundColor: '#F4F4F5', color: '#18181B' }
                    : { backgroundColor: theme.primary, color: theme.headerText }
                }
              >
                <th className="border border-[#16313A]/25 px-2 py-1 text-left">{bn ? 'ফি ধরন' : 'Type'}</th>
                <th className="border border-[#16313A]/25 px-2 py-1 text-right">{bn ? 'আদায়' : 'Paid'}</th>
                <th className="border border-[#16313A]/25 px-2 py-1 text-right">{bn ? 'বকেয়া' : 'Due'}</th>
              </tr>
            </thead>
            <tbody>
              {incomeByType.length === 0 ? (
                <tr>
                  <td colSpan={3} className="border border-[#16313A]/25 px-2 py-4 text-center text-[#526B73]">
                    {bn ? 'কোনো আয় রেকর্ড নেই' : 'No income records'}
                  </td>
                </tr>
              ) : (
                incomeByType.map((row, i) => (
                  <tr key={row.type} style={isExecutive && i % 2 === 1 ? { backgroundColor: '#FAFBFB' } : undefined}>
                    <td className="border border-[#16313A]/25 px-2 py-1">{row.type} ({row.count})</td>
                    <td className="border border-[#16313A]/25 px-2 py-1 text-right font-mono">{fmtMoney(row.paid)}</td>
                    <td className="border border-[#16313A]/25 px-2 py-1 text-right font-mono text-amber-800">{fmtMoney(row.balance)}</td>
                  </tr>
                ))
              )}
              <tr className="font-bold" style={{ backgroundColor: isMinimal ? '#F4F4F5' : theme.softBg }}>
                <td className="border border-[#16313A]/25 px-2 py-1">{bn ? 'মোট' : 'Total'}</td>
                <td className="border border-[#16313A]/25 px-2 py-1 text-right font-mono">{fmtMoney(summary.collectedFees)}</td>
                <td className="border border-[#16313A]/25 px-2 py-1 text-right font-mono">{fmtMoney(summary.pendingDues)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="font-bold mb-1.5" style={{ color: isMinimal ? '#18181B' : '#9F1239' }}>
            {bn ? 'খাতওয়ারি ব্যয় বিবরণী' : 'Expenses by Category'}
          </h3>
          <table className="w-full border-collapse border border-[#16313A]/35">
            <thead>
              <tr
                style={
                  isMinimal
                    ? { backgroundColor: '#F4F4F5', color: '#18181B' }
                    : { backgroundColor: '#9F1239', color: '#FFFFFF' }
                }
              >
                <th className="border border-[#16313A]/25 px-2 py-1 text-left">{bn ? 'খাত' : 'Category'}</th>
                <th className="border border-[#16313A]/25 px-2 py-1 text-center">{bn ? 'সংখ্যা' : 'Count'}</th>
                <th className="border border-[#16313A]/25 px-2 py-1 text-right">{bn ? 'পরিমাণ' : 'Amount'}</th>
              </tr>
            </thead>
            <tbody>
              {expenseByCategory.length === 0 ? (
                <tr>
                  <td colSpan={3} className="border border-[#16313A]/25 px-2 py-4 text-center text-[#526B73]">
                    {bn ? 'কোনো ব্যয় রেকর্ড নেই' : 'No expense records'}
                  </td>
                </tr>
              ) : (
                expenseByCategory.map((row, i) => (
                  <tr key={row.category} style={isExecutive && i % 2 === 1 ? { backgroundColor: '#FAFBFB' } : undefined}>
                    <td className="border border-[#16313A]/25 px-2 py-1">{row.category}</td>
                    <td className="border border-[#16313A]/25 px-2 py-1 text-center font-mono">{row.count}</td>
                    <td className="border border-[#16313A]/25 px-2 py-1 text-right font-mono">{fmtMoney(row.amount)}</td>
                  </tr>
                ))
              )}
              <tr className="bg-[#F4F7F8] font-bold">
                <td colSpan={2} className="border border-[#16313A]/25 px-2 py-1">{bn ? 'মোট ব্যয়' : 'Total Expenses'}</td>
                <td className="border border-[#16313A]/25 px-2 py-1 text-right font-mono">{fmtMoney(summary.totalExpenses)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Signatures */}
      <div className="pt-12 grid grid-cols-3 gap-6 text-center text-[11px] items-end print-avoid-break">
        <div>
          <div className="border-t border-[#16313A] pt-1 font-medium">{bn ? 'হিসাব রক্ষক' : 'Accountant'}</div>
        </div>
        <div>
          <div className="border-t border-[#16313A] pt-1 font-medium">{bn ? 'নিরীক্ষক / প্রতিনিধি' : 'Auditor / Committee'}</div>
        </div>
        <div>
          {settings.signatureDataUrl && (
            <img src={settings.signatureDataUrl} alt="Head Teacher signature" className="h-7 mx-auto mb-1 object-contain" />
          )}
          <div className="border-t border-[#16313A] pt-1 font-medium">
            {settings.headTeacherName || (bn ? 'প্রধান শিক্ষক' : 'Head Teacher')}
          </div>
        </div>
      </div>
      <PrintCreditLine settings={settings} compact />
    </div>
  );
};
