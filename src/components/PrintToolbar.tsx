import React from 'react';
import { Globe, Palette } from 'lucide-react';
import { Language } from '../domain/types';
import { COLOR_SWATCHES, PrintThemePreset } from '../domain/printThemes';

interface PrintToolbarProps<T extends string> {
  lang: Language;
  onToggleLang: () => void;
  templates: PrintThemePreset<T>[];
  selectedTemplate: T;
  onSelectTemplate: (id: T) => void;
  primaryColor: string;
  onChangeColor: (color: string) => void;
  extraControls?: React.ReactNode;
  compact?: boolean;
}

/**
 * Shared non-printing customization toolbar for printable views & modals.
 * Only modifies visual theme/colors/language — never touches underlying data.
 */
export function PrintToolbar<T extends string>({
  lang,
  onToggleLang,
  templates,
  selectedTemplate,
  onSelectTemplate,
  primaryColor,
  onChangeColor,
  extraControls,
  compact = false,
}: PrintToolbarProps<T>) {
  const isBn = lang === 'bn';

  return (
    <div
      className={`no-print flex flex-wrap items-center justify-between gap-2 bg-[#F4F7F8] dark:bg-[#1B2E35] border border-[#D4DEE1] dark:border-[#274049] rounded-lg ${
        compact ? 'px-2.5 py-2 text-[11px]' : 'px-3.5 py-2.5 text-xs'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 font-medium text-[#526B73] dark:text-[#99B0B8]">
          <span>{isBn ? 'টেমপ্লেট:' : 'Template:'}</span>
          <select
            value={selectedTemplate}
            onChange={(e) => {
              const nextId = e.target.value as T;
              onSelectTemplate(nextId);
              const found = templates.find((t) => t.id === nextId);
              if (found) onChangeColor(found.primary);
            }}
            className="rounded border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2 py-1 text-xs text-[#16313A] dark:text-[#E8F0F2]"
          >
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {isBn ? tpl.nameBn : tpl.nameEn}
              </option>
            ))}
          </select>
        </label>

        <div className="inline-flex items-center gap-1">
          <Palette className="w-3.5 h-3.5 text-[#526B73]" />
          {COLOR_SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => onChangeColor(swatch)}
              title={swatch}
              aria-label={`Color ${swatch}`}
              className={`w-4 h-4 rounded-full border transition ${
                primaryColor.toLowerCase() === swatch.toLowerCase()
                  ? 'scale-110 ring-2 ring-offset-1 ring-[#0E5A61] border-white'
                  : 'border-white/70 opacity-85 hover:opacity-100'
              }`}
              style={{ backgroundColor: swatch }}
            />
          ))}
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : '#0A4349'}
            onChange={(e) => onChangeColor(e.target.value)}
            title={isBn ? 'কাস্টম রঙ' : 'Custom color'}
            className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
          />
        </div>

        {extraControls}
      </div>

      <button
        type="button"
        onClick={onToggleLang}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#0E5A61]/40 bg-white dark:bg-[#0F1A1E] text-[#0E5A61] dark:text-[#7CD0D8] font-semibold hover:bg-[#E6F1F2] dark:hover:bg-[#15242A] transition whitespace-nowrap"
        title="Switch print language between Bangla and English"
      >
        <Globe className="w-3.5 h-3.5" />
        {isBn ? 'বাংলা ↔ EN' : 'EN ↔ বাংলা'}
      </button>
    </div>
  );
}
