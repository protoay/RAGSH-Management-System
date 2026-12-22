import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="flex items-center gap-1.5 rounded-lg border border-[#0E5A61]/30 dark:border-[#4BB1BA]/40 bg-[#E6F1F2] dark:bg-[#1B2E35] px-3 py-1.5 text-xs font-medium text-[#0E5A61] dark:text-[#7CD0D8] hover:bg-[#d5e8ea] dark:hover:bg-[#223941] transition whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] px-3 py-1.5 text-xs font-medium text-[#16313A] dark:text-[#E8F0F2] whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Install on iOS
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4 animate-modal-backdrop">
            <div className="w-full max-w-sm rounded-lg bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] p-6 shadow-xl animate-modal-slide-in">
              <h3 className="text-base font-semibold text-[#16313A] dark:text-[#E8F0F2]">
                Install on iPhone / iPad
              </h3>
              <p className="mt-2 text-sm text-[#526B73] dark:text-[#99B0B8] leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-[#0E5A61] py-2 text-sm font-medium text-white hover:bg-[#0A4349]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
