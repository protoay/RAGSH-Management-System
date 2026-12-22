import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#1D7A4D] shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-[#B3342F] shrink-0" />
          ) : toast.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-[#E0A22A] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#0E5A61] shrink-0" />
          );
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-2.5 bg-white dark:bg-[#15242A] text-[#16313A] dark:text-[#E8F0F2] border border-[#D4DEE1] dark:border-[#274049] rounded-lg px-3.5 py-2.5 shadow-sm text-sm"
          >
            {icon}
            <span className="flex-1 leading-snug">{toast.text}</span>
            <button
              onClick={() => onDismiss(toast.id)}
              className="text-[#526B73] hover:text-[#16313A] dark:hover:text-white"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
