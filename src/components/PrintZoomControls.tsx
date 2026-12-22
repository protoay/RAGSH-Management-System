/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import React from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Language } from '../domain/types';
import { toBanglaDigits } from '../domain/utils';

interface PrintZoomControlsProps {
  zoom: number;
  onChange: (nextZoom: number) => void;
  min?: number;
  max?: number;
  step?: number;
  lang?: Language;
  className?: string;
}

const PRESETS = [0.75, 1, 1.25];

export const PrintZoomControls: React.FC<PrintZoomControlsProps> = ({
  zoom,
  onChange,
  min = 0.5,
  max = 1.75,
  step = 0.1,
  lang = 'en',
  className = '',
}) => {
  const bn = lang === 'bn';
  const clamp = (v: number) => Math.round(Math.min(max, Math.max(min, v)) * 100) / 100;
  const pct = Math.round(zoom * 100);
  const fmtPct = (v: number) => `${bn ? toBanglaDigits(v) : v}%`;

  return (
    <div
      className={`no-print inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#15242A] px-2 py-1 text-[11px] text-[#16313A] dark:text-[#E8F0F2] ${className}`}
      role="group"
      aria-label={bn ? 'প্রিভিউ জুম নিয়ন্ত্রণ' : 'Print preview zoom controls'}
    >
      <button
        type="button"
        onClick={() => onChange(clamp(zoom - step))}
        disabled={zoom <= min + 0.001}
        className="p-1 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] disabled:opacity-35 transition"
        title={bn ? 'জুম কমান' : 'Zoom out'}
        aria-label={bn ? 'জুম কমান' : 'Zoom out'}
      >
        <ZoomOut className="w-3.5 h-3.5" />
      </button>

      <input
        type="range"
        min={Math.round(min * 100)}
        max={Math.round(max * 100)}
        step={5}
        value={pct}
        onChange={(e) => onChange(clamp(Number(e.target.value) / 100))}
        className="w-20 accent-[#0E5A61] cursor-pointer hidden sm:block"
        aria-label={bn ? 'জুম স্লাইডার' : 'Zoom slider'}
      />

      <button
        type="button"
        onClick={() => onChange(1)}
        className="min-w-[44px] px-1.5 py-0.5 rounded font-mono font-semibold text-center text-[#0E5A61] dark:text-[#7CD0D8] hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] transition tabular-nums"
        title={bn ? '১০০% এ রিসেট করুন' : 'Reset zoom to 100%'}
      >
        {fmtPct(pct)}
      </button>

      <button
        type="button"
        onClick={() => onChange(clamp(zoom + step))}
        disabled={zoom >= max - 0.001}
        className="p-1 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] disabled:opacity-35 transition"
        title={bn ? 'জুম বাড়ান' : 'Zoom in'}
        aria-label={bn ? 'জুম বাড়ান' : 'Zoom in'}
      >
        <ZoomIn className="w-3.5 h-3.5" />
      </button>

      <span className="hidden md:inline-flex items-center gap-1 pl-1 border-l border-[#D4DEE1] dark:border-[#274049]">
        {PRESETS.map((p) => {
          const active = Math.abs(zoom - p) < 0.01;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onChange(p)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition ${
                active
                  ? 'bg-[#0E5A61] text-white font-semibold'
                  : 'text-[#526B73] dark:text-[#99B0B8] hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35]'
              }`}
            >
              {fmtPct(Math.round(p * 100))}
            </button>
          );
        })}
      </span>

      <button
        type="button"
        onClick={() => onChange(1)}
        className="p-1 rounded hover:bg-[#E6F1F2] dark:hover:bg-[#1B2E35] text-[#526B73] dark:text-[#99B0B8] transition"
        title={bn ? 'রিসেট (১০০%)' : 'Reset zoom (100%)'}
        aria-label={bn ? 'রিসেট জুম' : 'Reset zoom'}
      >
        <RotateCcw className="w-3 h-3" />
      </button>
    </div>
  );
};
