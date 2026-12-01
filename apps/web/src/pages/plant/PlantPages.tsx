import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Boxes,
  CheckCircle2,
  Clock,
  Factory,
  Handshake,
  LayoutDashboard,
  ReceiptIndianRupee,
  Search,
  Truck,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell, type NavGroup } from '../../components/AppShell';
import {
  PlantEnergyInfographic,
  type PlantOverviewData,
} from '../../components/FeedstockInfographics';
import { OfferThreadCard, type OfferSummary } from '../../components/OfferThreadCard';
import { ReconciliationLedger } from '../../components/ReconciliationLedger';
import { SelectField } from '../../components/SelectField';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../lib/auth';

const PLANT_NAV: NavGroup[] = [
  {
    label: 'Sourcing & orders',
    items: [
      { to: '/plant', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/plant/profile', label: 'Plant Profile', icon: Factory },
      { to: '/plant/suppliers', label: 'Find Waste Providers', icon: Search },
      { to: '/plant/offers', label: 'Orders', icon: Handshake },
    ],
  },
  {
    label: 'Intake & payments',
    items: [
      { to: '/plant/collections', label: 'Incoming & Weight Check', icon: Truck },
      { to: '/plant/inventory', label: 'Intake Log', icon: Boxes },
      { to: '/plant/finance', label: 'Payments', icon: ReceiptIndianRupee },
    ],
  },
];

const PLANT_PRICING_LABELS: Record<string, string> = {
  OPEN_TO_NEGOTIATION: 'Open to discuss',
  PAID_SUPPLY: 'Paid per kg',
  FREE_SUPPLY: 'Free pickup',
  DISPOSAL_FEE: 'Processing fee',
};

const PLANT_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Pickup scheduled',
  ASSIGNED: 'Vehicle assigned',
  PICKED_UP: 'Picked up',
  IN_TRANSIT: 'In transit',
  DELIVERED: 'Arrived at gate',
  INSPECTED: 'Weighed & accepted',
  CANCELLED: 'Cancelled',
};

function PlantShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <AppShell title={title} groups={PLANT_NAV}>
      {children}
    </AppShell>
  );
}

