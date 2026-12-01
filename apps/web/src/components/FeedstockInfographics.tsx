import { ArrowRight, Flame, Gauge, IndianRupee, Leaf, Scale, Wallet, Zap } from 'lucide-react';

export interface SupplierOverviewData {
  activeListings: number;
  availableQuantityKg: number;
  openOffers: number;
  activeAgreements: number;
  upcomingCollections: number;
  recentlyAcceptedKg: number;
  pendingSettlementInr: number;
  supplyPipeline?: {
    declaredKg: number;
    pickupKg: number;
    receivingKg: number;
    acceptedKg: number;
    rejectedKg: number;
    physicalDiscrepancyKg: number;
  };
  suppliedByCategory?: Array<{
    categoryName: string;
    slug: string;
    deliveriesCount: number;
    declaredKg: number;
    acceptedKg: number;
    rejectedKg: number;
  }>;
  supplySeries?: Array<{
    orderNumber: string;
    plantName: string;
    deliveredAt: string;
    declaredKg: number;
    acceptedKg: number;
    rejectedKg: number;
  }>;
}

export interface PlantOverviewData {
  activeRequirements: number;
  activeSuppliers: number;
  pendingOffers: number;
  upcomingDeliveries: number;
  acceptedInventoryKg: number;
  pendingPayablesInr: number;
  energySummary?: {
    totalAcceptedKg: number;
    estimatedBiogasM3: number;
    estimatedCbgKg: number;
    estimatedEnergyKwh: number;
    estimatedCylindersSaved?: number;
    estimatedFuelValueInr?: number;
    totalWasteSpendInr?: number;
    netMoneySavedInr?: number;
  };
  intakeByCategory?: Array<{
    categoryName: string;
    slug: string;
    deliveriesCount: number;
    acceptedKg: number;
    biogasM3PerKg: number;
    estimatedBiogasM3: number;
    estimatedCbgKg: number;
    estimatedEnergyKwh: number;
    estimatedCylindersSaved?: number;
    estimatedFuelValueInr?: number;
  }>;
  intakeSeries?: Array<{
    orderNumber: string;
    supplierName: string;
    categoryName: string;
    recordedAt: string;
    acceptedKg: number;
    estimatedBiogasM3: number;
    estimatedCbgKg: number;
    estimatedEnergyKwh: number;
    estimatedCylindersSaved?: number;
    estimatedFuelValueInr?: number;
  }>;
}

