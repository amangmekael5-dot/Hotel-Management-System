import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, subtitle, children, size = 'lg', footer }) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div
        className="absolute inset-0 bg-obsidian-950/65 backdrop-blur-[2px] no-print"
        onClick={onClose}
      />
      <div
        className={`relative z-10 w-full ${widths[size] || widths.lg} bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-neutral-200 flex flex-col max-h-[92vh] sm:max-h-[90vh] overflow-hidden`}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-neutral-50/70 no-print">
          <span className="w-10 h-1 rounded-full bg-neutral-300" />
        </div>
        <div className="flex items-start justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-neutral-200 bg-neutral-50/70 no-print">
          <div>
            <h3 className="text-lg font-bold text-obsidian-950">{title}</h3>
            {subtitle && <p className="text-xs text-neutral-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-200/70 hover:text-neutral-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 sm:px-6 py-4 sm:py-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 sm:px-6 py-3.5 sm:py-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-4 border-t border-neutral-200 bg-neutral-50/70 flex flex-wrap items-center justify-end gap-2.5 no-print">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
