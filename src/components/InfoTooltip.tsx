import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  text: string;
  label?: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({ text, label = 'Parameter details' }) => {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center ml-1 align-middle">
      <button
        type="button"
        aria-label={label}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        className="text-[#6E6E6E] hover:text-[#0F0F0F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4FF38]"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 p-2.5 bg-[#0F0F0F] text-[#FFFFFF] border border-[#2C2C2C] text-[11px] leading-relaxed z-40 pointer-events-none font-normal normal-case tracking-normal"
        >
          {text}
        </span>
      )}
    </span>
  );
};
