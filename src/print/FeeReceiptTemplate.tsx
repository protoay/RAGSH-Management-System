import React from 'react';
import { GraduationCap } from 'lucide-react';
import { FeeRecord, Language, SchoolSettings } from '../domain/types';
import { formatCurrency } from '../domain/finance';
import { FEE_RECEIPT_TEMPLATES, FeeReceiptTemplateId, resolveThemeColors } from '../domain/printThemes';
import { PrintCreditLine } from '../components/PrintCreditLine';

interface FeeReceiptTemplateProps {
  fee: FeeRecord;
  settings: SchoolSettings;
  templateId?: FeeReceiptTemplateId;
  primaryColor?: string;
  langOverride?: Language;
}

/**
 * Printable Fee Receipt template with 4 selectable, color-customizable styles:
 * - standard-receipt: Clean framed slip
 * - dual-copy: Office Copy + Student Copy separated by a dashed cut line
 * - modern-accent: Bold color header band with tabular breakdown
 * - compact-thermal: Minimal ink-saver monochrome layout
 *
 * Intentionally excludes QR codes / barcodes (reserved strictly for individual Report Cards).
 */
export const FeeReceiptTemplate: React.FC<FeeReceiptTemplateProps> = ({
  fee,
  settings,
  templateId = 'standard-receipt',
  primaryColor,
  langOverride,
}) => {
  const lang = langOverride ?? settings.language;
  const bn = lang === 'bn';
  const currency = settings.currencySymbol || '৳';
  const fmtMoney = (n: number) => formatCurrency(n, currency, bn);
  const theme = resolveThemeColors(FEE_RECEIPT_TEMPLATES, templateId, primaryColor);
  const balance = Math.max(0, fee.amountDue - fee.amountPaid);

  const schoolName = bn
    ? settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম'
    : settings.schoolName || settings.schoolNameBn || 'School Name';

  const renderSingleSlip = (copyLabel?: string, compact = false) => {
    const isModern = templateId === 'modern-accent';
    const isCompact = templateId === 'compact-thermal' || compact;

    return (
      <div
        className={`bg-white text-[#16313A] ${
          isCompact ? 'p-4 border border-[#18181B]/60 rounded-sm' : 'p-5 border-2 rounded-lg'
        } print-avoid-break`}
        style={{ borderColor: templateId === 'compact-thermal' ? '#18181B' : theme.primary }}
      >
        {/* Header */}
        {isModern ? (
          <div
            className="-mx-5 -mt-5 mb-4 px-5 py-3.5 rounded-t-md flex items-center justify-between gap-3"
            style={{ backgroundColor: theme.primary, color: theme.headerText }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {settings.logoDataUrl ? (
                <img src={settings.logoDataUrl} alt="Logo" className="w-10 h-10 object-contain bg-white rounded p-0.5 shrink-0" />
              ) : (
                <GraduationCap className="w-8 h-8 shrink-0" />
              )}
              <div className="min-w-0">
                <h3 className="text-base font-bold leading-tight truncate">{schoolName}</h3>
                {settings.address && <p className="text-[10px] opacity-90 truncate">{settings.address}</p>}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] uppercase tracking-wider font-bold bg-white/20 px-2 py-0.5 rounded">
                {bn ? 'ফি রসিদ' : 'Money Receipt'}
              </div>
              {copyLabel && <div className="text-[9px] mt-0.5 opacity-90 font-semibold">{copyLabel}</div>}
            </div>
          </div>
        ) : (
          <div
            className={`text-center pb-2.5 mb-3 ${
              templateId === 'compact-thermal' ? 'border-b border-dashed border-[#52525B]' : 'border-b-2'
            }`}
            style={templateId === 'compact-thermal' ? undefined : { borderColor: theme.primary }}
          >
            {copyLabel && (
              <div className="flex justify-end mb-1">
                <span
                  className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-sm border"
                  style={{ borderColor: theme.primary, color: theme.primary, backgroundColor: theme.softBg }}
                >
                  {copyLabel}
                </span>
              </div>
            )}
            <div className="flex items-center justify-center gap-2">
              {!isCompact && (
                settings.logoDataUrl ? (
                  <img src={settings.logoDataUrl} alt="Logo" className="w-9 h-9 object-contain" />
                ) : (
                  <GraduationCap className="w-7 h-7" style={{ color: theme.primary }} />
                )
              )}
              <div>
                <h3
                  className={`${isCompact ? 'text-sm' : 'text-lg'} font-bold leading-tight`}
                  style={{ color: templateId === 'compact-thermal' ? '#18181B' : theme.primary }}
                >
                  {schoolName}
                </h3>
                {settings.address && <p className="text-[10px] text-[#526B73]">{settings.address}</p>}
                {settings.eiin && (
                  <p className="text-[9.5px] text-[#526B73]">EIIN: {settings.eiin}</p>
                )}
              </div>
            </div>
            <p
              className="mt-1.5 inline-block px-3 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-sm"
              style={
                templateId === 'compact-thermal'
                  ? { border: '1px solid #18181B', color: '#18181B' }
                  : { backgroundColor: theme.softBg, color: theme.primary }
              }
            >
              {bn ? 'ফি জমার রসিদ' : 'Fee Money Receipt'}
            </p>
          </div>
        )}

        {/* Meta Grid */}
        <div className={`grid grid-cols-2 gap-x-4 gap-y-1 ${isCompact ? 'text-[10.5px]' : 'text-xs'} mb-3`}>
          <div>
            <span className="text-[#526B73]">{bn ? 'রসিদ নং: ' : 'Receipt No: '}</span>
            <strong className="font-mono">{fee.receiptNo}</strong>
          </div>
          <div className="text-right">
            <span className="text-[#526B73]">{bn ? 'তারিখ: ' : 'Date: '}</span>
            <span className="font-mono">{fee.paymentDate}</span>
          </div>
          <div className="col-span-2">
            <span className="text-[#526B73]">{bn ? 'শিক্ষার্থী: ' : 'Student: '}</span>
            <strong>{fee.studentName}</strong>
          </div>
          <div>
            <span className="text-[#526B73]">{bn ? 'শ্রেণি / শাখা: ' : 'Class / Sec: '}</span>
            <span>{fee.className}-{fee.section}</span>
          </div>
          <div className="text-right">
            <span className="text-[#526B73]">{bn ? 'রোল নং: ' : 'Roll: '}</span>
            <strong className="font-mono">{fee.roll}</strong>
          </div>
          <div className="col-span-2">
            <span className="text-[#526B73]">{bn ? 'মাধ্যম: ' : 'Method: '}</span>
            <span className="uppercase font-medium">{fee.paymentMethod}</span>
            {fee.note ? <span className="text-[#526B73]"> · {fee.note}</span> : null}
          </div>
        </div>

        {/* Amount Breakdown Table */}
        <table className={`w-full border-collapse ${isCompact ? 'text-[10.5px]' : 'text-xs'} border border-[#16313A]/35`}>
          <thead>
            <tr
              style={
                templateId === 'compact-thermal'
                  ? { backgroundColor: '#F4F4F5', color: '#18181B' }
                  : { backgroundColor: theme.softBg, color: theme.primary }
              }
            >
              <th className="border border-[#16313A]/25 px-2.5 py-1.5 text-left">
                {bn ? 'ফি বিবরণ' : 'Fee Description'}
              </th>
              <th className="border border-[#16313A]/25 px-2.5 py-1.5 text-right w-28">
                {bn ? 'পরিমাণ' : 'Amount'}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-[#16313A]/25 px-2.5 py-1.5">
                {fee.feeType}
                {fee.month ? <span className="text-[#526B73] font-mono text-[10px]"> ({fee.month})</span> : null}
              </td>
              <td className="border border-[#16313A]/25 px-2.5 py-1.5 text-right font-mono">
                {fmtMoney(fee.amountDue)}
              </td>
            </tr>
            <tr className="font-bold">
              <td className="border border-[#16313A]/25 px-2.5 py-1.5" style={{ color: templateId === 'compact-thermal' ? '#18181B' : theme.primary }}>
                {bn ? 'জমা টাকা' : 'Amount Paid'}
              </td>
              <td className="border border-[#16313A]/25 px-2.5 py-1.5 text-right font-mono" style={{ color: templateId === 'compact-thermal' ? '#18181B' : '#1D7A4D' }}>
                {fmtMoney(fee.amountPaid)}
              </td>
            </tr>
            <tr>
              <td className="border border-[#16313A]/25 px-2.5 py-1 text-[#526B73]">
                {bn ? 'বকেয়া' : 'Balance Due'}
              </td>
              <td className="border border-[#16313A]/25 px-2.5 py-1 text-right font-mono text-[#B3342F]">
                {fmtMoney(balance)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Signatures */}
        <div className={`${isCompact ? 'mt-5' : 'mt-7'} flex justify-between items-end text-[10px] text-[#526B73]`}>
          <span className="border-t border-[#16313A] px-3 pt-1 font-medium text-[#16313A]">
            {bn ? 'আদায়কারীর স্বাক্ষর' : 'Collected By'}
          </span>
          <span className="border-t border-[#16313A] px-3 pt-1 font-medium text-[#16313A]">
            {bn ? 'অভিভাবকের স্বাক্ষর' : 'Guardian Signature'}
          </span>
        </div>

        <PrintCreditLine settings={settings} compact className="mt-2.5 pt-1 text-[6.5px]" />
      </div>
    );
  };

  if (templateId === 'dual-copy') {
    return (
      <div className="space-y-4 w-full max-w-[210mm] mx-auto">
        {renderSingleSlip(bn ? 'অফিস কপি (Office Copy)' : 'Office Copy', true)}
        <div className="border-t-2 border-dashed border-[#64748B] relative my-2">
          <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 bg-white px-2 text-[9px] text-[#64748B] font-mono">
            {bn ? '✂ এখান থেকে কাটুন ✂' : '✂ Cut Here ✂'}
          </span>
        </div>
        {renderSingleSlip(bn ? 'শিক্ষার্থী কপি (Student Copy)' : 'Student Copy', true)}
      </div>
    );
  }

  return (
    <div className={templateId === 'compact-thermal' ? 'max-w-sm mx-auto' : 'max-w-lg mx-auto'}>
      {renderSingleSlip()}
    </div>
  );
};
