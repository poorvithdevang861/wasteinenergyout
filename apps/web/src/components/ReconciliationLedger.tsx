export interface ReconciliationProps {
  declaredKg: number;
  pickupKg: number | null;
  receivingKg: number;
  acceptedKg: number;
  rejectedKg: number;
  physicalDiscrepancyKg: number;
}

export function ReconciliationLedger({
  declaredKg,
  pickupKg,
  receivingKg,
  acceptedKg,
  rejectedKg,
  physicalDiscrepancyKg,
}: ReconciliationProps) {
  const base = Math.max(declaredKg, receivingKg, 1);
  const acceptedPct = Math.min(100, Math.round((acceptedKg / base) * 100));
  const rejectedPct = Math.min(100 - acceptedPct, Math.round((rejectedKg / base) * 100));

  return (
    <div className="rounded-lg border border-black/[0.09] bg-[#fafafa] p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        <div>
          <div className="text-[12px] text-[#737373]">Declared</div>
          <div className="mt-0.5 font-mono-tabular text-[15px] font-medium text-[#171717]">
            {declaredKg.toLocaleString('en-IN')} kg
          </div>
        </div>
        <div>
          <div className="text-[12px] text-[#737373]">Pickup weight</div>
          <div className="mt-0.5 font-mono-tabular text-[15px] font-medium text-[#171717]">
            {pickupKg !== null ? `${pickupKg.toLocaleString('en-IN')} kg` : '—'}
          </div>
        </div>
        <div>
          <div className="text-[12px] text-[#737373]">Receiving</div>
          <div className="mt-0.5 font-mono-tabular text-[15px] font-medium text-[#171717]">
            {receivingKg.toLocaleString('en-IN')} kg
          </div>
        </div>
        <div>
          <div className="text-[12px] text-[#2f5d3a]">Accepted</div>
          <div className="mt-0.5 font-mono-tabular text-[15px] font-medium text-[#2f5d3a]">
            {acceptedKg.toLocaleString('en-IN')} kg
          </div>
        </div>
        <div>
          <div className="text-[12px] text-[#dc2626]">Quality rejected</div>
          <div className="mt-0.5 font-mono-tabular text-[15px] font-medium text-[#dc2626]">
            {rejectedKg.toLocaleString('en-IN')} kg
          </div>
        </div>
        <div>
          <div className="text-[12px] text-[#b45309]">Physical discrepancy</div>
          <div className="mt-0.5 font-mono-tabular text-[15px] font-medium text-[#b45309]">
            {physicalDiscrepancyKg.toLocaleString('en-IN')} kg
          </div>
        </div>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded bg-black/[0.06] flex">
        <div
          className="h-full bg-[#2f5d3a]"
          style={{ width: `${acceptedPct}%` }}
          title={`Accepted: ${acceptedKg} kg`}
        />
        <div
          className="h-full bg-[#dc2626]/70"
          style={{ width: `${rejectedPct}%` }}
          title={`Quality rejected: ${rejectedKg} kg`}
        />
      </div>
    </div>
  );
}
