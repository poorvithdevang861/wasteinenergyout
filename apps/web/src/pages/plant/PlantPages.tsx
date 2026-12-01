import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Boxes,
  ClipboardCheck,
  ClipboardList,
  Factory,
  Handshake,
  LayoutDashboard,
  ReceiptIndianRupee,
  Scale,
  Search,
  Truck,
} from 'lucide-react';
import { AppShell, type NavGroup } from '../../components/AppShell';
import { ReconciliationLedger } from '../../components/ReconciliationLedger';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../lib/auth';

const PLANT_NAV: NavGroup[] = [
  {
    label: 'Procurement',
    items: [
      { to: '/plant', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/plant/profile', label: 'Plant Profile', icon: Factory },
      { to: '/plant/requirements', label: 'Procurement Reqs', icon: ClipboardList },
      { to: '/plant/suppliers', label: 'Find Suppliers', icon: Search },
      { to: '/plant/offers', label: 'Offers', icon: Handshake },
    ],
  },
  {
    label: 'Receiving & finance',
    items: [
      { to: '/plant/agreements', label: 'Agreements', icon: ClipboardCheck },
      { to: '/plant/collections', label: 'Incoming Collections', icon: Truck },
      { to: '/plant/deliveries', label: 'Quality Inspection', icon: Scale },
      { to: '/plant/inventory', label: 'Inventory Ledger', icon: Boxes },
      { to: '/plant/finance', label: 'Financial Records', icon: ReceiptIndianRupee },
    ],
  },
];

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
    queryFn: () =>
      apiFetch<{
        activeRequirements: number;
        activeSuppliers: number;
        pendingOffers: number;
        upcomingDeliveries: number;
        acceptedInventoryKg: number;
        pendingPayablesInr: number;
      }>('/plants/me/overview'),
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

      <div className="mt-6 grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-8">
          <h2 className="text-[15px] font-medium text-[#171717]">Append-only feedstock intake</h2>
          <div className="mt-4 divide-y divide-black/[0.06] text-[13px]">
            {inventory.slice(0, 6).map((row) => (
              <div key={row.id} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium text-[#171717]">{row.categoryName}</div>
                  <div className="font-mono-tabular text-[12px] text-[#737373]">
                    {row.weighbridgeSlipRef ?? 'Receiving weighment'} ·{' '}
                    {new Date(row.recordedAt).toLocaleDateString('en-IN')}
                  </div>
                </div>
                <div className="font-mono-tabular font-medium text-[#2f5d3a]">
                  +{row.quantityDeltaKg.toLocaleString('en-IN')} kg
                </div>
              </div>
            ))}
            {inventory.length === 0 && (
              <div className="py-6 text-[#737373]">No accepted feedstock recorded yet.</div>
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

  const [radiusKm, setRadiusKm] = useState('');
  const [catId, setCatId] = useState('');
  const [minBatch, setMinBatch] = useState('150');
  const [segReq, setSegReq] = useState('Covered bins, zero plastic/glass');

  const updateRadius = useMutation({
    mutationFn: () =>
      apiFetch('/plants/me/profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...data!.profile,
          serviceRadiusKm: Number(radiusKm || data!.profile.serviceRadiusKm),
          supportedCollectionMethods: ['PLANT_PICKUP', 'SUPPLIER_DELIVERY', 'THIRD_PARTY_LOGISTICS'],
          commercialModelsSupported: ['PAID_SUPPLY', 'FREE_SUPPLY', 'DISPOSAL_FEE'],
        }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plant-profile'] }),
  });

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
              maxContaminationPct: 4,
              segregationRequired: segReq,
            },
          ],
        }),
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
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="text-[13px] text-[#525252]">Service radius (km):</label>
            <input
              type="number"
              value={radiusKm || String(data.profile.serviceRadiusKm)}
              onChange={(e) => setRadiusKm(e.target.value)}
              className="h-9 w-28 rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
            />
            <button
              type="button"
              onClick={() => updateRadius.mutate()}
              className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white"
            >
              Update radius
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 rounded-xl border border-black/[0.08] bg-white p-5">
        <h3 className="text-[15px] font-medium text-[#171717]">Accepted feedstock categories</h3>
        <div className="mt-3 divide-y divide-black/[0.06] text-[13px]">
          {data?.acceptance.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between py-3">
              <div>
                <div className="font-medium text-[#171717]">{a.categoryName}</div>
                <div className="text-[#525252]">{a.segregationRequired}</div>
              </div>
              <div className="font-mono-tabular text-[12px] text-[#737373]">
                Min {a.minBatchKg} kg · Max {a.maxContaminationPct}% contamination
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-3 border-t border-black/[0.08] pt-4 sm:grid-cols-4">
          <select
            value={catId || categories[0]?.id || ''}
            onChange={(e) => setCatId(e.target.value)}
            className="h-9 rounded-lg border border-black/12 bg-white px-2 text-[13px]"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={minBatch}
            onChange={(e) => setMinBatch(e.target.value)}
            placeholder="Min batch kg"
            className="h-9 rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
          />
          <input
            value={segReq}
            onChange={(e) => setSegReq(e.target.value)}
            placeholder="Segregation rule"
            className="h-9 rounded-lg border border-black/12 px-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={() => addAcceptance.mutate()}
            className="h-9 rounded-lg bg-[#171717] text-[13px] font-medium text-white"
          >
            Save acceptance rule
          </button>
        </div>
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
        <h2 className="text-[16px] font-medium text-[#171717]">Publish feedstock requirement</h2>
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
          <select
            value={form.categoryId || categories[0]?.id || ''}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            className="h-9 rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={form.commercialModel}
            onChange={(e) => setForm({ ...form, commercialModel: e.target.value })}
            className="h-9 rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
          >
            <option value="PAID_SUPPLY">PAID_SUPPLY</option>
            <option value="FREE_SUPPLY">FREE_SUPPLY</option>
            <option value="DISPOSAL_FEE">DISPOSAL_FEE</option>
          </select>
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
    queryFn: () => apiFetch<{ profile: { id: string } }>('/plants/me/profile'),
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

  const [sentFor, setSentFor] = useState<string | null>(null);

  const sendOffer = useMutation({
    mutationFn: (s: { listingId: string; quantityKg: number }) =>
      apiFetch('/offers', {
        method: 'POST',
        body: JSON.stringify({
          listingId: s.listingId,
          plantId: myProfile!.profile.id,
          quantityKg: s.quantityKg,
          frequency: 'DAILY',
          commercialModel: 'PAID_SUPPLY',
          pricePerKgInr: 1.5,
          collectionMethod: 'PLANT_PICKUP',
          transportFeeInr: 0,
          transportPaidBy: 'PLANT',
          contractDurationDays: 30,
          quantityTolerancePct: 10,
          qualityRequirements: 'Source-segregated organic feedstock',
          cancellationConditions: '48 hours prior notice',
          validHours: 72,
        }),
      }),
    onSuccess: (_d, vars) => {
      setSentFor(vars.listingId);
      qc.invalidateQueries({ queryKey: ['offers'] });
    },
  });

  return (
    <PlantShell title="Discover suppliers">
      <div className="space-y-3">
        {suppliers.map((s) => (
          <div key={s.listingId} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  {s.supplierName} · {s.locality}, {s.city} · {s.distanceKm.toFixed(1)} km away
                </div>
                <div className="mt-1 text-[16px] font-medium text-[#171717]">{s.title}</div>
                <div className="mt-1 font-mono-tabular text-[12px] text-[#525252]">
                  {s.categoryName} · {s.quantityKg.toLocaleString('en-IN')} kg · {s.commercialPreference}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded border border-black/10 bg-[#fafafa] px-2 py-0.5 font-mono-tabular text-[11px]">
                  {s.verificationStatus}
                </span>
                <button
                  type="button"
                  disabled={!myProfile?.profile.id || sentFor === s.listingId}
                  onClick={() => sendOffer.mutate(s)}
                  className="h-9 rounded-lg bg-[#2f5d3a] px-3.5 text-[13px] font-medium text-white disabled:opacity-60"
                >
                  {sentFor === s.listingId ? 'Offer sent' : 'Send offer'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </PlantShell>
  );
}

export function PlantOffersAgreementsPage({ tab }: { tab: 'offers' | 'agreements' }) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: offers = [] } = useQuery({
    queryKey: ['offers'],
    enabled: tab === 'offers',
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          listingTitle: string;
          supplierName: string;
          initiatedByOrgId: string;
          version: number;
          quantityKg: number;
          commercialModel: string;
          pricePerKgInr: number;
          status: string;
        }>
      >('/offers'),
  });

  const { data: contracts = [] } = useQuery({
    queryKey: ['contracts'],
    enabled: tab === 'agreements',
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

  const acceptOffer = useMutation({
    mutationFn: (id: string) => apiFetch(`/offers/${id}/accept`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['offers'] });
      qc.invalidateQueries({ queryKey: ['contracts'] });
    },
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

  return (
    <PlantShell title={tab === 'offers' ? 'Procurement offers' : 'Supply agreements'}>
      {tab === 'offers' ? (
        <div className="space-y-3">
          {offers.map((o) => (
            <div key={o.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-mono-tabular text-[12px] text-[#737373]">
                    {o.supplierName} · v{o.version} · {o.commercialModel}
                  </div>
                  <div className="mt-1 text-[15px] font-medium text-[#171717]">{o.listingTitle}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-[13px]">
                    {o.quantityKg} kg · ₹{o.pricePerKgInr}/kg
                  </span>
                  <span className="rounded border border-black/10 px-2 py-0.5 font-mono-tabular text-[11px]">
                    {o.status}
                  </span>
                  {o.status === 'PENDING' && o.initiatedByOrgId !== user?.organizationId && (
                    <button
                      type="button"
                      onClick={() => acceptOffer.mutate(o.id)}
                      className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white"
                    >
                      Accept
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {contracts.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-white p-5">
              <div>
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  {c.contractNumber} · {c.categoryName}
                </div>
                <div className="mt-1 text-[16px] font-medium text-[#171717]">{c.supplierName}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono-tabular text-[13px]">
                  {c.quantityKg} kg · {c.commercialModel} · ₹{c.pricePerKgInr}/kg
                </span>
                <button
                  type="button"
                  onClick={() => schedulePickup.mutate(c)}
                  className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white"
                >
                  Schedule incoming collection
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PlantShell>
  );
}

export function PlantDeliveriesInspectionPage() {
  const qc = useQueryClient();
  const { data: collections = [] } = useQuery({
    queryKey: ['collections'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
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

  const [activeId, setActiveId] = useState<string | null>(null);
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

  return (
    <PlantShell title="Incoming deliveries & quality inspection">
      <div className="space-y-4">
        {collections.map((c) => (
          <div key={c.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  {c.orderNumber} · {c.categoryName} · Declared {c.declaredKg} kg
                </div>
                <div className="mt-1 text-[16px] font-medium text-[#171717]">{c.supplierName}</div>
              </div>
              <span className="rounded border border-black/10 px-2.5 py-0.5 font-mono-tabular text-[12px]">
                {c.status}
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
                    <label className="block text-[11px] text-[#737373]">Receiving kg</label>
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
                    <label className="block text-[11px] text-[#737373]">Weighbridge slip</label>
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
                  placeholder="Rejection reason / quality notes (required if rejected > 0)"
                  className="h-9 w-full rounded-lg border border-black/12 px-3 text-[13px]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => inspectMutation.mutate(c.id)}
                    className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white"
                  >
                    Finalize immutable inspection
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
                  className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white"
                >
                  Record receiving &amp; inspect
                </button>
              </div>
            )}
          </div>
        ))}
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
    <PlantShell title={mode === 'inventory' ? 'Append-only feedstock inventory' : 'Plant financial records'}>
      {mode === 'inventory' ? (
        <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-black/[0.08] bg-[#fafafa] text-[#737373]">
              <tr>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Weighbridge slip</th>
                <th className="px-4 py-3 text-right font-medium">Accepted delta (kg)</th>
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
                <th className="px-4 py-3 font-medium">Supplier</th>
                <th className="px-4 py-3 text-right font-medium">Accepted kg</th>
                <th className="px-4 py-3 text-right font-medium">Net payable (₹)</th>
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
                  <td className="px-4 py-3 font-mono-tabular text-[12px]">{t.paymentStatus}</td>
                  <td className="px-4 py-3">
                    {t.paymentStatus === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => payMutation.mutate(t)}
                        className="rounded-lg bg-[#2f5d3a] px-3 py-1 text-[12px] font-medium text-white"
                      >
                        Mark settled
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
