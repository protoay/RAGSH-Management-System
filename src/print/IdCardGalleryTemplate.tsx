/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import React from 'react';
import { GraduationCap } from 'lucide-react';
import { Language, SchoolSettings, Student } from '../domain/types';
import { toBanglaDigits } from '../domain/utils';

export type IdCardThemeId =
  | 'royal'
  | 'emerald'
  | 'abhijat'
  | 'swachha'
  | 'graphite'
  | 'ocean'
  | 'sunset'
  | 'indigo'
  | 'rose-gold'
  | 'charcoal'
  | 'classic'
  | 'modern'
  | 'diagonal'
  | 'minimal'
  | 'premium';

export interface IdCardThemePreset {
  id: IdCardThemeId;
  name: string;
  nameBn: string;
  primary: string;
  accent: string;
  surface: string;
  text: string;
  style?: 'band' | 'diagonal' | 'angled' | 'minimal' | 'double' | 'soft' | 'dark';
}

/**
 * Exact 15 named ID Card themes from Images 6 & 7:
 * Royal, Emerald/Panna, Abhijat, Swachha, Graphite, Ocean, Sunset, Indigo,
 * Rose Gold, Charcoal, Classic, Modern, Diagonal, Minimal, and Premium.
 */
export const ID_CARD_THEMES: IdCardThemePreset[] = [
  { id: 'royal', name: 'Royal', nameBn: 'রয়্যাল', primary: '#1E3A8A', accent: '#D4AF37', surface: '#FFFFFF', text: '#0F172A', style: 'band' },
  { id: 'emerald', name: 'Emerald / Panna', nameBn: 'পান্না (Emerald)', primary: '#0E5A61', accent: '#1D7A4D', surface: '#FFFFFF', text: '#16313A', style: 'band' },
  { id: 'abhijat', name: 'Abhijat', nameBn: 'অভিজাত', primary: '#451A03', accent: '#CA8A04', surface: '#FFFDF7', text: '#292524', style: 'double' },
  { id: 'swachha', name: 'Swachha', nameBn: 'স্বচ্ছ', primary: '#0284C7', accent: '#38BDF8', surface: '#F8FAFC', text: '#0F172A', style: 'soft' },
  { id: 'graphite', name: 'Graphite', nameBn: 'গ্রাফাইট', primary: '#334155', accent: '#94A3B8', surface: '#FFFFFF', text: '#0F172A', style: 'band' },
  { id: 'ocean', name: 'Ocean', nameBn: 'ওশান', primary: '#0369A1', accent: '#06B6D4', surface: '#FFFFFF', text: '#0C4A6E', style: 'angled' },
  { id: 'sunset', name: 'Sunset', nameBn: 'সানসেট', primary: '#9A3412', accent: '#F59E0B', surface: '#FFFFFF', text: '#431407', style: 'diagonal' },
  { id: 'indigo', name: 'Indigo', nameBn: 'ইন্ডিগো', primary: '#3730A3', accent: '#818CF8', surface: '#FFFFFF', text: '#1E1B4B', style: 'band' },
  { id: 'rose-gold', name: 'Rose Gold', nameBn: 'রোজ গোল্ড', primary: '#881337', accent: '#E0A96D', surface: '#FFF9F7', text: '#4C0519', style: 'double' },
  { id: 'charcoal', name: 'Charcoal', nameBn: 'চারকোল', primary: '#1F2937', accent: '#10B981', surface: '#FFFFFF', text: '#111827', style: 'band' },
  { id: 'classic', name: 'Classic', nameBn: 'ক্লাসিক', primary: '#1E293B', accent: '#B45309', surface: '#FFFDF7', text: '#1E293B', style: 'double' },
  { id: 'modern', name: 'Modern', nameBn: 'মডার্ন', primary: '#0F766E', accent: '#0284C7', surface: '#F8FAFC', text: '#0F172A', style: 'angled' },
  { id: 'diagonal', name: 'Diagonal', nameBn: 'ডায়াগোনাল', primary: '#7C2D12', accent: '#EA580C', surface: '#FFFFFF', text: '#1C1917', style: 'diagonal' },
  { id: 'minimal', name: 'Minimal', nameBn: 'মিনিমাল', primary: '#16313A', accent: '#64748B', surface: '#FFFFFF', text: '#16313A', style: 'minimal' },
  { id: 'premium', name: 'Premium', nameBn: 'প্রিমিয়াম', primary: '#111827', accent: '#D4AF37', surface: '#FFFFFF', text: '#111827', style: 'dark' },
];

interface IdCardGalleryTemplateProps {
  students: Student[];
  settings: SchoolSettings;
  themeId: IdCardThemeId;
  orientation: 'portrait' | 'landscape';
  primaryColor: string;
  accentColor: string;
  validUntil: string;
  langOverride?: Language;
}

/**
 * ID Card Gallery Template supporting Portrait (54×86mm) & Landscape (86×54mm),
 * all 15 named themes, BN ↔ EN toggle, and Head Teacher signature slot.
 * Intentionally excludes QR codes / barcodes (reserved strictly for individual Report Cards).
 */
