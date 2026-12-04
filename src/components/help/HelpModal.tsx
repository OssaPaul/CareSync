import React from 'react';
import { FieldHelpItem } from '../../types/caresync';

interface HelpModalProps {
  item: FieldHelpItem | null;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ item, onClose }) => {
  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="field-help-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-400">
              Guía de campo · CareSync
            </p>
            <h3 id="field-help-title" className="mt-1 text-lg font-semibold text-white">
              {item.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar ayuda"
          >
            ✕
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-300">{item.details}</p>

        {item.dateTip && (
          <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <span className="font-semibold">Fecha clave: </span>
            {item.dateTip}
          </div>
        )}

        {item.example && (
          <div className="mt-3 rounded-xl border border-slate-700 bg-slate-800/80 p-3 text-xs text-slate-200">
            <span className="font-semibold text-sky-300">Ejemplo: </span>
            {item.example}
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-sky-400"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};