export function PlantOverviewPage() {
  const { data: overview } = useQuery({
    queryKey: ['plant-overview'],
    queryFn: () => apiFetch<PlantOverviewData>('/plants/me/overview'),
  });

  const { data: inventory = [] } = useQuery({
    queryKey: ['plant-inventory'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          categoryName: string;
          quantityDeltaKg: number;
          recordedAt: string;
          weighbridgeSlipRef: string | null;
        }>
      >('/plants/me/inventory'),
  });

  const stats = [
    { label: 'Active requirements', value: String(overview?.activeRequirements ?? 0) },
    { label: 'Active suppliers', value: String(overview?.activeSuppliers ?? 0) },
    { label: 'Pending offers', value: String(overview?.pendingOffers ?? 0) },
    {
      label: 'Accepted inventory',
      value: `${(overview?.acceptedInventoryKg ?? 0).toLocaleString('en-IN')} kg`,
    },
  ];

  return (
    <PlantShell title="Plant procurement overview">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="text-[13px] text-[#737373]">{s.label}</div>
            <div className="mt-2 font-mono-tabular text-[28px] font-medium leading-none text-[#171717]">
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {overview && (
        <div className="mt-6">
          <PlantEnergyInfographic data={overview} />
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-8">
          <h2 className="text-[15px] font-medium text-[#171717]">Verified waste intake log</h2>
          <div className="mt-4 divide-y divide-black/[0.06] text-[13px]">
            {inventory.slice(0, 6).map((row) => (
              <div key={row.id} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium text-[#171717]">{row.categoryName}</div>
                  <div className="font-mono-tabular text-[12px] text-[#737373]">
                    {row.weighbridgeSlipRef ?? 'Plant weigh-in'} ·{' '}
                    {new Date(row.recordedAt).toLocaleDateString('en-IN')}
                  </div>
                </div>
                <div className="font-mono-tabular font-medium text-[#2f5d3a]">
                  +{row.quantityDeltaKg.toLocaleString('en-IN')} kg
                </div>
              </div>
            ))}
            {inventory.length === 0 && (
              <div className="py-6 text-[#737373]">No accepted waste recorded yet.</div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-4">
          <div className="text-[13px] text-[#737373]">Pending supplier payables</div>
          <div className="mt-2 font-mono-tabular text-[28px] font-medium text-[#171717]">
            ₹{(overview?.pendingPayablesInr ?? 0).toLocaleString('en-IN')}
          </div>
          <div className="mt-3 text-[13px] text-[#525252]">
            {overview?.upcomingDeliveries ?? 0} incoming collections scheduled or awaiting inspection.
          </div>
        </div>
      </div>
    </PlantShell>
  );
}

const MIN_BATCH_OPTIONS = [
  { value: '50', label: '50 kg minimum' },
  { value: '100', label: '100 kg minimum' },
  { value: '150', label: '150 kg minimum' },
  { value: '250', label: '250 kg minimum' },
  { value: '500', label: '500 kg minimum' },
  { value: '1000', label: '1,000 kg minimum' },
];

const MAX_CONTAMINATION_OPTIONS = [
  { value: '2', label: 'Max 2% contamination' },
  { value: '4', label: 'Max 4% contamination' },
  { value: '5', label: 'Max 5% contamination' },
  { value: '8', label: 'Max 8% contamination' },
  { value: '10', label: 'Max 10% contamination' },
];

const SEGREGATION_RULE_OPTIONS = [
  { value: 'Covered bins, zero plastic/glass', label: 'Covered bins, zero plastic/glass' },
  { value: 'Segregated kitchen waste only', label: 'Segregated kitchen waste only' },
  { value: 'No packaging or metal contaminants', label: 'No packaging or metal contaminants' },
  { value: 'Pre-sorted market organics', label: 'Pre-sorted market organics' },
];

export function PlantProfilePage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['plant-profile'],
    queryFn: () =>
      apiFetch<{
        profile: {
          plantName: string;
          plantType: string;
          dailyCapacityKg: number;
          serviceRadiusKm: number;
          addressLine: string;
          locality: string;
          city: string;
          latitude: number;
          longitude: number;
          operationalHours: string;
          weighbridgeAvailable: boolean;
        };
        acceptance: Array<{
          id: string;
          categoryId: string;
          categoryName: string;
          minBatchKg: number;
          maxContaminationPct: number;
          segregationRequired: string;
        }>;
      }>('/plants/me/profile'),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['feedstock-categories'],
    queryFn: () => apiFetch<Array<{ id: string; name: string }>>('/feedstock-categories', { skipAuth: true }),
  });

  const [showAddRule, setShowAddRule] = useState(false);
  const [catId, setCatId] = useState('');
  const [minBatch, setMinBatch] = useState('150');
  const [maxContam, setMaxContam] = useState('4');
  const [segReq, setSegReq] = useState(SEGREGATION_RULE_OPTIONS[0].value);

  const addAcceptance = useMutation({
    mutationFn: () => {
      const existing = (data?.acceptance ?? []).map((a) => ({
        categoryId: a.categoryId,
        minBatchKg: a.minBatchKg,
        maxContaminationPct: a.maxContaminationPct,
        segregationRequired: a.segregationRequired,
      }));
      const targetId = catId || categories[0]?.id;
      const filtered = existing.filter((x) => x.categoryId !== targetId);
      return apiFetch('/plants/me/acceptance', {
        method: 'PUT',
        body: JSON.stringify({
          rules: [
            ...filtered,
            {
              categoryId: targetId,
              minBatchKg: Number(minBatch),
              maxContaminationPct: Number(maxContam),
              segregationRequired: segReq,
            },
          ],
        }),
      });
    },
    onSuccess: () => {
      setShowAddRule(false);
      qc.invalidateQueries({ queryKey: ['plant-profile'] });
    },
  });

  const removeAcceptance = useMutation({
    mutationFn: (categoryIdToRemove: string) => {
      const remaining = (data?.acceptance ?? [])
        .filter((a) => a.categoryId !== categoryIdToRemove)
        .map((a) => ({
          categoryId: a.categoryId,
          minBatchKg: a.minBatchKg,
          maxContaminationPct: a.maxContaminationPct,
          segregationRequired: a.segregationRequired,
        }));
      return apiFetch('/plants/me/acceptance', {
        method: 'PUT',
        body: JSON.stringify({ rules: remaining }),
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plant-profile'] }),
  });

  return (
    <PlantShell title="Plant profile & acceptance criteria">
      {data?.profile && (
        <div className="rounded-xl border border-black/[0.08] bg-white p-5">
          <h2 className="text-[16px] font-medium text-[#171717]">{data.profile.plantName}</h2>
          <p className="mt-1 text-[13px] text-[#525252]">
            {data.profile.addressLine} · {data.profile.operationalHours} · Capacity{' '}
            {data.profile.dailyCapacityKg.toLocaleString('en-IN')} kg/day
          </p>
        </div>
      )}

      <div className="mt-6 rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-medium text-[#171717]">Accepted waste categories</h3>
            <p className="mt-0.5 text-[12px] text-[#737373]">
              Configure which waste types and minimum batch sizes your plant accepts.
            </p>
          </div>
          {!showAddRule && (
            <button
              type="button"
              onClick={() => setShowAddRule(true)}
              className="rounded-lg bg-[#2f5d3a] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-[#254b2e]"
            >
              Add category
            </button>
          )}
        </div>

        <div className="mt-3 divide-y divide-black/[0.06] text-[13px]">
          {data?.acceptance.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <div className="font-medium text-[#171717]">{a.categoryName}</div>
                <div className="text-[#525252]">{a.segregationRequired}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono-tabular text-[12px] text-[#737373]">
                  Min {a.minBatchKg} kg · Max {a.maxContaminationPct}% contamination
                </span>
                <button
                  type="button"
                  disabled={removeAcceptance.isPending}
                  onClick={() => removeAcceptance.mutate(a.categoryId)}
                  className="rounded-md border border-black/10 px-2.5 py-1 text-[12px] text-[#525252] hover:bg-[#f4f4f5] disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          {(data?.acceptance?.length ?? 0) === 0 && (
            <div className="py-4 text-[13px] text-[#737373]">
              No accepted waste categories configured yet. Click Add category to pick from the list.
            </div>
          )}
        </div>

        {showAddRule && (
          <div className="mt-4 rounded-xl border border-black/[0.08] bg-[#fafafa] p-4">
            <div className="text-[13px] font-medium text-[#171717]">Add accepted waste category</div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SelectField
                label="Waste category"
                value={catId || categories[0]?.id || ''}
                onChange={setCatId}
                options={categories.map((c) => ({ value: c.id, label: c.name }))}
              />
              <SelectField
                label="Minimum batch"
                value={minBatch}
                onChange={setMinBatch}
                options={MIN_BATCH_OPTIONS}
              />
              <SelectField
                label="Max contamination"
                value={maxContam}
                onChange={setMaxContam}
                options={MAX_CONTAMINATION_OPTIONS}
              />
              <SelectField
                label="Segregation rule"
                value={segReq}
                onChange={setSegReq}
                options={SEGREGATION_RULE_OPTIONS}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddRule(false)}
                className="rounded-lg border border-black/10 bg-white px-3.5 py-2 text-[13px] text-[#525252] hover:bg-[#f4f4f5]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={addAcceptance.isPending || categories.length === 0}
                onClick={() => addAcceptance.mutate()}
                className="rounded-lg bg-[#2f5d3a] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#254b2e] disabled:opacity-60"
              >
                {addAcceptance.isPending ? 'Saving...' : 'Save category'}
              </button>
            </div>
          </div>
        )}
      </div>
    </PlantShell>
  );
}

export function PlantRequirementsPage() {
  const qc = useQueryClient();
  const { data: categories = [] } = useQuery({
    queryKey: ['feedstock-categories'],
    queryFn: () => apiFetch<Array<{ id: string; name: string }>>('/feedstock-categories', { skipAuth: true }),
  });
  const { data: reqs = [] } = useQuery({
    queryKey: ['plant-requirements'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          title: string;
          minQuantityKg: number;
          maxQuantityKg: number;
          frequency: string;
          commercialModel: string;
          ratePerKgInr: number;
          collectionMethod: string;
          isActive: boolean;
          categories: Array<{ id: string; name: string }>;
        }>
      >('/plants/me/requirements'),
  });

  const today = new Date().toISOString().slice(0, 10);
  const later = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    title: '',
    categoryId: '',
    minQuantityKg: '150',
    maxQuantityKg: '3000',
    commercialModel: 'PAID_SUPPLY',
    ratePerKgInr: '1.5',
    collectionMethod: 'PLANT_PICKUP',
  });

  const createReq = useMutation({
    mutationFn: () =>
      apiFetch('/plants/me/requirements', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          categoryIds: [form.categoryId || categories[0]?.id],
          minQuantityKg: Number(form.minQuantityKg),
          maxQuantityKg: Number(form.maxQuantityKg),
          frequency: 'DAILY',
          commercialModel: form.commercialModel,
          ratePerKgInr: Number(form.ratePerKgInr),
          collectionMethod: form.collectionMethod,
          validFrom: today,
          validUntil: later,
          qualitySpecs: 'Segregated biodegradable organics, <3% inert contamination',
          maxContaminationPct: 3,
        }),
      }),
    onSuccess: () => {
      setForm((f) => ({ ...f, title: '' }));
      qc.invalidateQueries({ queryKey: ['plant-requirements'] });
    },
  });

  return (
    <PlantShell title="Procurement requirements">
      <div className="rounded-xl border border-black/[0.08] bg-white p-5">
        <h2 className="text-[16px] font-medium text-[#171717]">Publish waste requirement</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createReq.mutate();
          }}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            required
            placeholder="Requirement title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="h-9 rounded-lg border border-black/12 px-3 text-[13px] sm:col-span-2"
          />
          <SelectField
            value={form.categoryId || categories[0]?.id || ''}
            onChange={(val) => setForm({ ...form, categoryId: val })}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <SelectField
            value={form.commercialModel}
            onChange={(val) => setForm({ ...form, commercialModel: val })}
            options={[
              { value: 'PAID_SUPPLY', label: 'PAID_SUPPLY' },
              { value: 'FREE_SUPPLY', label: 'FREE_SUPPLY' },
              { value: 'DISPOSAL_FEE', label: 'DISPOSAL_FEE' },
            ]}
          />
          <input
            type="number"
            step="0.1"
            value={form.ratePerKgInr}
            onChange={(e) => setForm({ ...form, ratePerKgInr: e.target.value })}
            placeholder="Rate INR/kg"
            className="h-9 rounded-lg border border-black/12 px-3 font-mono-tabular text-[13px]"
          />
          <button
            type="submit"
            className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white"
          >
            Publish requirement
          </button>
        </form>
      </div>

      <div className="mt-6 space-y-3">
        {reqs.map((r) => (
          <div key={r.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[16px] font-medium text-[#171717]">{r.title}</div>
              <span className="font-mono-tabular text-[12px] text-[#2f5d3a]">
                {r.commercialModel} · ₹{r.ratePerKgInr}/kg
              </span>
            </div>
            <div className="mt-1 font-mono-tabular text-[12px] text-[#737373]">
              {r.minQuantityKg}–{r.maxQuantityKg} kg · {r.frequency} · {r.collectionMethod}
            </div>
          </div>
        ))}
      </div>
    </PlantShell>
  );
}

