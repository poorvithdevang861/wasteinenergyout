import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  ClipboardCheck,
  FileText,
  Handshake,
  HelpCircle,
  LayoutDashboard,
  MapPin,
  Package,
  Plus,
  ReceiptIndianRupee,
  Repeat,
  Settings,
  Share2,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { AppShell, type NavGroup } from '../../components/AppShell';
import { ReconciliationLedger } from '../../components/ReconciliationLedger';
import { VerificationStrip } from '../../components/VerificationStrip';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../lib/auth';

const SUPPLIER_NAV: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/supplier', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/supplier/waste-profile', label: 'My Waste', icon: Package },
      { to: '/supplier/listings', label: 'My Listings', icon: FileText },
      { to: '/supplier/plants', label: 'Find Biogas Plants', icon: MapPin },
    ],
  },
  {
    label: 'Supply chain',
    items: [
      { to: '/supplier/offers', label: 'Offers', icon: Handshake },
      { to: '/supplier/agreements', label: 'Agreements', icon: ClipboardCheck },
      { to: '/supplier/collections', label: 'Collections', icon: Truck },
      { to: '/supplier/transactions', label: 'Transactions', icon: ReceiptIndianRupee },
    ],
  },
  {
    label: 'Organization',
    items: [
      { to: '/supplier/verification', label: 'Trust & Verification', icon: ShieldCheck },
      { to: '/supplier/referrals', label: 'Referrals', icon: Share2 },
      { to: '/supplier/support', label: 'Support & Disputes', icon: HelpCircle },
      { to: '/supplier/settings', label: 'Business Settings', icon: Settings },
    ],
  },
];

const PUNE_LOCALITIES: Record<string, [number, number]> = {
  Wakad: [18.5987, 73.761],
  Hinjewadi: [18.5913, 73.7389],
  Bhosari: [18.6298, 73.8475],
  Chakan: [18.7606, 73.8636],
  'Market Yard, Gultekdi': [18.4896, 73.8698],
  Kothrud: [18.5074, 73.8077],
  Hadapsar: [18.5089, 73.9259],
  Talegaon: [18.7376, 73.6758],
};

function SupplierShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <AppShell title={title} groups={SUPPLIER_NAV}>
      {children}
    </AppShell>
  );
}

