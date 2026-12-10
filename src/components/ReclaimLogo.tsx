import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const ReclaimLogo: React.FC<LogoProps> = ({ size = 'md' }) => {
  const iconDim = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  const textClass =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <span
        className={`${iconDim} rounded-xl bg-[#FFD91A] border-[2.5px] border-[#111111] shadow-[3px_3px_0px_#111111] flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        {/* Custom RECLAIM AI mark: Location Pin + Magnifying Glass + Reconnect Arrow */}
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          {/* Location Pin outline */}
          <path
            d="M17 4C11.48 4 7 8.48 7 14C7 20.8 15.5 29.8 16.35 30.68C16.71 31.05 17.29 31.05 17.65 30.68C18.5 29.8 27 20.8 27 14C27 8.48 22.52 4 17 4Z"
            fill="#FFFDF8"
            stroke="#111111"
            strokeWidth="2.4"
          />
          {/* Magnifying glass lens inside pin */}
          <circle cx="16.5" cy="13.5" r="4.8" fill="#8056F5" stroke="#111111" strokeWidth="2.1" />
          {/* Magnifying glass handle */}
          <path d="M20 17L24 21" stroke="#111111" strokeWidth="2.5" strokeLinecap="round" />
          {/* Recovery / Reconnect curved arrow */}
          <path
            d="M27.5 9.5C29.5 11.5 30.5 14 30 16.5"
            stroke="#FF4D91"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M28.5 6.8L27.2 10.2L30.6 9.8"
            stroke="#FF4D91"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className={`font-display font-extrabold tracking-tight text-[#111111] ${textClass}`}>
        RECLAIM AI
      </span>
    </span>
  );
};
