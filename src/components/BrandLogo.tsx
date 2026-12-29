import { Tx } from '../i18n';
import React from 'react';

interface BrandLogoProps {
  onClick?: () => void;
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  onClick,
  variant = 'dark',
  size = 'md',
}) => {
  const isLight = variant === 'light';
  const boxSize = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-xl';

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2.5 text-left group focus:outline-none cursor-pointer"
    >
      <div
        className={`${boxSize} bg-gradient-to-br from-[#1E3A8A] via-[#2847A3] to-[#7C3AED] flex items-center justify-center shadow-sm ring-1 ring-white/20 transition-transform duration-200 group-hover:scale-[1.03]`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="w-5 h-5 text-white"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 7.5L12 3l8 4.5-8 4.5L4 7.5z" />
          <path d="M4 12.5l8 4.5 8-4.5" />
          <path d="M8.5 18.5L12 20.5l3.5-2" />
        </svg>
      </div>
      <div className="flex items-center gap-1.5">
        <span
          className={`font-bold tracking-tight ${
            size === 'sm' ? 'text-base' : 'text-[19px]'
          } ${isLight ? 'text-white' : 'text-slate-900'}`}
        >
          <Tx text={"EduFlow"} /> {' '}</span>
        <span
          className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md tracking-wide ${
            isLight
              ? 'bg-white/15 text-purple-200 border border-white/15'
              : 'bg-[#7C3AED]/10 text-[#7C3AED] border border-[#7C3AED]/20'
          }`}
        >
          <Tx text={"AI"} /> {' '}</span>
      </div>
    </button>
  );
};
