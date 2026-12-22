import React from 'react';
import { SchoolSettings } from '../domain/types';
import { getDeveloperCredit } from '../domain/credits';

interface PrintCreditLineProps {
  settings: SchoolSettings;
  compact?: boolean;
  className?: string;
}

/**
 * Subtle, non-crowding developer credit footer line for print templates.
 * Respects the active Bangla/English language toggle and Settings -> About/Credits overrides.
 */
export const PrintCreditLine: React.FC<PrintCreditLineProps> = ({
  settings,
  compact = false,
  className = '',
}) => {
  const credit = getDeveloperCredit(settings);
  return (
    <div
      className={`text-center text-[#526B73] leading-tight border-t border-[#D4DEE1] print-avoid-break ${
        compact ? 'mt-1.5 pt-1 text-[6.5px]' : 'mt-3 pt-1.5 text-[7.5px]'
      } ${className}`}
    >
      {credit}
    </div>
  );
};
