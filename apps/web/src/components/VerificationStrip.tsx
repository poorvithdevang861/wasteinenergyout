import { Check, Clock } from 'lucide-react';

const CHECK_ORDER: Array<{ key: string; label: string }> = [
  { key: 'CONTACT_VERIFIED', label: 'Contact' },
  { key: 'BUSINESS_VERIFIED', label: 'Business' },
  { key: 'LOCATION_VERIFIED', label: 'Location' },
  { key: 'DOCUMENTS_REVIEWED', label: 'Docs' },
  { key: 'REGULATORY_REVIEWED', label: 'Regulatory' },
];

export function VerificationStrip({
  status,
  badges = [],
  compact = false,
}: {
  status: string;
  badges?: Array<{ badge: string; explanation?: string }>;
  compact?: boolean;
}) {
  const earned = new Set(badges.map((b) => b.badge));
  const statusLabel =
    status === 'VERIFIED'
      ? 'Verified'
      : status === 'UNDER_REVIEW'
        ? 'Under review'
        : status === 'PENDING'
          ? 'Pending review'
          : status === 'REJECTED'
            ? 'Rejected'
            : status === 'SUSPENDED'
              ? 'Suspended'
              : 'Not submitted';

  const statusStyle =
    status === 'VERIFIED'
      ? 'bg-[#edf7f0] text-[#15803d] border-[#15803d]/20'
      : status === 'REJECTED' || status === 'SUSPENDED'
        ? 'bg-[#fef2f2] text-[#dc2626] border-[#dc2626]/20'
        : 'bg-[#fef6e7] text-[#b45309] border-[#b45309]/20';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[12px] font-medium leading-4 ${statusStyle}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {statusLabel}
      </span>

      {!compact && (
        <div className="flex flex-wrap items-center gap-1">
          {CHECK_ORDER.map((item) => {
            const ok = earned.has(item.key);
            const match = badges.find((b) => b.badge === item.key);
            return (
              <span
                key={item.key}
                title={match?.explanation ?? `${item.label}: pending verification`}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono-tabular text-[11px] leading-4 ${
                  ok
                    ? 'border-[#2f5d3a]/25 bg-[#edf4ef] text-[#1e4027]'
                    : 'border-black/8 bg-black/[0.02] text-[#737373]'
                }`}
              >
                {ok ? (
                  <Check className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                ) : (
                  <Clock className="h-3 w-3 shrink-0 opacity-60" strokeWidth={1.5} />
                )}
                {item.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
