export function BrandMark({
  dark = false,
  size = 'md',
}: {
  dark?: boolean;
  size?: 'md' | 'lg';
}) {
  const iconSize = size === 'lg' ? 28 : 22;
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#2f5d3a" />
        <path
          d="M7 15.5C9.5 15.5 11 13.5 12 11.5C13 9.5 14.5 8.5 17 8.5"
          stroke="#fdfbf7"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx="7" cy="15.5" r="1.5" fill="#fdfbf7" />
        <circle cx="17" cy="8.5" r="1.5" fill="#fdfbf7" />
      </svg>
      <span
        className={`font-serif-display tracking-[-0.015em] leading-none ${
          size === 'lg' ? 'text-[26px]' : 'text-[20px]'
        } ${dark ? 'text-[#171717]' : 'text-[#1f1b16]'}`}
      >
        WasteInEnergyOut
      </span>
    </span>
  );
}