export function PlantDiscoverSuppliersPage() {
  const qc = useQueryClient();
  const { data: myProfile } = useQuery({
    queryKey: ['plant-profile'],
    queryFn: () =>
      apiFetch<{
        profile: {
          id: string;
          plantName: string;
          plantType: string;
          dailyCapacityKg: number;
          serviceRadiusKm: number;
          addressLine: string;
          locality: string;
          city: string;
          latitude: number;
          longitude: number;
          operationalHours: string;
          weighbridgeAvailable: boolean;
        };
      }>('/plants/me/profile'),
  });
  const { data: suppliers = [] } = useQuery({
    queryKey: ['discover-suppliers'],
    queryFn: () =>
      apiFetch<
        Array<{
          listingId: string;
          title: string;
          categoryName: string;
          quantityKg: number;
          locality: string;
          city: string;
          supplierName: string;
          verificationStatus: string;
          distanceKm: number;
          commercialPreference: string;
        }>
      >('/discover/suppliers'),
  });

  const [selectedLocalities, setSelectedLocalities] = useState<string[]>([]);
  const [showAllLocalities, setShowAllLocalities] = useState(false);
  const [localityToAdd, setLocalityToAdd] = useState('');
  const [offerListingId, setOfferListingId] = useState<string | null>(null);
  const [offerModel, setOfferModel] = useState<'PAID_SUPPLY' | 'FREE_SUPPLY' | 'DISPOSAL_FEE'>(
    'PAID_SUPPLY',
  );
  const [offerPrice, setOfferPrice] = useState('1.5');
  const [offerQty, setOfferQty] = useState('300');
  const [sentFor, setSentFor] = useState<string | null>(null);

  const availableLocalities = Array.from(
    new Set(suppliers.map((s) => s.locality).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  const effectiveLocalities =
    showAllLocalities || selectedLocalities.length > 0
      ? selectedLocalities
      : availableLocalities.length > 0
        ? [availableLocalities[0]]
        : [];

  const filteredSuppliers = showAllLocalities
    ? suppliers
    : effectiveLocalities.length === 0
      ? suppliers
      : suppliers.filter((s) => effectiveLocalities.includes(s.locality));

  const addableLocalities = availableLocalities.filter(
    (loc) => showAllLocalities || !effectiveLocalities.includes(loc),
  );

  const handleSelectLocality = (value: string) => {
    setLocalityToAdd(value);
    if (!value) return;
    if (value === '__ALL__') {
      setShowAllLocalities(true);
      setSelectedLocalities([]);
      setLocalityToAdd('');
      return;
    }
    setShowAllLocalities(false);
    setSelectedLocalities((prev) => {
      const base = prev.length > 0 ? prev : effectiveLocalities;
      return base.includes(value) ? base : [...base, value];
    });
    setLocalityToAdd('');
  };

  const removeLocality = (loc: string) => {
    const remaining = effectiveLocalities.filter((l) => l !== loc);
    if (remaining.length === 0) {
      setShowAllLocalities(true);
      setSelectedLocalities([]);
    } else {
      setShowAllLocalities(false);
      setSelectedLocalities(remaining);
    }
  };

  const sendOffer = useMutation({
    mutationFn: (s: { listingId: string; quantityKg: number }) =>
      apiFetch('/offers', {
        method: 'POST',
        body: JSON.stringify({
          listingId: s.listingId,
          plantId: myProfile!.profile.id,
          quantityKg: Number(offerQty) || s.quantityKg,
          frequency: 'DAILY',
          commercialModel: offerModel,
          pricePerKgInr: offerModel === 'FREE_SUPPLY' ? 0 : Number(offerPrice) || 0,
          collectionMethod: 'PLANT_PICKUP',
          transportFeeInr: 0,
          transportPaidBy: 'PLANT',
          contractDurationDays: 30,
          quantityTolerancePct: 10,
          qualityRequirements: 'Source-segregated organic waste',
          cancellationConditions: '48 hours prior notice',
          validHours: 72,
        }),
      }),
    onSuccess: (_d, vars) => {
      setOfferListingId(null);
      setSentFor(vars.listingId);
      qc.invalidateQueries({ queryKey: ['offers'] });
    },
  });

  return (
    <PlantShell title="Find waste providers">
      <div className="mb-5 rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-medium text-[#171717]">Service localities</h2>
            <p className="mt-0.5 text-[12px] text-[#737373]">
              Pick one or more localities from the dropdown to see matching waste providers, or view all localities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-64">
              <SelectField
                value={localityToAdd}
                onChange={handleSelectLocality}
                placeholder="Add locality..."
                options={[
                  { value: '__ALL__', label: 'All localities' },
                  ...addableLocalities.map((loc) => ({ value: loc, label: loc })),
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setShowAllLocalities(true);
                setSelectedLocalities([]);
              }}
              className={`h-9 rounded-lg border px-3.5 text-[13px] font-medium transition-ui ${
                showAllLocalities
                  ? 'border-[#2f5d3a] bg-[#edf4ef] text-[#1e4027]'
                  : 'border-black/10 bg-white text-[#525252] hover:bg-[#f4f4f5]'
              }`}
            >
              All localities
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {showAllLocalities ? (
            <span className="inline-flex items-center rounded-full border border-[#2f5d3a]/20 bg-[#edf4ef] px-3 py-1 text-[12px] font-medium text-[#1e4027]">
              Showing all localities ({suppliers.length})
            </span>
          ) : (
            effectiveLocalities.map((loc) => (
              <span
                key={loc}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#2f5d3a]/25 bg-[#edf4ef] px-3 py-1 text-[12px] font-medium text-[#1e4027]"
              >
                {loc}
                <button
                  type="button"
                  onClick={() => removeLocality(loc)}
                  aria-label={`Remove ${loc}`}
                  className="rounded-full px-1 text-[#2f5d3a] hover:bg-[#2f5d3a]/15"
                >
                  ×
                </button>
              </span>
            ))
          )}
          <span className="ml-auto font-mono-tabular text-[12px] text-[#737373]">
            {filteredSuppliers.length} {filteredSuppliers.length === 1 ? 'provider' : 'providers'} shown
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {filteredSuppliers.map((s) => (
          <div key={s.listingId} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  {s.supplierName} · {s.locality}, {s.city} · {s.distanceKm.toFixed(1)} km away
                </div>
                <div className="mt-1 text-[16px] font-medium text-[#171717]">{s.title}</div>
                <div className="mt-1 font-mono-tabular text-[12px] text-[#525252]">
                  {s.categoryName} · {s.quantityKg.toLocaleString('en-IN')} kg ·{' '}
                  {PLANT_PRICING_LABELS[s.commercialPreference] ?? s.commercialPreference}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded border border-black/10 bg-[#fafafa] px-2 py-0.5 font-mono-tabular text-[11px]">
                  {s.verificationStatus === 'VERIFIED' ? 'Verified' : s.verificationStatus}
                </span>
                <button
                  type="button"
                  disabled={sentFor === s.listingId}
                  onClick={() => {
                    setOfferListingId(s.listingId);
                    setOfferQty(String(s.quantityKg));
                  }}
                  className="h-9 rounded-lg bg-[#2f5d3a] px-3.5 text-[13px] font-medium text-white hover:bg-[#254b2e] disabled:opacity-60"
                >
                  {sentFor === s.listingId ? 'Request sent' : 'Send pickup offer'}
                </button>
              </div>
            </div>

            {offerListingId === s.listingId && (
              <div className="mt-4 rounded-lg border border-black/10 bg-[#fafafa] p-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <SelectField
                    label="Pricing"
                    value={offerModel}
                    onChange={(val) =>
                      setOfferModel(val as 'PAID_SUPPLY' | 'FREE_SUPPLY' | 'DISPOSAL_FEE')
                    }
                    options={[
                      { value: 'PAID_SUPPLY', label: 'Custom pricing (₹/kg)' },
                      { value: 'FREE_SUPPLY', label: 'Free pickup (₹0/kg)' },
                      { value: 'DISPOSAL_FEE', label: 'Disposal fee (₹/kg)' },
                    ]}
                  />
                  <div>
                    <label className="text-[11px] font-medium text-[#737373]">
                      Custom price (₹/kg)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      disabled={offerModel === 'FREE_SUPPLY'}
                      value={offerModel === 'FREE_SUPPLY' ? '0' : offerPrice}
                      onChange={(e) => setOfferPrice(e.target.value)}
                      placeholder="INR/kg"
                      className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 font-mono-tabular text-[13px] disabled:bg-[#f4f4f5] disabled:text-[#737373]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#737373]">Quantity (kg)</label>
                    <input
                      type="number"
                      min="1"
                      value={offerQty}
                      onChange={(e) => setOfferQty(e.target.value)}
                      placeholder="Qty kg"
                      className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 font-mono-tabular text-[13px]"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <button
                      type="button"
                      disabled={!myProfile?.profile.id || sendOffer.isPending}
                      onClick={() => sendOffer.mutate(s)}
                      className="h-9 flex-1 rounded-lg bg-[#2f5d3a] text-[13px] font-medium text-white hover:bg-[#254b2e] disabled:opacity-60"
                    >
                      {sendOffer.isPending ? 'Sending...' : 'Send offer'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfferListingId(null)}
                      className="h-9 rounded-lg border border-black/10 bg-white px-3 text-[13px] text-[#525252] hover:bg-[#f4f4f5]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 font-mono-tabular text-[12px] text-[#525252]">
                  Estimated batch value: ₹
                  {(
                    (offerModel === 'FREE_SUPPLY' ? 0 : Number(offerPrice) || 0) *
                    (Number(offerQty) || 0)
                  ).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </PlantShell>
  );
}

export function PlantOffersAgreementsPage(props?: { tab?: 'offers' | 'agreements' }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'pending' | 'orders'>(() =>
    searchParams.get('tab') === 'orders' || props?.tab === 'agreements' ? 'orders' : 'pending',
  );

  const { data: offers = [] } = useQuery({
    queryKey: ['offers'],
    queryFn: () => apiFetch<OfferSummary[]>('/offers'),
  });

  const { data: contracts = [] } = useQuery({
    queryKey: ['contracts'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          contractNumber: string;
          supplierName: string;
          categoryName: string;
          quantityKg: number;
          commercialModel: string;
          pricePerKgInr: number;
          collectionMethod: string;
          status: string;
        }>
      >('/contracts'),
  });

  const { data: collections = [] } = useQuery({
    queryKey: ['collections'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          contractId: string;
          contractNumber: string;
          scheduledDate: string;
          declaredKg: number;
          acceptedKg: number | null;
          status: string;
        }>
      >('/collections'),
  });

  const schedulePickup = useMutation({
    mutationFn: (c: { id: string; quantityKg: number; collectionMethod: string }) =>
      apiFetch('/collections', {
        method: 'POST',
        body: JSON.stringify({
          contractId: c.id,
          scheduledDate: new Date(Date.now() + 86400000).toISOString(),
          declaredKg: c.quantityKg,
          collectionMethod: c.collectionMethod,
          assignedPartyName: 'Plant Fleet Pickup',
        }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collections'] }),
  });

  const collectionsByContract = new Map<string, (typeof collections)[number]>();
  for (const col of collections) {
    const key = col.contractId || col.contractNumber;
    if (!collectionsByContract.has(key)) collectionsByContract.set(key, col);
  }

  const openOffers = offers.filter((o) => o.status === 'PENDING' || o.status === 'COUNTERED');

  return (
    <PlantShell title="Orders">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/[0.08] bg-white p-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`group inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-medium transition-ui ${
              activeTab === 'pending'
                ? 'bg-[#2f5d3a] text-white'
                : 'text-[#525252] hover:bg-[#f4f4f5]'
            }`}
          >
            <Clock
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                activeTab === 'pending' ? 'animate-icon-pop' : 'group-hover:scale-105'
              }`}
              fill={activeTab === 'pending' ? 'currentColor' : 'none'}
              fillOpacity={activeTab === 'pending' ? 0.25 : 0}
              strokeWidth={activeTab === 'pending' ? 2 : 1.5}
            />
            Pending requests ({openOffers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`group inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-medium transition-ui ${
              activeTab === 'orders'
                ? 'bg-[#2f5d3a] text-white'
                : 'text-[#525252] hover:bg-[#f4f4f5]'
            }`}
          >
            <Handshake
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                activeTab === 'orders' ? 'animate-icon-pop' : 'group-hover:scale-105'
              }`}
              fill={activeTab === 'orders' ? 'currentColor' : 'none'}
              fillOpacity={activeTab === 'orders' ? 0.25 : 0}
              strokeWidth={activeTab === 'orders' ? 2 : 1.5}
            />
            Active orders ({contracts.length})
          </button>
        </div>
        <Link
          to="/plant/collections"
          className="px-2 text-[12px] font-medium text-[#2f5d3a] hover:underline"
        >
          Go to Incoming &amp; Weight Check →
        </Link>
      </div>

      {activeTab === 'pending' ? (
        <div key="pending" className="animate-tab-panel space-y-3">
          {openOffers.map((o) => (
            <OfferThreadCard
              key={o.id}
              offer={o}
              currentOrgId={user?.organizationId}
              counterpartyLabel={o.supplierName ?? ''}
            />
          ))}
          {openOffers.length === 0 && (
            <div className="rounded-xl border border-black/[0.08] bg-white p-6 text-center text-[13px] text-[#737373]">
              No pending requests. Reach out to providers under Find Waste Providers.
            </div>
          )}
        </div>
      ) : (
        <div key="orders" className="animate-tab-panel space-y-3">
          {contracts.map((c) => {
            const bookedCol =
              collectionsByContract.get(c.id) ?? collectionsByContract.get(c.contractNumber);
            return (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-white p-5"
              >
                <div>
                  <div className="font-mono-tabular text-[12px] text-[#737373]">
                    {c.contractNumber} · {c.categoryName}
                  </div>
                  <div className="mt-1 text-[16px] font-medium text-[#171717]">
                    {c.supplierName}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono-tabular text-[13px]">
                    {c.quantityKg.toLocaleString('en-IN')} kg ·{' '}
                    {PLANT_PRICING_LABELS[c.commercialModel] ?? c.commercialModel} · ₹
                    {c.pricePerKgInr}/kg
                  </span>
                  {bookedCol ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#2f5d3a]/25 bg-[#edf4ef] px-2.5 py-1 font-mono-tabular text-[12px] text-[#1e4027]">
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {PLANT_STATUS_LABELS[bookedCol.status] ?? bookedCol.status}
                      </span>
                      <Link
                        to={
                          bookedCol.status === 'INSPECTED'
                            ? `/plant/collections?tab=completed&collectionId=${bookedCol.id}`
                            : `/plant/collections?collectionId=${bookedCol.id}`
                        }
                        className="inline-flex h-8 items-center rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white hover:bg-[#254b2e]"
                      >
                        {bookedCol.status === 'INSPECTED'
                          ? 'View weight check →'
                          : 'Log arrival weight →'}
                      </Link>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={schedulePickup.isPending}
                      onClick={() => schedulePickup.mutate(c)}
                      className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white hover:bg-[#254b2e]"
                    >
                      Schedule incoming pickup
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {contracts.length === 0 && (
            <div className="rounded-xl border border-black/[0.08] bg-white p-6 text-center text-[13px] text-[#737373]">
              No active supply orders yet.
            </div>
          )}
        </div>
      )}
    </PlantShell>
  );
}

export function PlantDeliveriesInspectionPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const { data: collections = [] } = useQuery({
    queryKey: ['collections'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          contractId: string;
          contractNumber: string;
          orderNumber: string;
          supplierName: string;
          categoryName: string;
          declaredKg: number;
          pickupKg: number | null;
          receivingKg: number | null;
          acceptedKg: number | null;
          rejectedKg: number | null;
          physicalDiscrepancyKg: number | null;
          status: string;
        }>
      >('/collections'),
  });

  const { data: contracts = [] } = useQuery({
    queryKey: ['contracts'],
    queryFn: () =>
      apiFetch<Array<{ id: string; contractNumber: string; status: string }>>('/contracts'),
  });

  const [activeId, setActiveId] = useState<string | null>(
    () => searchParams.get('collectionId') ?? null,
  );
  const [receivingKg, setReceivingKg] = useState('980');
  const [acceptedKg, setAcceptedKg] = useState('900');
  const [rejectedKg, setRejectedKg] = useState('80');
  const [reason, setReason] = useState('');
  const [slipRef, setSlipRef] = useState('WB-2026-01');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const inspectMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/collections/${id}/inspect`, {
        method: 'POST',
        body: JSON.stringify({
          receivingKg: Number(receivingKg),
          acceptedKg: Number(acceptedKg),
          rejectedKg: Number(rejectedKg),
          rejectionReason: reason || undefined,
          weighbridgeSlipRef: slipRef || undefined,
        }),
      }),
    onSuccess: () => {
      setActiveId(null);
      setErrMsg(null);
      qc.invalidateQueries({ queryKey: ['collections'] });
      qc.invalidateQueries({ queryKey: ['plant-inventory'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
    },
    onError: (err) => setErrMsg((err as Error).message),
  });

  const pendingChecks = collections.filter((c) => c.status !== 'INSPECTED' && c.status !== 'CANCELLED');
  const completedChecks = collections.filter((c) => c.status === 'INSPECTED');
  const [checkTab, setCheckTab] = useState<'pending' | 'completed'>(() =>
    searchParams.get('tab') === 'completed' ? 'completed' : 'pending',
  );
  const visibleChecks = checkTab === 'pending' ? pendingChecks : completedChecks;
  const scheduledContractIds = new Set(collections.map((c) => c.contractId));
  const unscheduledOrdersCount = contracts.filter(
    (c) => c.status === 'ACTIVE' && !scheduledContractIds.has(c.id),
  ).length;

  const renderCollectionCard = (c: (typeof collections)[number]) => (
    <div key={c.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono-tabular text-[12px] text-[#737373]">
            {c.orderNumber} · {c.categoryName} · {c.declaredKg.toLocaleString('en-IN')} kg estimated
          </div>
          <div className="mt-1 text-[16px] font-medium text-[#171717]">{c.supplierName}</div>
        </div>
        <span className="rounded border border-black/10 bg-[#fafafa] px-2.5 py-0.5 font-mono-tabular text-[12px] text-[#1e4027]">
          {PLANT_STATUS_LABELS[c.status] ?? c.status}
        </span>
      </div>

      {c.status === 'INSPECTED' && c.receivingKg !== null ? (
        <div className="mt-4">
          <ReconciliationLedger
            declaredKg={c.declaredKg}
            pickupKg={c.pickupKg}
            receivingKg={c.receivingKg}
            acceptedKg={c.acceptedKg ?? 0}
            rejectedKg={c.rejectedKg ?? 0}
            physicalDiscrepancyKg={c.physicalDiscrepancyKg ?? 0}
          />
        </div>
      ) : activeId === c.id ? (
        <div className="mt-4 space-y-3 border-t border-black/[0.06] pt-4">
          {errMsg && (
            <div className="rounded-lg border border-[#dc2626]/25 bg-[#fef2f2] p-2.5 text-[12px] text-[#dc2626]">
              {errMsg}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] text-[#737373]">Arrived kg</label>
              <input
                type="number"
                value={receivingKg}
                onChange={(e) => setReceivingKg(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#737373]">Accepted kg</label>
              <input
                type="number"
                value={acceptedKg}
                onChange={(e) => setAcceptedKg(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#737373]">Rejected kg</label>
              <input
                type="number"
                value={rejectedKg}
                onChange={(e) => setRejectedKg(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#737373]">Weight slip #</label>
              <input
                value={slipRef}
                onChange={(e) => setSlipRef(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
              />
            </div>
          </div>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Quality or rejection note (required if rejected > 0)"
            className="h-9 w-full rounded-lg border border-black/12 px-3 text-[13px]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => inspectMutation.mutate(c.id)}
              className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white"
            >
              Save weight check
            </button>
            <button
              type="button"
              onClick={() => setActiveId(null)}
              className="h-9 rounded-lg border border-black/10 px-3 text-[13px]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setReceivingKg(String(c.pickupKg ?? c.declaredKg));
              setAcceptedKg(String(c.pickupKg ?? c.declaredKg));
              setRejectedKg('0');
              setActiveId(c.id);
            }}
            className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white hover:bg-[#254b2e]"
          >
            Log arrival weight &amp; check
          </button>
        </div>
      )}
    </div>
  );

  return (
    <PlantShell title="Incoming pickups & weight check">
      <div className="space-y-5">
        {unscheduledOrdersCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2f5d3a]/20 bg-[#edf4ef]/70 px-4 py-3 text-[13px] text-[#1e4027]">
            <span>
              {unscheduledOrdersCount} active{' '}
              {unscheduledOrdersCount === 1 ? 'order needs' : 'orders need'} an incoming pickup scheduled before arrival weight check.
            </span>
            <Link
              to="/plant/offers?tab=orders"
              className="rounded-lg bg-[#2f5d3a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#254b2e]"
            >
              Schedule in Orders →
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-black/[0.08] bg-white p-1">
          <button
            type="button"
            onClick={() => setCheckTab('pending')}
            className={`group inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-[13px] font-medium transition-ui ${
              checkTab === 'pending'
                ? 'bg-[#2f5d3a] text-white'
                : 'text-[#525252] hover:text-[#171717]'
            }`}
          >
            <Truck
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                checkTab === 'pending' ? 'animate-icon-pop' : 'group-hover:scale-105'
              }`}
              fill={checkTab === 'pending' ? 'currentColor' : 'none'}
              fillOpacity={checkTab === 'pending' ? 0.25 : 0}
              strokeWidth={checkTab === 'pending' ? 2 : 1.5}
            />
            Awaiting arrival &amp; weight check ({pendingChecks.length})
          </button>
          <button
            type="button"
            onClick={() => setCheckTab('completed')}
            className={`group inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-[13px] font-medium transition-ui ${
              checkTab === 'completed'
                ? 'bg-[#2f5d3a] text-white'
                : 'text-[#525252] hover:text-[#171717]'
            }`}
          >
            <CheckCircle2
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                checkTab === 'completed' ? 'animate-icon-pop' : 'group-hover:scale-105'
              }`}
              fill={checkTab === 'completed' ? 'currentColor' : 'none'}
              fillOpacity={checkTab === 'completed' ? 0.25 : 0}
              strokeWidth={checkTab === 'completed' ? 2 : 1.5}
            />
            Checked &amp; accepted loads ({completedChecks.length})
          </button>
          </div>
          <Link
            to="/plant/offers?tab=orders"
            className="text-[12px] font-medium text-[#2f5d3a] hover:underline"
          >
            Back to Orders →
          </Link>
        </div>

        <div key={checkTab} className="animate-tab-panel space-y-3">
          {visibleChecks.map(renderCollectionCard)}
          {visibleChecks.length === 0 && (
            <div className="rounded-xl border border-black/[0.08] bg-white p-8 text-center text-[13px] text-[#737373]">
              {checkTab === 'pending'
                ? 'No incoming trucks awaiting weight check right now.'
                : 'No checked & accepted loads yet.'}
            </div>
          )}
        </div>
      </div>
    </PlantShell>
  );
}

export function PlantInventoryFinancePage({ mode }: { mode: 'inventory' | 'finance' }) {
  const qc = useQueryClient();
  const { data: inventory = [] } = useQuery({
    queryKey: ['plant-inventory'],
    enabled: mode === 'inventory',
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          categoryName: string;
          quantityDeltaKg: number;
          entryType: string;
          recordedAt: string;
          weighbridgeSlipRef: string | null;
        }>
      >('/plants/me/inventory'),
  });

  const { data: txns = [] } = useQuery({
    queryKey: ['transactions'],
    enabled: mode === 'finance',
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          transactionNumber: string;
          supplierName: string;
          acceptedKg: number;
          netSupplierAmountInr: number;
          paymentStatus: string;
        }>
      >('/transactions'),
  });

  const payMutation = useMutation({
    mutationFn: (t: { id: string; netSupplierAmountInr: number }) =>
      apiFetch(`/transactions/${t.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          paidAmountInr: Math.abs(t.netSupplierAmountInr),
          paymentReference: `UTR-${Date.now()}`,
          paymentMethod: 'NEFT',
        }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['transactions'] }),
  });

  return (
    <PlantShell title={mode === 'inventory' ? 'Intake log' : 'Payments'}>
      {mode === 'inventory' ? (
        <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-black/[0.08] bg-[#fafafa] text-[#737373]">
              <tr>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">Waste category</th>
                <th className="px-4 py-3 font-medium">Weight slip #</th>
                <th className="px-4 py-3 text-right font-medium">Accepted kg</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {inventory.map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-3 font-mono-tabular text-[12px]">
                    {new Date(i.recordedAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3">{i.categoryName}</td>
                  <td className="px-4 py-3 font-mono-tabular">{i.weighbridgeSlipRef ?? '—'}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-medium text-[#2f5d3a]">
                    +{i.quantityDeltaKg.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-black/[0.08] bg-[#fafafa] text-[#737373]">
              <tr>
                <th className="px-4 py-3 font-medium">Transaction</th>
                <th className="px-4 py-3 font-medium">Waste provider</th>
                <th className="px-4 py-3 text-right font-medium">Accepted kg</th>
                <th className="px-4 py-3 text-right font-medium">Amount due (₹)</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {txns.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-mono-tabular">{t.transactionNumber}</td>
                  <td className="px-4 py-3">{t.supplierName}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">{t.acceptedKg}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">
                    ₹{t.netSupplierAmountInr.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[12px]">
                    {t.paymentStatus === 'SETTLED'
                      ? 'Paid'
                      : t.paymentStatus === 'PENDING'
                        ? 'Pending payment'
                        : t.paymentStatus}
                  </td>
                  <td className="px-4 py-3">
                    {t.paymentStatus === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => payMutation.mutate(t)}
                        className="rounded-lg bg-[#2f5d3a] px-3 py-1 text-[12px] font-medium text-white"
                      >
                        Mark paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PlantShell>
  );
}
