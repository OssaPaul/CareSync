import React, { useState } from 'react';
import { FIELD_HELP_CONTENT } from '../../constants/fieldHelpContent';
import { HelpModal } from './HelpModal';

interface FieldHelpProps {
  fieldKey: string;
}

export const FieldHelp: React.FC<FieldHelpProps> = ({ fieldKey }) => {
  const [open, setOpen] = useState(false);
  const item = FIELD_HELP_CONTENT[fieldKey];

  if (!item) return null;

  return (
    <>
      <span className="inline-flex items-center gap-1.5 align-middle">
        <button
          type="button"
          onClick={() => setOpen(true)}
          title={item.shortHint}
          aria-label={`Ayuda sobre ${item.title}`}
          className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/15 text-xs font-bold text-sky-300 transition hover:bg-sky-500/25 hover:text-white"
        >
          ?
        </button>
      </span>
      <HelpModal item={open ? item : null} onClose={() => setOpen(false)} />
    </>
  );
};