export function SupplierSupplyInfographic({ data }: { data: SupplierOverviewData }) {
  const pipe = data.supplyPipeline ?? {
    declaredKg: 0,
    pickupKg: 0,
    receivingKg: 0,
    acceptedKg: 0,
    rejectedKg: 0,
    physicalDiscrepancyKg: 0,
  };
  const series = data.supplySeries ?? [];
  const categories = data.suppliedByCategory ?? [];
  const acceptanceRate =
    pipe.receivingKg > 0 ? Math.round((pipe.acceptedKg / pipe.receivingKg) * 100) : 0;

  const maxBatchKg = Math.max(1, ...series.map((s) => Math.max(s.declaredKg, s.acceptedKg)));

  return (
    <div className="space-y-4">
      {/* Stage-by-stage waste supplied pipeline */}
      <div className="rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-medium text-[#171717]">
              Organic waste supplied flow
            </h3>
            <p className="text-[12px] text-[#737373]">
              Total kg tracked from post to consumer acceptance
            </p>
          </div>
          <div className="rounded-md border border-[#2f5d3a]/20 bg-[#edf4ef] px-2.5 py-1 font-mono-tabular text-[12px] font-medium text-[#1e4027]">
            {acceptanceRate}% receiving acceptance
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          {[
            { label: 'Declared', val: pipe.declaredKg, accent: false },
            { label: 'Picked up', val: pipe.pickupKg, accent: false },
            { label: 'Received at plant', val: pipe.receivingKg, accent: false },
            { label: 'Accepted waste', val: pipe.acceptedKg, accent: true },
          ].map((stage, idx) => (
            <div key={stage.label} className="relative flex items-center gap-2">
              <div
                className={`flex-1 rounded-xl border p-4 ${
                  stage.accent
                    ? 'border-[#2f5d3a]/25 bg-[#edf4ef]/70'
                    : 'border-black/[0.08] bg-[#fafafa]'
                }`}
              >
                <div className="text-[12px] text-[#737373]">{stage.label}</div>
                <div
                  className={`mt-1.5 font-mono-tabular text-[22px] font-medium leading-none ${
                    stage.accent ? 'text-[#2f5d3a]' : 'text-[#171717]'
                  }`}
                >
                  {stage.val.toLocaleString('en-IN')} kg
                </div>
              </div>
              {idx < 3 && (
                <ArrowRight
                  className="hidden h-4 w-4 shrink-0 text-[#a3a3a3] sm:block"
                  strokeWidth={1.5}
                />
              )}
            </div>
          ))}
        </div>

        {/* SVG Chart + Category Breakdown */}
        <div className="mt-6 grid gap-6 border-t border-black/[0.06] pt-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between text-[12px] text-[#737373]">
              <span>Declared vs. accepted per delivery (kg)</span>
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#d4d4d8]" />
                  Declared
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#2f5d3a]" />
                  Accepted
                </span>
              </div>
            </div>

            {series.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-black/10 p-8 text-center text-[13px] text-[#737373]">
                No completed deliveries yet. Confirmed and inspected pickups appear here.
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <svg
                  viewBox={`0 0 ${Math.max(420, series.length * 88)} 210`}
                  className="h-52 w-full min-w-[360px]"
                  role="img"
                  aria-label="Waste supplied vs accepted chart"
                >
                  {[0.25, 0.5, 0.75, 1].map((t) => {
                    const y = 170 - t * 140;
                    return (
                      <g key={t}>
                        <line
                          x1="44"
                          x2={Math.max(410, series.length * 88 - 10)}
                          y1={y}
                          y2={y}
                          stroke="#e5e5e5"
                          strokeDasharray="3 3"
                        />
                        <text
                          x="38"
                          y={y + 4}
                          textAnchor="end"
                          className="fill-[#737373] text-[10px]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {Math.round(maxBatchKg * t)}
                        </text>
                      </g>
                    );
                  })}

                  {series.map((item, i) => {
                    const xBase = 60 + i * 84;
                    const declH = Math.max(4, (item.declaredKg / maxBatchKg) * 140);
                    const accH = Math.max(4, (item.acceptedKg / maxBatchKg) * 140);
                    return (
                      <g key={item.orderNumber}>
                        <rect
                          x={xBase}
                          y={170 - declH}
                          width="20"
                          height={declH}
                          rx="3"
                          fill="#d4d4d8"
                        />
                        <rect
                          x={xBase + 24}
                          y={170 - accH}
                          width="20"
                          height={accH}
                          rx="3"
                          fill="#2f5d3a"
                        />
                        <text
                          x={xBase + 22}
                          y="188"
                          textAnchor="middle"
                          className="fill-[#525252] text-[10px]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {item.orderNumber.replace('COL-2026-', '#')}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <div className="text-[12px] text-[#737373]">Supplied share by waste category</div>
            <div className="mt-3 space-y-3">
              {categories.length === 0 ? (
                <div className="rounded-lg border border-dashed border-black/10 p-6 text-center text-[13px] text-[#737373]">
                  Category breakdown populates after first inspected delivery.
                </div>
              ) : (
                categories.map((cat) => {
                  const pct = Math.min(
                    100,
                    Math.round((cat.acceptedKg / Math.max(pipe.acceptedKg, 1)) * 100),
                  );
                  return (
                    <div key={cat.slug} className="rounded-lg border border-black/[0.06] bg-[#fafafa] p-3">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-medium text-[#171717]">{cat.categoryName}</span>
                        <span className="font-mono-tabular text-[#2f5d3a]">
                          {cat.acceptedKg.toLocaleString('en-IN')} kg ({pct}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded bg-black/[0.07]">
                        <div className="h-full bg-[#2f5d3a]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="mt-1.5 flex justify-between font-mono-tabular text-[11px] text-[#737373]">
                        <span>{cat.deliveriesCount} deliveries</span>
                        <span>{cat.rejectedKg.toLocaleString('en-IN')} kg rejected</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PlantEnergyInfographic({ data }: { data: PlantOverviewData }) {
  const energy = data.energySummary ?? {
    totalAcceptedKg: 0,
    estimatedBiogasM3: 0,
    estimatedCbgKg: 0,
    estimatedEnergyKwh: 0,
  };
  const cylindersSaved =
    energy.estimatedCylindersSaved ?? Number((energy.estimatedCbgKg / 20.5).toFixed(1));
  const fuelValueInr =
    energy.estimatedFuelValueInr ?? Math.round((energy.estimatedCbgKg / 20.5) * 1800);
  const wasteSpendInr = energy.totalWasteSpendInr ?? 0;
  const netSavedInr =
    energy.netMoneySavedInr ?? Math.max(0, Math.round(fuelValueInr - wasteSpendInr));
  const spendRatioPct =
    fuelValueInr > 0 ? Math.min(100, Math.round((wasteSpendInr / fuelValueInr) * 100)) : 0;
  const categories = data.intakeByCategory ?? [];
  const series = data.intakeSeries ?? [];

  const maxKwh = Math.max(1, ...series.map((s) => s.estimatedEnergyKwh));

  return (
    <div className="rounded-xl border border-black/[0.08] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-medium text-[#171717]">
            Gas cylinders &amp; fuel money saved
          </h2>
          <p className="mt-0.5 text-[12px] text-[#737373]">
            Commercial 19 kg LPG cylinders replaced and net fuel savings from accepted organic waste
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#2f5d3a]/20 bg-[#edf4ef] px-2.5 py-1 font-mono-tabular text-[11px] text-[#1e4027]">
          <Gauge className="h-3.5 w-3.5" strokeWidth={1.5} />
          19 kg LPG benchmark · ₹1,800/cyl
        </span>
      </div>

      {/* Savings & Conversion Flow */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-black/[0.08] bg-[#fafafa] p-4">
          <div className="flex items-center gap-1.5 text-[12px] text-[#737373]">
            <Scale className="h-3.5 w-3.5 text-[#525252]" strokeWidth={1.5} />
            Waste received &amp; accepted
          </div>
          <div className="mt-2 font-mono-tabular text-[24px] font-medium leading-none text-[#171717]">
            {energy.totalAcceptedKg.toLocaleString('en-IN')} kg
          </div>
          <div className="mt-1.5 font-mono-tabular text-[11px] text-[#737373]">
            {energy.estimatedBiogasM3.toLocaleString('en-IN')} m³ raw biogas
          </div>
        </div>

        <div className="rounded-xl border border-[#2f5d3a]/25 bg-[#edf4ef]/55 p-4">
          <div className="flex items-center gap-1.5 text-[12px] text-[#1e4027]">
            <Flame className="h-3.5 w-3.5 text-[#b45309]" strokeWidth={1.5} />
            Gas cylinders saved
          </div>
          <div className="mt-2 font-mono-tabular text-[24px] font-medium leading-none text-[#2f5d3a]">
            {cylindersSaved.toLocaleString('en-IN')}
          </div>
          <div className="mt-1.5 text-[11px] text-[#525252]">19 kg commercial LPG cylinders</div>
        </div>

        <div className="rounded-xl border border-[#2f5d3a]/25 bg-[#edf4ef]/75 p-4">
          <div className="flex items-center gap-1.5 text-[12px] text-[#1e4027]">
            <IndianRupee className="h-3.5 w-3.5" strokeWidth={1.5} />
            Net money saved
          </div>
          <div className="mt-2 font-mono-tabular text-[24px] font-medium leading-none text-[#1e4027]">
            ₹{netSavedInr.toLocaleString('en-IN')}
          </div>
          <div className="mt-1.5 font-mono-tabular text-[11px] text-[#525252]">
            vs ₹{fuelValueInr.toLocaleString('en-IN')} LPG cost
          </div>
        </div>

        <div className="rounded-xl border border-black/[0.08] bg-[#fafafa] p-4">
          <div className="flex items-center gap-1.5 text-[12px] text-[#737373]">
            <Zap className="h-3.5 w-3.5 text-[#2f5d3a]" strokeWidth={1.5} />
            Clean bio-CNG &amp; energy
          </div>
          <div className="mt-2 font-mono-tabular text-[24px] font-medium leading-none text-[#171717]">
            {energy.estimatedEnergyKwh.toLocaleString('en-IN')} kWh
          </div>
          <div className="mt-1.5 font-mono-tabular text-[11px] text-[#737373]">
            {energy.estimatedCbgKg.toLocaleString('en-IN')} kg CBG output
          </div>
        </div>
      </div>

      {/* Commercial LPG cost vs Waste spend comparison */}
      <div className="mt-4 rounded-xl border border-black/[0.07] bg-[#fafafa] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#171717]">
            <Wallet className="h-3.5 w-3.5 text-[#2f5d3a]" strokeWidth={1.5} />
            Fuel cost comparison
          </span>
          <span className="font-mono-tabular text-[#525252]">
            LPG equivalent ₹{fuelValueInr.toLocaleString('en-IN')} − Waste spend ₹
            {wasteSpendInr.toLocaleString('en-IN')} ={' '}
            <strong className="font-medium text-[#2f5d3a]">
              ₹{netSavedInr.toLocaleString('en-IN')} saved
            </strong>
          </span>
        </div>
        <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded bg-[#2f5d3a]">
          <div
            className="h-full bg-[#a3a3a3]"
            style={{ width: `${spendRatioPct}%` }}
            title={`Waste purchase cost: ₹${wasteSpendInr.toLocaleString('en-IN')}`}
          />
        </div>
        <div className="mt-1.5 flex justify-between font-mono-tabular text-[11px] text-[#737373]">
          <span>Waste purchase cost ({spendRatioPct}%)</span>
          <span className="text-[#2f5d3a]">Net fuel savings ({100 - spendRatioPct}%)</span>
        </div>
      </div>

      {/* Main Chart + Category Energy Breakdown */}
      <div className="mt-6 grid gap-6 border-t border-black/[0.06] pt-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between text-[12px] text-[#737373]">
            <span>Energy generated per received batch (kWh)</span>
            <span className="font-mono-tabular">5.5 kWh / m³ biogas</span>
          </div>

          {series.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-black/10 p-8 text-center text-[13px] text-[#737373]">
              Record receiving inspections to view batch-level energy output.
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <svg
                viewBox={`0 0 ${Math.max(420, series.length * 92)} 215`}
                className="h-52 w-full min-w-[360px]"
                role="img"
                aria-label="Received waste energy production chart"
              >
                {[0.25, 0.5, 0.75, 1].map((t) => {
                  const y = 170 - t * 140;
                  return (
                    <g key={t}>
                      <line
                        x1="48"
                        x2={Math.max(410, series.length * 92 - 10)}
                        y1={y}
                        y2={y}
                        stroke="#e5e5e5"
                        strokeDasharray="3 3"
                      />
                      <text
                        x="42"
                        y={y + 4}
                        textAnchor="end"
                        className="fill-[#737373] text-[10px]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {Math.round(maxKwh * t)}
                      </text>
                    </g>
                  );
                })}

                {series.map((item, i) => {
                  const x = 66 + i * 88;
                  const barH = Math.max(6, (item.estimatedEnergyKwh / maxKwh) * 140);
                  return (
                    <g key={item.orderNumber}>
                      <rect
                        x={x}
                        y={170 - barH}
                        width="34"
                        height={barH}
                        rx="4"
                        fill="#2f5d3a"
                      />
                      <text
                        x={x + 17}
                        y={164 - barH}
                        textAnchor="middle"
                        className="fill-[#1e4027] text-[10px]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {item.estimatedEnergyKwh}
                      </text>
                      <text
                        x={x + 17}
                        y="188"
                        textAnchor="middle"
                        className="fill-[#525252] text-[10px]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {item.orderNumber.replace('COL-2026-', '#')}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="text-[12px] text-[#737373]">Energy contribution by waste category</div>
          <div className="mt-3 space-y-3">
            {categories.length === 0 ? (
              <div className="rounded-lg border border-dashed border-black/10 p-6 text-center text-[13px] text-[#737373]">
                No accepted intake recorded yet.
              </div>
            ) : (
              categories.map((cat) => {
                const sharePct = Math.min(
                  100,
                  Math.round(
                    (cat.estimatedEnergyKwh / Math.max(energy.estimatedEnergyKwh, 1)) * 100,
                  ),
                );
                return (
                  <div key={cat.slug} className="rounded-lg border border-black/[0.06] bg-[#fafafa] p-3">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#171717]">{cat.categoryName}</span>
                      <span className="font-mono-tabular font-medium text-[#2f5d3a]">
                        {cat.estimatedEnergyKwh.toLocaleString('en-IN')} kWh
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded bg-black/[0.07]">
                      <div className="h-full bg-[#2f5d3a]" style={{ width: `${sharePct}%` }} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap justify-between gap-2 font-mono-tabular text-[11px] text-[#737373]">
                      <span>{cat.acceptedKg.toLocaleString('en-IN')} kg received</span>
                      <span>
                        {(cat.estimatedCylindersSaved ?? Number((cat.estimatedCbgKg / 20.5).toFixed(1)))} cylinders · ₹
                        {(cat.estimatedFuelValueInr ?? Math.round((cat.estimatedCbgKg / 20.5) * 1800)).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
