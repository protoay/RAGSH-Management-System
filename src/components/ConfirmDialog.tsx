import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  requirePhrase?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  requirePhrase,
  onConfirm,
  onCancel,
}) => {
  const [typed, setTyped] = useState('');
  if (!open) return null;
  const disabled = Boolean(requirePhrase && typed.trim() !== requirePhrase);

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
      <div className="w-full max-w-md bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-lg p-6 shadow-xl animate-modal-slide-in">
        <div className="flex items-start gap-3 mb-3">
          {danger && <AlertTriangle className="w-5 h-5 text-[#B3342F] shrink-0 mt-0.5" />}
          <div>
            <h3 className="text-base font-semibold text-[#16313A] dark:text-[#E8F0F2]">{title}</h3>
            <p className="mt-1.5 text-sm text-[#526B73] dark:text-[#99B0B8] leading-relaxed whitespace-pre-line">
              {description}
            </p>
          </div>
        </div>
        {requirePhrase && (
          <div className="mt-4">
            <label className="block text-xs font-medium text-[#526B73] dark:text-[#99B0B8] mb-1">
              Type <span className="font-mono font-semibold text-[#B3342F]">{requirePhrase}</span> to confirm
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-3 py-2 text-sm text-[#16313A] dark:text-[#E8F0F2]"
              placeholder={requirePhrase}
            />
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => {
              setTyped('');
              onCancel();
            }}
            className="px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-sm font-medium text-[#16313A] dark:text-[#E8F0F2] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]"
          >
            {cancelLabel}
          </button>
          <button
            disabled={disabled}
            onClick={() => {
              setTyped('');
              onConfirm();
            }}
            className={`px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-40 disabled:cursor-not-allowed ${
              danger ? 'bg-[#B3342F] hover:bg-[#992A26]' : 'bg-[#0E5A61] hover:bg-[#0A4349]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