export function SupplierOverviewPage() {
  const { data: overview } = useQuery({
    queryKey: ['supplier-overview'],
    queryFn: () =>
      apiFetch<{
        activeListings: number;
        availableQuantityKg: number;
        openOffers: number;
        activeAgreements: number;
        upcomingCollections: number;
        recentlyAcceptedKg: number;
        pendingSettlementInr: number;
      }>('/supplier/overview'),
  });

  const { data: collections = [] } = useQuery({
    queryKey: ['collections'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          orderNumber: string;
          plantName: string;
          categoryName: string;
          scheduledDate: string;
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

  const stats = [
    { label: 'Active listings', value: String(overview?.activeListings ?? 0), sub: 'Published batches' },
    {
      label: 'Available feedstock',
      value: `${(overview?.availableQuantityKg ?? 0).toLocaleString('en-IN')} kg`,
      sub: 'Open listing volume',
    },
    { label: 'Open offers', value: String(overview?.openOffers ?? 0), sub: `${overview?.activeAgreements ?? 0} active agreements` },
    {
      label: 'Accepted feedstock',
      value: `${(overview?.recentlyAcceptedKg ?? 0).toLocaleString('en-IN')} kg`,
      sub: `₹${(overview?.pendingSettlementInr ?? 0).toLocaleString('en-IN')} pending settlement`,
    },
  ];

  const inspected = collections.filter((c) => c.status === 'INSPECTED').slice(0, 6);

  return (
    <SupplierShell title="Supplier overview">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-medium text-[#171717]">Supply operations</h2>
          <p className="text-[13px] text-[#737373]">
            Manage listings, discover verified plants, and verify weighed deliveries.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/supplier/listings"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2f5d3a] px-3.5 text-[13px] font-medium text-white transition-ui hover:bg-[#254b2e]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Add Waste Listing
          </Link>
          <Link
            to="/supplier/plants"
            className="inline-flex h-9 items-center rounded-lg border border-black/[0.1] bg-white px-3.5 text-[13px] font-medium text-[#171717] transition-ui hover:bg-[#f4f4f5]"
          >
            Find a Plant
          </Link>
        </div>
      </div>

      {/* Stat cards: numbers only */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="text-[13px] text-[#737373]">{s.label}</div>
            <div className="mt-2 font-mono-tabular text-[28px] font-medium leading-none text-[#171717]">
              {s.value}
            </div>
            <div className="mt-2 text-[12px] text-[#737373]">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Primary chart + narrower upcoming list */}
      <div className="mt-6 grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-8">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-medium text-[#171717]">Collection weight reconciliation</h3>
              <p className="text-[12px] text-[#737373]">Declared vs. accepted kilograms across recent inspected collections</p>
            </div>
            <span className="font-mono-tabular text-[12px] text-[#737373]">
              {overview?.upcomingCollections ?? 0} upcoming pickups
            </span>
          </div>

          {inspected.length === 0 ? (
            <div className="mt-8 rounded-lg border border-dashed border-black/10 p-8 text-center text-[13px] text-[#737373]">
              No inspected deliveries recorded yet. Schedule a pickup from an active agreement to see weight reconciliation.
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {inspected.map((c) => {
                const pct = Math.min(100, Math.round(((c.acceptedKg ?? 0) / Math.max(c.declaredKg, 1)) * 100));
                return (
                  <div key={c.id}>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#171717]">
                        <span className="font-mono-tabular text-[#737373] mr-2">{c.orderNumber}</span>
                        {c.plantName}
                      </span>
                      <span className="font-mono-tabular text-[#525252]">
                        {(c.acceptedKg ?? 0).toLocaleString('en-IN')} / {c.declaredKg.toLocaleString('en-IN')} kg ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded bg-black/[0.06]">
                      <div className="h-full bg-[#2f5d3a]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-4">
          <h3 className="text-[15px] font-medium text-[#171717]">Recent collections</h3>
          <div className="mt-4 divide-y divide-black/[0.06]">
            {collections.slice(0, 5).map((c) => (
              <div key={c.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-[12px] text-[#737373]">{c.orderNumber}</span>
                  <span className="rounded border border-black/10 bg-[#fafafa] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[#525252]">
                    {c.status}
                  </span>
                </div>
                <div className="mt-1 text-[13px] font-medium text-[#171717]">{c.plantName}</div>
                <div className="mt-0.5 font-mono-tabular text-[12px] text-[#737373]">
                  {c.declaredKg.toLocaleString('en-IN')} kg declared · {c.categoryName}
                </div>
              </div>
            ))}
            {collections.length === 0 && (
              <div className="py-6 text-[13px] text-[#737373]">No collection orders yet.</div>
            )}
          </div>
        </div>
      </div>
    </SupplierShell>
  );
}

export function SupplierWasteProfilePage() {
  const qc = useQueryClient();
  const { data: categories = [] } = useQuery({
    queryKey: ['feedstock-categories'],
    queryFn: () => apiFetch<Array<{ id: string; name: string }>>('/feedstock-categories', { skipAuth: true }),
  });
  const { data: profiles = [] } = useQuery({
    queryKey: ['waste-profiles'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          categoryName: string;
          subcategory: string | null;
          typicalQuantityKg: number;
          frequency: string;
          locality: string;
          city: string;
          storageConditions: string;
          segregationPractices: string;
          knownContamination: string;
          collectionAvailability: string;
        }>
      >('/supplier/waste-profiles'),
  });

  const [form, setForm] = useState({
    categoryId: '',
    subcategory: '',
    typicalQuantityKg: '300',
    frequency: 'DAILY',
    locality: 'Wakad',
    city: 'PCMC',
    storageConditions: 'Covered 120L HDPE bins',
    segregationPractices: 'Two-bin kitchen segregation',
    knownContamination: 'None declared',
    collectionAvailability: '07:00 - 11:00 IST daily',
  });

  const mutation = useMutation({
    mutationFn: () => {
      const coords = PUNE_LOCALITIES[form.locality] ?? [18.5987, 73.761];
      return apiFetch('/supplier/waste-profiles', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          categoryId: form.categoryId || categories[0]?.id,
          typicalQuantityKg: Number(form.typicalQuantityKg),
          latitude: coords[0],
          longitude: coords[1],
        }),
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['waste-profiles'] }),
  });

  return (
    <SupplierShell title="Waste generation profile">
      <div className="rounded-xl border border-black/[0.08] bg-white p-5">
        <h2 className="text-[16px] font-medium text-[#171717]">Typical waste generation</h2>
        <p className="mt-1 text-[13px] text-[#737373]">
          Your generation profile describes typical facility output (not necessarily immediately available for pickup). Publish active batches under My Listings.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Waste category</label>
            <select
              value={form.categoryId || categories[0]?.id || ''}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Typical quantity (kg)</label>
            <input
              type="number"
              required
              value={form.typicalQuantityKg}
              onChange={(e) => setForm({ ...form, typicalQuantityKg: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Frequency</label>
            <select
              value={form.frequency}
              onChange={(e) => setForm({ ...form, frequency: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
            >
              <option value="DAILY">Daily</option>
              <option value="TWICE_WEEKLY">Twice weekly</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Locality (Pune/PCMC)</label>
            <select
              value={form.locality}
              onChange={(e) => setForm({ ...form, locality: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
            >
              {Object.keys(PUNE_LOCALITIES).map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Storage conditions</label>
            <input
              required
              value={form.storageConditions}
              onChange={(e) => setForm({ ...form, storageConditions: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Segregation practices</label>
            <input
              required
              value={form.segregationPractices}
              onChange={(e) => setForm({ ...form, segregationPractices: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Known contamination</label>
            <input
              value={form.knownContamination}
              onChange={(e) => setForm({ ...form, knownContamination: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Collection availability</label>
            <input
              required
              value={form.collectionAvailability}
              onChange={(e) => setForm({ ...form, collectionAvailability: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 text-[13px]"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white hover:bg-[#254b2e]"
            >
              {mutation.isPending ? 'Saving...' : 'Save waste profile'}
            </button>
          </div>
        </form>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {profiles.map((p) => (
          <div key={p.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex items-center justify-between">
              <div className="text-[15px] font-medium text-[#171717]">{p.categoryName}</div>
              <span className="font-mono-tabular text-[13px] font-medium text-[#2f5d3a]">
                {p.typicalQuantityKg.toLocaleString('en-IN')} kg / {p.frequency.toLowerCase()}
              </span>
            </div>
            <div className="mt-3 space-y-1 text-[13px] text-[#525252]">
              <div>Location: {p.locality}, {p.city}</div>
              <div>Storage: {p.storageConditions}</div>
              <div>Segregation: {p.segregationPractices}</div>
              <div>Contamination: {p.knownContamination}</div>
              <div>Window: {p.collectionAvailability}</div>
            </div>
          </div>
        ))}
      </div>
    </SupplierShell>
  );
}

export function SupplierListingsPage() {
  const qc = useQueryClient();
  const { data: categories = [] } = useQuery({
    queryKey: ['feedstock-categories'],
    queryFn: () => apiFetch<Array<{ id: string; name: string }>>('/feedstock-categories', { skipAuth: true }),
  });
  const { data: listings = [] } = useQuery({
    queryKey: ['supplier-listings'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          title: string;
          categoryName: string;
          quantityKg: number;
          frequency: string;
          availableFrom: string;
          availableUntil: string;
          commercialPreference: string;
          expectedPricePerKgInr: number | null;
          collectionPreference: string;
          locality: string;
          status: string;
          images: Array<{ id: string; filename: string }>;
        }>
      >('/supplier/listings'),
  });

  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    title: '',
    categoryId: '',
    quantityKg: '250',
    frequency: 'DAILY',
    availableFrom: today,
    availableUntil: nextMonth,
    sourceDescription: 'Source-segregated kitchen organics ready at service gate',
    storageConditions: 'Covered 120L HDPE drums',
    knownContamination: 'None declared',
    commercialPreference: 'OPEN_TO_NEGOTIATION',
    expectedPricePerKgInr: '',
    collectionPreference: 'PLANT_PICKUP',
    locality: 'Wakad',
    city: 'PCMC',
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const coords = PUNE_LOCALITIES[form.locality] ?? [18.5987, 73.761];
      return apiFetch('/supplier/listings', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          categoryId: form.categoryId || categories[0]?.id,
          quantityKg: Number(form.quantityKg),
          expectedPricePerKgInr: form.expectedPricePerKgInr
            ? Number(form.expectedPricePerKgInr)
            : undefined,
          latitude: coords[0],
          longitude: coords[1],
        }),
      });
    },
    onSuccess: () => {
      setForm((f) => ({ ...f, title: '' }));
      qc.invalidateQueries({ queryKey: ['supplier-listings'] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/supplier/listings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['supplier-listings'] }),
  });

  const uploadImage = async (listingId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    await apiFetch(`/supplier/listings/${listingId}/images`, { method: 'POST', body: fd });
    qc.invalidateQueries({ queryKey: ['supplier-listings'] });
  };

  return (
    <SupplierShell title="My waste listings">
      <div className="rounded-xl border border-black/[0.08] bg-white p-5">
        <h2 className="text-[16px] font-medium text-[#171717]">Publish available feedstock</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="sm:col-span-2">
            <label className="block text-[12px] font-medium text-[#525252]">Listing title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Daily Segregated Hotel Kitchen Waste — Wakad"
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-3 text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Feedstock category</label>
            <select
              value={form.categoryId || categories[0]?.id || ''}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Quantity available (kg)</label>
            <input
              type="number"
              required
              value={form.quantityKg}
              onChange={(e) => setForm({ ...form, quantityKg: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-3 font-mono-tabular text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Commercial preference</label>
            <select
              value={form.commercialPreference}
              onChange={(e) => setForm({ ...form, commercialPreference: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
            >
              <option value="OPEN_TO_NEGOTIATION">Open to negotiation</option>
              <option value="PAID_SUPPLY">Paid supply (plant pays supplier)</option>
              <option value="FREE_SUPPLY">Free supply</option>
              <option value="DISPOSAL_FEE">Disposal fee (supplier pays plant)</option>
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Collection preference</label>
            <select
              value={form.collectionPreference}
              onChange={(e) => setForm({ ...form, collectionPreference: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
            >
              <option value="PLANT_PICKUP">Plant pickup</option>
              <option value="SUPPLIER_DELIVERY">Supplier delivery</option>
              <option value="THIRD_PARTY_LOGISTICS">Third-party logistics</option>
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Locality</label>
            <select
              value={form.locality}
              onChange={(e) => setForm({ ...form, locality: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
            >
              {Object.keys(PUNE_LOCALITIES).map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Source description</label>
            <input
              required
              value={form.sourceDescription}
              onChange={(e) => setForm({ ...form, sourceDescription: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-3 text-[13px]"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white hover:bg-[#254b2e]"
            >
              {createMutation.isPending ? 'Publishing...' : 'Publish listing'}
            </button>
          </div>
        </form>
      </div>

      <div className="mt-6 space-y-3">
        {listings.map((l) => (
          <div key={l.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  {l.categoryName} · {l.locality} · {l.frequency}
                </div>
                <div className="mt-1 text-[16px] font-medium text-[#171717]">{l.title}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded border border-black/10 bg-[#fafafa] px-2 py-0.5 font-mono-tabular text-[12px] text-[#171717]">
                  {l.quantityKg.toLocaleString('en-IN')} kg
                </span>
                <span className="rounded border border-black/10 bg-[#edf4ef] px-2 py-0.5 font-mono-tabular text-[11px] text-[#1e4027]">
                  {l.status}
                </span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3 text-[13px]">
              <div className="flex flex-wrap items-center gap-3 text-[#525252]">
                <span>{l.commercialPreference.replaceAll('_', ' ')}</span>
                <span>·</span>
                <span>{l.collectionPreference.replaceAll('_', ' ')}</span>
                <span>·</span>
                <label className="cursor-pointer text-[#2f5d3a] hover:underline">
                  Upload photo ({l.images.length})
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadImage(l.id, f);
                    }}
                  />
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/supplier/plants?listingId=${l.id}`}
                  className="rounded-lg bg-[#2f5d3a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#254b2e]"
                >
                  Match plants
                </Link>
                {l.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => statusMutation.mutate({ id: l.id, status: 'PAUSED' })}
                    className="rounded-lg border border-black/10 px-3 py-1.5 text-[12px] text-[#525252] hover:bg-[#f4f4f5]"
                  >
                    Pause
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </SupplierShell>
  );
}

export function SupplierDiscoverPlantsPage() {
  const qc = useQueryClient();
  const { data: listings = [] } = useQuery({
    queryKey: ['supplier-listings'],
    queryFn: () => apiFetch<Array<{ id: string; title: string; quantityKg: number }>>('/supplier/listings'),
  });
  const [selectedListingId, setSelectedListingId] = useState('');
  const activeListingId = selectedListingId || listings[0]?.id || '';
  const [maxDistance, setMaxDistance] = useState('');
  const [offerPlantId, setOfferPlantId] = useState<string | null>(null);
  const [offerModel, setOfferModel] = useState<'PAID_SUPPLY' | 'FREE_SUPPLY' | 'DISPOSAL_FEE'>('PAID_SUPPLY');
  const [offerPrice, setOfferPrice] = useState('1.5');
  const [offerQty, setOfferQty] = useState('300');
  const [offerSuccess, setOfferSuccess] = useState<string | null>(null);

  const { data: matchResult, isLoading } = useQuery({
    queryKey: ['discover-plants', activeListingId, maxDistance],
    enabled: Boolean(activeListingId),
    queryFn: () =>
      apiFetch<{
        matches: Array<{
          plantProfileId: string;
          plantName: string;
          plantType: string;
          locality: string;
          city: string;
          verificationStatus: string;
          badges: Array<{ badge: string; explanation: string }>;
          distanceKm: number;
          score: number;
          reasons: string[];
          matchingRequirements: Array<{
            id: string;
            title: string;
            commercialModel: string;
            ratePerKgInr: number;
          }>;
        }>;
        noMatchFallback: boolean;
      }>(`/discover/plants/${activeListingId}${maxDistance ? `?maxDistanceKm=${maxDistance}` : ''}`),
  });

  const sendOffer = useMutation({
    mutationFn: (plantProfileId: string) =>
      apiFetch('/offers', {
        method: 'POST',
        body: JSON.stringify({
          listingId: activeListingId,
          plantId: plantProfileId,
          quantityKg: Number(offerQty),
          frequency: 'DAILY',
          commercialModel: offerModel,
          pricePerKgInr: offerModel === 'FREE_SUPPLY' ? 0 : Number(offerPrice),
          collectionMethod: 'PLANT_PICKUP',
          transportFeeInr: 0,
          transportPaidBy: 'PLANT',
          contractDurationDays: 30,
          quantityTolerancePct: 10,
          qualityRequirements: 'Segregated organic feedstock per plant criteria',
          cancellationConditions: '48 hours prior notice',
          validHours: 72,
        }),
      }),
    onSuccess: () => {
      setOfferPlantId(null);
      setOfferSuccess('Offer sent to plant. Track response under Offers.');
      qc.invalidateQueries({ queryKey: ['offers'] });
    },
  });

  return (
    <SupplierShell title="Find biogas plants">
      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="min-w-[240px] flex-1">
          <label className="block text-[12px] font-medium text-[#525252]">Match against listing</label>
          <select
            value={activeListingId}
            onChange={(e) => setSelectedListingId(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
          >
            {listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title} ({l.quantityKg} kg)
              </option>
            ))}
          </select>
        </div>
        <div className="w-48">
          <label className="block text-[12px] font-medium text-[#525252]">Max distance (km)</label>
          <input
            type="number"
            placeholder="All within radius"
            value={maxDistance}
            onChange={(e) => setMaxDistance(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-black/12 px-3 font-mono-tabular text-[13px]"
          />
        </div>
      </div>

      {offerSuccess && (
        <div className="mt-4 rounded-lg border border-[#15803d]/25 bg-[#edf7f0] p-3 text-[13px] text-[#15803d]">
          {offerSuccess}
        </div>
      )}

      {!activeListingId && (
        <div className="mt-6 rounded-xl border border-black/[0.08] bg-white p-8 text-center text-[14px] text-[#525252]">
          Publish a waste listing first to view compatible verified biogas plants.
        </div>
      )}

      {activeListingId && isLoading && (
        <div className="mt-6 text-[13px] text-[#737373]">Matching against verified plants...</div>
      )}

      {matchResult?.noMatchFallback && (
        <div className="mt-6 rounded-xl border border-[#b45309]/25 bg-[#fef6e7] p-6">
          <h3 className="text-[16px] font-medium text-[#171717]">No matching plant requirements right now</h3>
          <p className="mt-1 text-[13px] text-[#525252]">
            No active verified plant currently matches this category, batch size, and radius. Request an assisted matching callback from our Pune/PCMC desk.
          </p>
          <Link
            to="/contact"
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#171717] px-4 text-[13px] font-medium text-white"
          >
            Request Assisted Matching Callback
          </Link>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {matchResult?.matches.map((m) => (
          <div key={m.plantProfileId} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  {m.plantType} · {m.locality}, {m.city} · {m.distanceKm.toFixed(1)} km away
                </div>
                <h3 className="mt-1 text-[17px] font-medium text-[#171717]">{m.plantName}</h3>
              </div>
              <div className="text-right">
                <div className="font-mono-tabular text-[13px] font-medium text-[#2f5d3a]">
                  Match score {m.score}
                </div>
              </div>
            </div>

            <div className="mt-3">
              <VerificationStrip status={m.verificationStatus} badges={m.badges} />
            </div>

            <div className="mt-4 rounded-lg bg-[#fafafa] p-3">
              <div className="text-[12px] font-medium text-[#525252]">Why recommended</div>
              <ul className="mt-1.5 space-y-1 text-[13px] text-[#171717]">
                {m.reasons.map((r) => (
                  <li key={r}>· {r}</li>
                ))}
              </ul>
            </div>

            {offerPlantId === m.plantProfileId ? (
              <div className="mt-4 grid gap-3 rounded-lg border border-black/10 p-4 sm:grid-cols-4">
                <select
                  value={offerModel}
                  onChange={(e) => setOfferModel(e.target.value as 'PAID_SUPPLY')}
                  className="h-9 rounded-lg border border-black/12 bg-white px-2 text-[13px]"
                >
                  <option value="PAID_SUPPLY">PAID_SUPPLY</option>
                  <option value="FREE_SUPPLY">FREE_SUPPLY</option>
                  <option value="DISPOSAL_FEE">DISPOSAL_FEE</option>
                </select>
                <input
                  type="number"
                  step="0.1"
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(e.target.value)}
                  placeholder="INR/kg"
                  className="h-9 rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
                />
                <input
                  type="number"
                  value={offerQty}
                  onChange={(e) => setOfferQty(e.target.value)}
                  placeholder="Qty kg"
                  className="h-9 rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => sendOffer.mutate(m.plantProfileId)}
                    className="h-9 flex-1 rounded-lg bg-[#2f5d3a] text-[13px] font-medium text-white"
                  >
                    Send
                  </button>
                  <button
                    type="button"
                    onClick={() => setOfferPlantId(null)}
                    className="h-9 rounded-lg border border-black/10 px-3 text-[13px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setOfferPlantId(m.plantProfileId)}
                  className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white hover:bg-[#254b2e]"
                >
                  Send supply offer
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </SupplierShell>
  );
}

export function SupplierOffersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: offers = [] } = useQuery({
    queryKey: ['offers'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          listingTitle: string;
          plantName: string;
          supplierName: string;
          initiatedByOrgId: string;
          version: number;
          quantityKg: number;
          commercialModel: string;
          pricePerKgInr: number;
          collectionMethod: string;
          status: string;
        }>
      >('/offers'),
  });

  const action = useMutation({
    mutationFn: ({ id, op }: { id: string; op: 'accept' | 'reject' | 'withdraw' }) =>
      apiFetch(`/offers/${id}/${op}`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['offers'] });
      qc.invalidateQueries({ queryKey: ['contracts'] });
    },
  });

  return (
    <SupplierShell title="Offers & negotiation">
      <div className="space-y-3">
        {offers.map((o) => {
          const isMine = o.initiatedByOrgId === user?.organizationId;
          return (
            <div key={o.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-mono-tabular text-[12px] text-[#737373]">
                    v{o.version} · {o.commercialModel} · {o.collectionMethod}
                  </div>
                  <div className="mt-1 text-[16px] font-medium text-[#171717]">
                    {o.listingTitle} — {o.plantName}
                  </div>
                </div>
                <span className="rounded border border-black/10 bg-[#fafafa] px-2.5 py-0.5 font-mono-tabular text-[12px]">
                  {o.status}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3 text-[13px]">
                <div className="font-mono-tabular text-[#525252]">
                  {o.quantityKg.toLocaleString('en-IN')} kg · ₹{o.pricePerKgInr}/kg
                </div>
                {o.status === 'PENDING' && (
                  <div className="flex gap-2">
                    {isMine ? (
                      <button
                        type="button"
                        onClick={() => action.mutate({ id: o.id, op: 'withdraw' })}
                        className="h-8 rounded-lg border border-black/10 px-3 text-[12px]"
                      >
                        Withdraw
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => action.mutate({ id: o.id, op: 'accept' })}
                          className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white"
                        >
                          Accept &amp; confirm agreement
                        </button>
                        <button
                          type="button"
                          onClick={() => action.mutate({ id: o.id, op: 'reject' })}
                          className="h-8 rounded-lg border border-[#dc2626]/25 px-3 text-[12px] text-[#dc2626]"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {offers.length === 0 && (
          <div className="rounded-xl border border-black/[0.08] bg-white p-8 text-center text-[13px] text-[#737373]">
            No offers yet. Match a waste listing to a biogas plant to initiate an offer.
          </div>
        )}
      </div>
    </SupplierShell>
  );
}

export function SupplierAgreementsPage() {
  const qc = useQueryClient();
  const { data: contracts = [] } = useQuery({
    queryKey: ['contracts'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          contractNumber: string;
          status: string;
          quantityKg: number;
          frequency: string;
          commercialModel: string;
          pricePerKgInr: number;
          collectionMethod: string;
          plantName: string;
          categoryName: string;
          qualityRequirements: string;
        }>
      >('/contracts'),
  });

  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [schedDate, setSchedDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
  const [schedKg, setSchedKg] = useState('500');

  const scheduleMutation = useMutation({
    mutationFn: (c: { id: string; collectionMethod: string; plantName: string }) =>
      apiFetch('/collections', {
        method: 'POST',
        body: JSON.stringify({
          contractId: c.id,
          scheduledDate: new Date(schedDate).toISOString(),
          declaredKg: Number(schedKg),
          collectionMethod: c.collectionMethod,
          assignedPartyName: `${c.plantName} Scheduled Fleet`,
        }),
      }),
    onSuccess: () => {
      setSchedulingId(null);
      qc.invalidateQueries({ queryKey: ['collections'] });
    },
  });

  const repeatMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/contracts/${id}/repeat`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['offers'] }),
  });

  return (
    <SupplierShell title="Supply agreements">
      <div className="space-y-4">
        {contracts.map((c) => (
          <div key={c.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  {c.contractNumber} · {c.categoryName} · {c.frequency}
                </div>
                <div className="mt-1 text-[16px] font-medium text-[#171717]">{c.plantName}</div>
                <p className="mt-1 text-[13px] text-[#525252]">{c.qualityRequirements}</p>
              </div>
              <div className="text-right font-mono-tabular">
                <div className="text-[14px] font-medium text-[#171717]">
                  {c.quantityKg.toLocaleString('en-IN')} kg · ₹{c.pricePerKgInr}/kg
                </div>
                <div className="text-[12px] text-[#2f5d3a]">{c.commercialModel}</div>
              </div>
            </div>

            {schedulingId === c.id ? (
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-black/[0.06] pt-4">
                <input
                  type="datetime-local"
                  value={schedDate}
                  onChange={(e) => setSchedDate(e.target.value)}
                  className="h-9 rounded-lg border border-black/12 px-2.5 text-[13px]"
                />
                <input
                  type="number"
                  value={schedKg}
                  onChange={(e) => setSchedKg(e.target.value)}
                  placeholder="Declared kg"
                  className="h-9 w-32 rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => scheduleMutation.mutate(c)}
                  className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white"
                >
                  Confirm pickup slot
                </button>
                <button
                  type="button"
                  onClick={() => setSchedulingId(null)}
                  className="h-9 rounded-lg border border-black/10 px-3 text-[13px]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-black/[0.06] pt-3">
                <button
                  type="button"
                  onClick={() => repeatMutation.mutate(c.id)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/10 px-3 text-[12px] text-[#525252] hover:text-[#171717]"
                >
                  <Repeat className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Repeat supply
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSchedKg(String(c.quantityKg));
                    setSchedulingId(c.id);
                  }}
                  className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white"
                >
                  Schedule collection
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </SupplierShell>
  );
}

export function SupplierCollectionsPage() {
  const qc = useQueryClient();
  const { data: collections = [] } = useQuery({
    queryKey: ['collections'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          orderNumber: string;
          contractNumber: string;
          plantName: string;
          categoryName: string;
          scheduledDate: string;
          assignedPartyName: string;
          vehicleNumber: string | null;
          declaredKg: number;
          pickupKg: number | null;
          receivingKg: number | null;
          acceptedKg: number | null;
          rejectedKg: number | null;
          physicalDiscrepancyKg: number | null;
          rejectionReason: string | null;
          status: string;
        }>
      >('/collections'),
  });

  const [pickupKgInput, setPickupKgInput] = useState<Record<string, string>>({});
  const [disputeColId, setDisputeColId] = useState<string | null>(null);
  const [disputeDesc, setDisputeDesc] = useState('');

  const confirmPickup = useMutation({
    mutationFn: ({ id, pickupKg }: { id: string; pickupKg: number }) =>
      apiFetch(`/collections/${id}/pickup-confirm`, {
        method: 'POST',
        body: JSON.stringify({ pickupKg }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collections'] }),
  });

  const raiseDispute = useMutation({
    mutationFn: (collectionOrderId: string) =>
      apiFetch('/disputes', {
        method: 'POST',
        body: JSON.stringify({
          collectionOrderId,
          category: 'QUANTITY_DISCREPANCY',
          description: disputeDesc,
        }),
      }),
    onSuccess: () => {
      setDisputeColId(null);
      setDisputeDesc('');
      qc.invalidateQueries({ queryKey: ['disputes'] });
    },
  });

  return (
    <SupplierShell title="Collections & weight reconciliation">
      <div className="space-y-4">
        {collections.map((c) => (
          <div key={c.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  {c.orderNumber} · {c.contractNumber} · {new Date(c.scheduledDate).toLocaleDateString('en-IN')}
                </div>
                <div className="mt-1 text-[16px] font-medium text-[#171717]">
                  {c.plantName} — {c.categoryName}
                </div>
                <div className="mt-0.5 text-[13px] text-[#525252]">
                  Assigned: {c.assignedPartyName} {c.vehicleNumber ? `(${c.vehicleNumber})` : ''}
                </div>
              </div>
              <span className="rounded border border-black/10 bg-[#fafafa] px-2.5 py-0.5 font-mono-tabular text-[12px]">
                {c.status}
              </span>
            </div>

            {c.status === 'INSPECTED' && c.receivingKg !== null && (
              <div className="mt-4">
                <ReconciliationLedger
                  declaredKg={c.declaredKg}
                  pickupKg={c.pickupKg}
                  receivingKg={c.receivingKg}
                  acceptedKg={c.acceptedKg ?? 0}
                  rejectedKg={c.rejectedKg ?? 0}
                  physicalDiscrepancyKg={c.physicalDiscrepancyKg ?? 0}
                />
                {c.rejectionReason && (
                  <p className="mt-2 text-[13px] text-[#dc2626]">
                    Inspection note: {c.rejectionReason}
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3">
              {c.status === 'SCHEDULED' ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder={String(c.declaredKg)}
                    value={pickupKgInput[c.id] ?? String(c.declaredKg)}
                    onChange={(e) => setPickupKgInput({ ...pickupKgInput, [c.id]: e.target.value })}
                    className="h-8 w-28 rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      confirmPickup.mutate({
                        id: c.id,
                        pickupKg: Number(pickupKgInput[c.id] ?? c.declaredKg),
                      })
                    }
                    className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white"
                  >
                    Confirm pickup weight
                  </button>
                </div>
              ) : (
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  Declared: {c.declaredKg} kg {c.pickupKg !== null ? `· Picked up: ${c.pickupKg} kg` : ''}
                </div>
              )}

              {disputeColId === c.id ? (
                <div className="flex flex-1 items-center gap-2">
                  <input
                    value={disputeDesc}
                    onChange={(e) => setDisputeDesc(e.target.value)}
                    placeholder="Describe quantity or quality issue (min 10 chars)"
                    className="h-8 flex-1 rounded-lg border border-black/12 px-2.5 text-[13px]"
                  />
                  <button
                    type="button"
                    onClick={() => raiseDispute.mutate(c.id)}
                    className="h-8 rounded-lg bg-[#b45309] px-3 text-[12px] font-medium text-white"
                  >
                    Submit dispute
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setDisputeColId(c.id)}
                  className="text-[12px] font-medium text-[#b45309] hover:underline"
                >
                  Raise dispute
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </SupplierShell>
  );
}

export function SupplierTransactionsPage() {
  const { data: txns = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          transactionNumber: string;
          orderNumber: string;
          plantName: string;
          commercialModel: string;
          acceptedKg: number;
          ratePerKgInr: number;
          materialAmountInr: number;
          disposalFeeAmountInr: number;
          transportSupplierInr: number;
          platformFeeInr: number;
          netSupplierAmountInr: number;
          paymentStatus: string;
        }>
      >('/transactions'),
  });

  return (
    <SupplierShell title="Settlement & transactions">
      <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-black/[0.08] bg-[#fafafa] text-[#737373]">
            <tr>
              <th className="px-4 py-3 font-medium">Transaction</th>
              <th className="px-4 py-3 font-medium">Plant</th>
              <th className="px-4 py-3 font-medium">Model</th>
              <th className="px-4 py-3 text-right font-medium">Accepted kg</th>
              <th className="px-4 py-3 text-right font-medium">Material / Disposal</th>
              <th className="px-4 py-3 text-right font-medium">Transport</th>
              <th className="px-4 py-3 text-right font-medium">Net due (₹)</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06]">
            {txns.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-3 font-mono-tabular">
                  <div className="font-medium text-[#171717]">{t.transactionNumber}</div>
                  <div className="text-[11px] text-[#737373]">{t.orderNumber}</div>
                </td>
                <td className="px-4 py-3">{t.plantName}</td>
                <td className="px-4 py-3 font-mono-tabular text-[12px]">{t.commercialModel}</td>
                <td className="px-4 py-3 text-right font-mono-tabular">{t.acceptedKg.toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 text-right font-mono-tabular">
                  ₹{(t.materialAmountInr || t.disposalFeeAmountInr).toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3 text-right font-mono-tabular">
                  ₹{t.transportSupplierInr.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3 text-right font-mono-tabular font-medium text-[#171717]">
                  ₹{t.netSupplierAmountInr.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded border border-black/10 bg-[#fafafa] px-2 py-0.5 font-mono-tabular text-[11px]">
                    {t.paymentStatus}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SupplierShell>
  );
}

export function SupplierVerificationPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['my-verification'],
    queryFn: () =>
      apiFetch<{
        org: { verificationStatus: string };
        badges: Array<{ badge: string; explanation: string }>;
        documents: Array<{ id: string; documentType: string; originalFilename: string; reviewStatus: string }>;
      }>('/verifications/me'),
  });

  const [docType, setDocType] = useState('GST_OR_SHOP_ACT');
  const [docNum, setDocNum] = useState('');

  const upload = async (file: File) => {
    const fd = new FormData();
    fd.append('documentType', docType);
    if (docNum) fd.append('documentNumberMasked', docNum);
    fd.append('file', file);
    await apiFetch('/verifications/documents', { method: 'POST', body: fd });
    qc.invalidateQueries({ queryKey: ['my-verification'] });
  };

  return (
    <SupplierShell title="Trust & verification">
      <div className="rounded-xl border border-black/[0.08] bg-white p-5">
        <h2 className="text-[16px] font-medium text-[#171717]">Verification checks</h2>
        <p className="mt-1 mb-4 text-[13px] text-[#737373]">
          Documents remain private to your organization and BioSetu verification reviewers.
        </p>
        <VerificationStrip
          status={data?.org.verificationStatus ?? 'NOT_SUBMITTED'}
          badges={data?.badges ?? []}
        />

        <div className="mt-6 grid gap-3 border-t border-black/[0.08] pt-5 sm:grid-cols-3">
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="h-9 rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
          >
            <option value="GST_OR_SHOP_ACT">GST / Shop Act License</option>
            <option value="FSSAI_REGISTRATION">FSSAI Certificate</option>
            <option value="BUSINESS_ADDRESS_PROOF">Utility / Premises Proof</option>
          </select>
          <input
            value={docNum}
            onChange={(e) => setDocNum(e.target.value)}
            placeholder="Masked ref (e.g. 27AA***123)"
            className="h-9 rounded-lg border border-black/12 px-3 font-mono-tabular text-[13px]"
          />
          <label className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white">
            Upload private document
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
              }}
            />
          </label>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-black/[0.08] bg-white p-5">
        <h3 className="text-[15px] font-medium text-[#171717]">Submitted documents</h3>
        <div className="mt-3 divide-y divide-black/[0.06] text-[13px]">
          {data?.documents.map((d) => (
            <div key={d.id} className="flex items-center justify-between py-2.5">
              <div>
                <span className="font-medium text-[#171717]">{d.documentType}</span>
                <span className="ml-2 text-[#737373]">{d.originalFilename}</span>
              </div>
              <span className="font-mono-tabular text-[12px]">{d.reviewStatus}</span>
            </div>
          ))}
        </div>
      </div>
    </SupplierShell>
  );
}

export function SupplierReferralsPage() {
  const { data } = useQuery({
    queryKey: ['supplier-referrals'],
    queryFn: () =>
      apiFetch<{
        referralCode: string;
        referrals: Array<{
          id: string;
          referredOrgName: string;
          city: string;
          verificationStatus: string;
          firstCompletedAt: string | null;
        }>;
      }>('/supplier/referrals'),
  });

  const shareUrl = `${window.location.origin}/register?ref=${data?.referralCode ?? ''}`;

  return (
    <SupplierShell title="Supplier referrals">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-5">
          <h2 className="text-[16px] font-medium text-[#171717]">Share referral link</h2>
          <p className="mt-1 text-[13px] text-[#737373]">
            Invite nearby commercial kitchens, mandis, or food units in Pune and PCMC.
          </p>
          <div className="mt-4 rounded-lg border border-black/10 bg-[#fafafa] p-3 font-mono-tabular text-[13px]">
            Code: <strong className="text-[#171717]">{data?.referralCode}</strong>
            <div className="mt-1 break-all text-[12px] text-[#525252]">{shareUrl}</div>
          </div>
          <div className="mt-4">
            <QRCodeSVG value={shareUrl} size={112} fgColor="#171717" />
          </div>
        </div>

        <div className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-7">
          <h3 className="text-[15px] font-medium text-[#171717]">Referred businesses</h3>
          <div className="mt-4 divide-y divide-black/[0.06] text-[13px]">
            {data?.referrals.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium text-[#171717]">{r.referredOrgName}</div>
                  <div className="text-[12px] text-[#737373]">{r.city}</div>
                </div>
                <div className="text-right font-mono-tabular text-[12px]">
                  <div>{r.verificationStatus}</div>
                  <div className="text-[#737373]">
                    {r.firstCompletedAt ? 'First supply completed' : 'Awaiting first supply'}
                  </div>
                </div>
              </div>
            ))}
            {(!data?.referrals || data.referrals.length === 0) && (
              <div className="py-6 text-[#737373]">No referred organizations yet.</div>
            )}
          </div>
        </div>
      </div>
    </SupplierShell>
  );
}

export function SupplierSupportSettingsPage({ mode }: { mode: 'support' | 'settings' }) {
  const { user, refreshUser } = useAuth();
  const { data: disputes = [] } = useQuery({
    queryKey: ['disputes'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          disputeNumber: string;
          orderNumber: string;
          category: string;
          status: string;
          description: string;
          resolutionNotes: string | null;
        }>
      >('/disputes'),
  });

  const [showPhone, setShowPhone] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const savePrivacy = async () => {
    if (!user) return;
    await apiFetch(`/organizations/${user.organizationId}`, {
      method: 'PATCH',
      body: JSON.stringify({ privacyShowPhone: showPhone }),
    });
    await refreshUser();
    setSavedMsg(true);
  };

  return (
    <SupplierShell title={mode === 'support' ? 'Support & disputes' : 'Business settings'}>
      {mode === 'support' ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-black/[0.08] bg-white p-5">
            <h2 className="text-[16px] font-medium text-[#171717]">Pune / PCMC Support Desk</h2>
            <p className="mt-1 text-[13px] text-[#525252]">
              Phone: <span className="font-mono-tabular">+91 20 6700 1100</span> · Email: support@biosetu.in
            </p>
          </div>
          <div className="rounded-xl border border-black/[0.08] bg-white p-5">
            <h3 className="text-[15px] font-medium text-[#171717]">Your disputes</h3>
            <div className="mt-3 space-y-3">
              {disputes.map((d) => (
                <div key={d.id} className="rounded-lg border border-black/[0.08] p-4 text-[13px]">
                  <div className="flex justify-between font-mono-tabular">
                    <span>{d.disputeNumber} · {d.orderNumber}</span>
                    <span>{d.status}</span>
                  </div>
                  <p className="mt-1 text-[#171717]">{d.description}</p>
                  {d.resolutionNotes && (
                    <p className="mt-1 text-[#2f5d3a]">Resolution: {d.resolutionNotes}</p>
                  )}
                </div>
              ))}
              {disputes.length === 0 && (
                <div className="text-[13px] text-[#737373]">No open or historical disputes.</div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="max-w-xl rounded-xl border border-black/[0.08] bg-white p-5">
          <div className="flex items-center gap-2 text-[15px] font-medium text-[#171717]">
            <Building2 className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
            Organization contact privacy
          </div>
          <label className="mt-4 flex items-center gap-2.5 text-[14px] text-[#171717]">
            <input
              type="checkbox"
              checked={showPhone}
              onChange={(e) => setShowPhone(e.target.checked)}
            />
            Allow verified plants to view primary phone number on profile
          </label>
          <button
            type="button"
            onClick={savePrivacy}
            className="mt-4 h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white"
          >
            Save privacy preferences
          </button>
          {savedMsg && <p className="mt-2 text-[12px] text-[#15803d]">Preferences saved.</p>}
        </div>
      )}
    </SupplierShell>
  );
}