export const IdCardGalleryTemplate: React.FC<IdCardGalleryTemplateProps> = ({
  students,
  settings,
  themeId,
  orientation,
  primaryColor,
  accentColor,
  validUntil,
  langOverride,
}) => {
  const bn = (langOverride ?? settings.language) === 'bn';
  const num = (v: number | string) => (bn ? toBanglaDigits(String(v)) : String(v));
  const schoolName = bn
    ? settings.schoolNameBn || settings.schoolName || 'বিদ্যালয়ের নাম'
    : settings.schoolName || settings.schoolNameBn || 'School Name';
  const schoolSub = bn
    ? settings.schoolNameBn && settings.schoolName ? settings.schoolName : ''
    : settings.schoolName && settings.schoolNameBn ? settings.schoolNameBn : '';
  const activePreset = ID_CARD_THEMES.find((t) => t.id === themeId) ?? ID_CARD_THEMES[0];
  const styleKind = activePreset.style ?? 'band';

  const headerBackground =
    styleKind === 'diagonal'
      ? `linear-gradient(135deg, ${primaryColor} 58%, ${accentColor} 100%)`
      : styleKind === 'dark'
        ? `linear-gradient(180deg, ${primaryColor} 0%, #030712 100%)`
        : styleKind === 'soft'
          ? `linear-gradient(135deg, ${primaryColor}1A 0%, ${accentColor}26 100%)`
          : styleKind === 'minimal'
            ? '#FFFFFF'
            : primaryColor;

  const headerTextColor =
    styleKind === 'minimal' || styleKind === 'soft' ? primaryColor : '#FFFFFF';

  const cardBorderClass =
    styleKind === 'double'
      ? 'border-[3px] border-double'
      : 'border';

  const renderCard = (stu: Student) => {
    const idNo = `${stu.academicYear}-${stu.className}${stu.section}-${stu.roll.padStart(3, '0')}`;

    if (orientation === 'portrait') {
      return (
        <div
          key={stu.id}
          className={`relative overflow-hidden rounded-lg ${cardBorderClass} print-avoid-break flex flex-col justify-between shadow-sm`}
          style={{
            width: '54mm',
            height: '86mm',
            borderColor: styleKind === 'double' ? accentColor : primaryColor,
            backgroundColor: activePreset.surface,
            color: activePreset.text,
          }}
        >
          {/* Decorative Header */}
          <div
            className="px-2 pt-2.5 pb-4 text-center relative"
            style={{
              background: headerBackground,
              color: headerTextColor,
              borderBottom:
                styleKind === 'minimal'
                  ? `1.5px solid ${primaryColor}`
                  : `3px solid ${accentColor}`,
              clipPath:
                styleKind === 'angled' || styleKind === 'diagonal'
                  ? 'polygon(0 0, 100% 0, 100% 82%, 0 100%)'
                  : undefined,
            }}
          >
            <div className="flex items-center justify-center gap-1 mb-0.5">
              {settings.logoDataUrl ? (
                <img src={settings.logoDataUrl} alt="" className="w-6 h-6 object-contain bg-white rounded-full p-0.5" />
              ) : (
                <GraduationCap className="w-5 h-5" />
              )}
            </div>
            <div className="text-[8.5px] font-bold leading-tight truncate">{schoolName}</div>
            {schoolSub && <div className="text-[6px] opacity-85 truncate">{schoolSub}</div>}
          </div>

          {/* Photo + Identity */}
          <div className="px-2.5 -mt-3 flex flex-col items-center text-center relative z-10">
            <div
              className="w-16 h-[70px] rounded border-2 bg-[#F4F7F8] overflow-hidden flex items-center justify-center text-[7px] text-[#526B73]"
              style={{ borderColor: accentColor }}
            >
              {stu.photoDataUrl ? (
                <img src={stu.photoDataUrl} alt={stu.name} className="w-full h-full object-cover" />
              ) : (
                <span>{bn ? 'ছবি' : 'Photo'}</span>
              )}
            </div>
            <div className="mt-1.5 text-[9.5px] font-bold leading-tight" style={{ color: primaryColor }}>
              {stu.name}
            </div>
            <div
              className="mt-0.5 px-2 py-0.5 rounded-full text-[6.3px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor: styleKind === 'soft' ? `${primaryColor}1A` : primaryColor,
                color: styleKind === 'soft' ? primaryColor : '#FFFFFF',
                border: styleKind === 'dark' ? `1px solid ${accentColor}` : undefined,
              }}
            >
              ID · {idNo}
            </div>
          </div>

          {/* Details */}
          <div className="px-3 py-1 text-[7.5px] space-y-0.5">
            <div className="flex justify-between">
              <span className="text-[#526B73]">{bn ? 'শ্রেণি/শাখা:' : 'Class/Sec:'}</span>
              <strong>{stu.className} / {stu.section}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#526B73]">{bn ? 'রোল নং:' : 'Roll:'}</span>
              <strong className="font-mono">{num(stu.roll)}</strong>
            </div>
            {stu.fatherName && (
              <div className="flex justify-between gap-1">
                <span className="text-[#526B73] shrink-0">{bn ? 'পিতা:' : 'Father:'}</span>
                <span className="truncate">{stu.fatherName}</span>
              </div>
            )}
            {stu.bloodGroup && (
              <div className="flex justify-between">
                <span className="text-[#526B73]">{bn ? 'রক্তের গ্রুপ:' : 'Blood:'}</span>
                <strong className="text-[#B3342F]">{stu.bloodGroup}</strong>
              </div>
            )}
            {stu.mobile && (
              <div className="flex justify-between">
                <span className="text-[#526B73]">{bn ? 'মোবাইল:' : 'Phone:'}</span>
                <span className="font-mono">{stu.mobile}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div
            className="px-2.5 py-1.5 flex items-end justify-between text-[6.5px] border-t"
            style={{
              borderColor: `${primaryColor}33`,
              backgroundColor: styleKind === 'dark' ? '#F9FAFB' : undefined,
            }}
          >
            <span className="text-[#526B73]">{bn ? 'মেয়াদ:' : 'Valid:'} {validUntil}</span>
            <div className="text-center">
              {settings.signatureDataUrl && (
                <img src={settings.signatureDataUrl} alt="" className="h-3.5 mx-auto object-contain" />
              )}
              <div className="border-t border-[#16313A]/60 pt-0.5 font-semibold text-[#16313A]">
                {bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Landscape 86mm x 54mm
    return (
      <div
        key={stu.id}
        className={`relative overflow-hidden rounded-lg ${cardBorderClass} print-avoid-break flex flex-col justify-between shadow-sm`}
        style={{
          width: '86mm',
          height: '54mm',
          borderColor: styleKind === 'double' ? accentColor : primaryColor,
          backgroundColor: activePreset.surface,
          color: activePreset.text,
        }}
      >
        <div
          className="px-3 py-1.5 flex items-center gap-2"
          style={{
            background: headerBackground,
            color: headerTextColor,
            borderBottom: `2.5px solid ${accentColor}`,
          }}
        >
          {settings.logoDataUrl ? (
            <img src={settings.logoDataUrl} alt="" className="w-7 h-7 object-contain bg-white rounded-full p-0.5 shrink-0" />
          ) : (
            <GraduationCap className="w-6 h-6 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-[9.5px] font-bold leading-tight truncate">{schoolName}</div>
            <div className="text-[6.5px] opacity-85 truncate">
              {settings.address} {settings.eiin ? `· EIIN: ${num(settings.eiin)}` : ''}
            </div>
          </div>
        </div>

        <div className="flex-1 px-3 py-1.5 flex items-center gap-2.5">
          <div
            className="w-14 h-[66px] rounded border-2 bg-[#F4F7F8] overflow-hidden flex items-center justify-center text-[7px] text-[#526B73] shrink-0"
            style={{ borderColor: accentColor }}
          >
            {stu.photoDataUrl ? (
              <img src={stu.photoDataUrl} alt={stu.name} className="w-full h-full object-cover" />
            ) : (
              <span>{bn ? 'ছবি' : 'Photo'}</span>
            )}
          </div>
          <div className="text-[7.5px] space-y-0.5 min-w-0 flex-1">
            <div className="text-[10px] font-bold truncate" style={{ color: primaryColor }}>{stu.name}</div>
            <div>
              {bn ? 'শ্রেণি:' : 'Class:'} <strong>{stu.className} ({stu.section})</strong> · {bn ? 'রোল:' : 'Roll:'}{' '}
              <strong className="font-mono">{num(stu.roll)}</strong>
            </div>
            {stu.fatherName && <div className="truncate">{bn ? 'পিতা:' : 'Father:'} {stu.fatherName}</div>}
            <div className="flex gap-3">
              {stu.bloodGroup && <span>{bn ? 'রক্ত:' : 'Blood:'} <strong className="text-[#B3342F]">{stu.bloodGroup}</strong></span>}
              {stu.mobile && <span className="font-mono">{stu.mobile}</span>}
            </div>
            <div className="text-[6.5px] font-mono text-[#526B73]">ID: {idNo} · {bn ? 'মেয়াদ:' : 'Valid:'} {validUntil}</div>
          </div>
        </div>

        <div className="px-3 pb-1.5 flex items-end justify-between text-[6.5px] text-[#526B73]">
          <span>{settings.phone || settings.website || ''}</span>
          <div className="text-center">
            {settings.signatureDataUrl && (
              <img src={settings.signatureDataUrl} alt="" className="h-3 mx-auto object-contain" />
            )}
            <div className="border-t border-[#16313A]/60 pt-0.5 px-2 font-semibold text-[#16313A]">
              {bn ? 'প্রধান শিক্ষক' : 'Head Teacher'}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white p-4 rounded-lg">
      <div className="flex flex-wrap gap-4 justify-start">
        {students.map((stu) => renderCard(stu))}
      </div>
    </div>
  );
};
