export function SaturiaLogo({
  size = 28,
  showWordmark = true,
  light = false,
}: {
  size?: number;
  showWordmark?: boolean;
  light?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="32" height="32" rx="9" fill={light ? '#FFFFFF' : '#3B0764'} />
        <path
          d="M11 21.5C11 16.8056 14.8056 13 19.5 13H24.5"
          stroke={light ? '#6D28D9' : '#8B5CF6'}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M25 14.5C25 19.1944 21.1944 23 16.5 23H11.5"
          stroke="#F97316"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="18" cy="18" r="2.75" fill={light ? '#3B0764' : '#FFFFFF'} />
      </svg>
      {showWordmark && (
        <span
          className={`font-display text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 ${
            light ? 'text-white' : 'text-[#171329]'
          }`}
        >
          SATURIA
        </span>
      )}
    </span>
  );
}
