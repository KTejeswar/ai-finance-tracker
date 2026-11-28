interface FinTrackLogoProps {
  size?: 'sm' | 'md';
  showText?: boolean;
  showDescriptor?: boolean;
  theme?: 'dark' | 'light';
  variant?: 'brand' | 'monochrome';
}

export function FinTrackLogo({
  size = 'md',
  showText = true,
  showDescriptor = true,
  theme = 'dark',
  variant = 'brand',
}: FinTrackLogoProps) {
  const boxClass = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const fill = variant === 'monochrome' ? '#F4F6FA' : '#4F46E5';
  const primaryBar = variant === 'monochrome' ? '#090B10' : '#FFFFFF';
  const secondaryBar = variant === 'monochrome' ? '#52525B' : '#C7D2FE';
  const arrowStroke = variant === 'monochrome' ? '#090B10' : '#FFFFFF';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 32 32"
        fill="none"
        className={`${boxClass} shrink-0`}
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="8" fill={fill} />
        <rect x="9.5" y="12.5" width="5" height="12.5" rx="1.2" fill={primaryBar} />
        <rect x="17" y="7" width="5" height="18" rx="1.2" fill={secondaryBar} />
        <path
          d="M6.5 22.5L12 17.5L14.8 20L24.5 11.5"
          stroke={fill}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M6.5 22.5L12 17.5L14.8 20L24.5 11.5"
          stroke={arrowStroke}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M26.5 9.8L21.5 10.6L24.9 14.5Z" fill={arrowStroke} />
      </svg>
      {showText && (
        <div className="min-w-0 leading-tight">
          <span
            className={`block text-base font-bold tracking-tight truncate ${
              theme === 'dark' ? 'text-[#F4F6FA]' : 'text-slate-900'
            }`}
          >
            FinTrack
          </span>
          {showDescriptor && (
            <span
              className={`block text-xs truncate ${
                theme === 'dark' ? 'text-[#94A3B8]' : 'text-slate-500'
              }`}
            >
              Personal finance
            </span>
          )}
        </div>
      )}
    </div>
  );
}
