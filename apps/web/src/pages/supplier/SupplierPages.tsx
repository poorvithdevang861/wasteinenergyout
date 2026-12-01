import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Clock,
  Handshake,
  HelpCircle,
  LayoutDashboard,
  MapPin,
  Package,
  Plus,
  ReceiptIndianRupee,
  Repeat,
  Scale,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell, type NavGroup } from '../../components/AppShell';
import {
  type SupplierOverviewData,
  SupplierSupplyInfographic,
} from '../../components/FeedstockInfographics';
import { OfferThreadCard, type OfferSummary } from '../../components/OfferThreadCard';
import { ListingImageThumb, PhotoUploadControl } from '../../components/PhotoUploadControl';
import { ReconciliationLedger } from '../../components/ReconciliationLedger';
import { SelectField } from '../../components/SelectField';
import { VerificationStrip } from '../../components/VerificationStrip';
import { WastePreparationGuide } from '../../components/WastePreparationGuide';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../lib/auth';

const SUPPLIER_NAV: NavGroup[] = [
  {
    label: 'Supply flow',
    items: [
      { to: '/supplier', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/supplier/listings', label: 'My Waste', icon: Package },
      { to: '/supplier/plants', label: 'Find Consumers', icon: MapPin },
      { to: '/supplier/offers', label: 'Orders', icon: Handshake },
      { to: '/supplier/collections', label: 'Pickup', icon: Truck },
      { to: '/supplier/transactions', label: 'Payments', icon: ReceiptIndianRupee },
    ],
  },
];

const PRICING_LABELS: Record<string, string> = {
  OPEN_TO_NEGOTIATION: 'Open to discuss',
  PAID_SUPPLY: 'Get paid per kg',
  FREE_SUPPLY: 'Free pickup',
  DISPOSAL_FEE: 'Disposal fee',
};

const COLLECTION_LABELS: Record<string, string> = {
  PLANT_PICKUP: 'Buyer collects from my location',
  SUPPLIER_DELIVERY: 'Self drop-off at plant',
  THIRD_PARTY_LOGISTICS: 'Local transport arranged',
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Live',
  PAUSED: 'On hold',
  CLOSED: 'Closed',
};

const BLR_LOCALITIES: Record<string, [number, number]> = {
  Indiranagar: [12.9719, 77.6412],
  Koramangala: [12.9352, 77.6245],
  'Peenya Industrial Area': [13.0285, 77.5197],
  'Yeshwanthpur APMC': [13.0225, 77.5504],
  'KR Market': [12.9634, 77.5762],
  Whitefield: [12.9698, 77.75],
  'Electronic City': [12.8452, 77.6602],
  Doddaballapur: [13.2927, 77.5389],
};

function SupplierShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <AppShell title={title} groups={SUPPLIER_NAV}>
      {children}
    </AppShell>
  );
}

export function SupplierOverviewPage() {
  const { data: overview } = useQuery({
    queryKey: ['supplier-overview'],
    queryFn: () => apiFetch<SupplierOverviewData>('/supplier/overview'),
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
      label: 'Available waste',
      value: `${(overview?.availableQuantityKg ?? 0).toLocaleString('en-IN')} kg`,
      sub: 'Open waste volume',
    },
    { label: 'Open offers', value: String(overview?.openOffers ?? 0), sub: `${overview?.activeAgreements ?? 0} active agreements` },
    {
      label: 'Accepted waste',
      value: `${(overview?.recentlyAcceptedKg ?? 0).toLocaleString('en-IN')} kg`,
      sub: `₹${(overview?.pendingSettlementInr ?? 0).toLocaleString('en-IN')} pending settlement`,
    },
  ];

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
            Publish Organic Waste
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

      {/* Infographic: Waste Supplied Pipeline, Chart, and Category Breakdown */}
      {overview && (
        <div className="mt-6">
          <SupplierSupplyInfographic data={overview} />
        </div>
      )}

      {/* Recent collections */}
      <div className="mt-6 rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-medium text-[#171717]">Recent collections</h3>
          <span className="font-mono-tabular text-[12px] text-[#737373]">
            {overview?.upcomingCollections ?? 0} upcoming pickups
          </span>
        </div>
        <div className="mt-4 divide-y divide-black/[0.06]">
          {collections.slice(0, 5).map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-[12px] text-[#737373]">{c.orderNumber}</span>
                  <span className="text-[13px] font-medium text-[#171717]">{c.plantName}</span>
                </div>
                <div className="mt-0.5 font-mono-tabular text-[12px] text-[#737373]">
                  {c.declaredKg.toLocaleString('en-IN')} kg declared · {c.categoryName}
                </div>
              </div>
              <span className="rounded border border-black/10 bg-[#fafafa] px-2 py-0.5 font-mono-tabular text-[11px] text-[#525252]">
                {c.status}
              </span>
            </div>
          ))}
          {collections.length === 0 && (
            <div className="py-6 text-[13px] text-[#737373]">No collection orders yet.</div>
          )}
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
    locality: 'Indiranagar',
    city: 'Bangalore',
    storageConditions: 'Covered 120L HDPE bins',
    segregationPractices: 'Two-bin kitchen segregation',
    knownContamination: 'None declared',
    collectionAvailability: '07:00 - 11:00 IST daily',
  });

  const mutation = useMutation({
    mutationFn: () => {
      const coords = BLR_LOCALITIES[form.locality] ?? [12.9719, 77.6412];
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
          <SelectField
            label="Waste category"
            value={form.categoryId || categories[0]?.id || ''}
            onChange={(val) => setForm({ ...form, categoryId: val })}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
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
          <SelectField
            label="Frequency"
            value={form.frequency}
            onChange={(val) => setForm({ ...form, frequency: val })}
            options={[
              { value: 'DAILY', label: 'Daily' },
              { value: 'TWICE_WEEKLY', label: 'Twice weekly' },
              { value: 'WEEKLY', label: 'Weekly' },
              { value: 'MONTHLY', label: 'Monthly' },
            ]}
          />
          <SelectField
            label="Locality (Bangalore)"
            value={form.locality}
            onChange={(val) => setForm({ ...form, locality: val })}
            options={Object.keys(BLR_LOCALITIES).map((loc) => ({ value: loc, label: loc }))}
          />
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

const PREP_GUIDE_STORAGE_KEY = 'weo_waste_prep_guide_seen';

export function SupplierListingsPage() {
  const qc = useQueryClient();
  const [showPrepGuide, setShowPrepGuide] = useState(
    () => typeof window !== 'undefined' && window.localStorage.getItem(PREP_GUIDE_STORAGE_KEY) !== '1',
  );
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
          categoryId?: string;
          categoryName: string;
          quantityKg: number;
          frequency: string;
          availableFrom: string;
          availableUntil: string;
          knownContamination?: string;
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
    locality: 'Indiranagar',
    city: 'Bangalore',
  });

  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [uploadingListingId, setUploadingListingId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    categoryId: '',
    quantityKg: '',
    frequency: 'DAILY',
    commercialPreference: 'OPEN_TO_NEGOTIATION',
    collectionPreference: 'PLANT_PICKUP',
    knownContamination: '',
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const effectiveCategoryId = form.categoryId || categories[0]?.id || '';

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!effectiveCategoryId) {
        throw new Error('Waste categories are still loading. Please try again.');
      }
      const coords = BLR_LOCALITIES[form.locality] ?? [12.9719, 77.6412];
      const created = await apiFetch<{ id: string; title: string }>('/supplier/listings', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          categoryId: effectiveCategoryId,
          quantityKg: Number(form.quantityKg),
          expectedPricePerKgInr: form.expectedPricePerKgInr
            ? Number(form.expectedPricePerKgInr)
            : undefined,
          latitude: coords[0],
          longitude: coords[1],
        }),
      });
      if (pendingPhoto && created?.id) {
        const fd = new FormData();
        fd.append('file', pendingPhoto);
        await apiFetch(`/supplier/listings/${created.id}/images`, { method: 'POST', body: fd });
      }
      return created;
    },
    onSuccess: (created) => {
      setForm((f) => ({ ...f, title: '' }));
      setPendingPhoto(null);
      setPublishNotice(`Published "${created.title}".`);
      qc.invalidateQueries({ queryKey: ['supplier-listings'] });
      qc.invalidateQueries({ queryKey: ['supplier-overview'] });
    },
    onError: () => {
      setPublishNotice(null);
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

  const editMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: {
        title: string;
        categoryId?: string;
        quantityKg: number;
        frequency: string;
        commercialPreference: string;
        collectionPreference: string;
        knownContamination: string;
      };
    }) =>
      apiFetch(`/supplier/listings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setEditingListingId(null);
      qc.invalidateQueries({ queryKey: ['supplier-listings'] });
      qc.invalidateQueries({ queryKey: ['supplier-overview'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/supplier/listings/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      setConfirmDeleteId(null);
      qc.invalidateQueries({ queryKey: ['supplier-listings'] });
      qc.invalidateQueries({ queryKey: ['supplier-overview'] });
    },
  });

  const uploadImage = async (listingId: string, file: File) => {
    setUploadError(null);
    setUploadingListingId(listingId);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await apiFetch(`/supplier/listings/${listingId}/images`, { method: 'POST', body: fd });
      qc.invalidateQueries({ queryKey: ['supplier-listings'] });
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setUploadingListingId(null);
    }
  };

  const handleContinueFromGuide = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PREP_GUIDE_STORAGE_KEY, '1');
    }
    setShowPrepGuide(false);
  };

  if (showPrepGuide) {
    return (
      <SupplierShell title="My waste">
        <WastePreparationGuide onContinue={handleContinueFromGuide} />
      </SupplierShell>
    );
  }

  return (
    <SupplierShell title="My waste">
      <div className="rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-medium text-[#171717]">Publish available organic waste</h2>
          <button
            type="button"
            onClick={() => setShowPrepGuide(true)}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#2f5d3a] hover:underline"
          >
            <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
            Preparation guide
          </button>
        </div>

        {createMutation.isError && (
          <div className="mt-3 rounded-lg border border-[#dc2626]/25 bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
            {(createMutation.error as Error).message}
          </div>
        )}

        {publishNotice && (
          <div className="mt-3 rounded-lg border border-[#15803d]/25 bg-[#edf7f0] p-3 text-[13px] text-[#15803d]">
            {publishNotice}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPublishNotice(null);
            createMutation.mutate();
          }}
          className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="sm:col-span-2">
            <label className="block text-[12px] font-medium text-[#525252]">Listing title</label>
            <input
              required
              minLength={4}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Daily Segregated Hotel Kitchen Waste — Indiranagar"
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-3 text-[13px]"
            />
          </div>
          <SelectField
            label="Waste category"
            value={effectiveCategoryId}
            onChange={(val) => setForm({ ...form, categoryId: val })}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            placeholder="Loading waste categories..."
          />
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">Quantity available (kg)</label>
            <input
              type="number"
              min="1"
              required
              value={form.quantityKg}
              onChange={(e) => setForm({ ...form, quantityKg: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-3 font-mono-tabular text-[13px]"
            />
          </div>
          <SelectField
            label="Pricing preference"
            value={form.commercialPreference}
            onChange={(val) => setForm({ ...form, commercialPreference: val })}
            options={[
              { value: 'OPEN_TO_NEGOTIATION', label: 'Open to discuss' },
              { value: 'PAID_SUPPLY', label: 'Get paid per kg' },
              { value: 'FREE_SUPPLY', label: 'Free pickup' },
            ]}
          />
          <SelectField
            label="Collecting"
            value={form.collectionPreference}
            onChange={(val) => setForm({ ...form, collectionPreference: val })}
            options={[
              { value: 'PLANT_PICKUP', label: 'Buyer collects from my location' },
              { value: 'SUPPLIER_DELIVERY', label: 'I will drop off at consumer plant' },
              { value: 'THIRD_PARTY_LOGISTICS', label: 'Arrange local transport' },
            ]}
          />
          <SelectField
            label="Choose locality"
            value={form.locality}
            onChange={(val) => setForm({ ...form, locality: val })}
            options={Object.keys(BLR_LOCALITIES).map((loc) => ({ value: loc, label: loc }))}
          />
          <div className="sm:col-span-2">
            <label className="block text-[12px] font-medium text-[#525252]">Source description</label>
            <input
              required
              minLength={5}
              value={form.sourceDescription}
              onChange={(e) => setForm({ ...form, sourceDescription: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-3 text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#525252]">
              Known contamination or mixed waste (optional)
            </label>
            <input
              value={form.knownContamination}
              onChange={(e) => setForm({ ...form, knownContamination: e.target.value })}
              placeholder="e.g. None declared, or mixed with paper/packaging"
              className="mt-1 h-9 w-full rounded-lg border border-black/12 px-3 text-[13px]"
            />
          </div>
          <div className="sm:col-span-2">
            <PhotoUploadControl
              variant="dropzone"
              label="Attach waste batch photo (optional)"
              selectedFile={pendingPhoto}
              onSelectFile={(f) => setPendingPhoto(f)}
              onClearFile={() => setPendingPhoto(null)}
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={createMutation.isPending || !effectiveCategoryId}
              className="h-9 w-full rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white transition-ui hover:bg-[#254b2e] disabled:opacity-60 sm:w-auto"
            >
              {createMutation.isPending ? 'Publishing...' : 'Publish listing'}
            </button>
          </div>
        </form>
      </div>

      {(uploadError || editMutation.error || deleteMutation.error) && (
        <div className="mt-4 rounded-lg border border-[#dc2626]/25 bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
          {uploadError ||
            (editMutation.error as Error | null)?.message ||
            (deleteMutation.error as Error | null)?.message}
        </div>
      )}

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
                <span
                  className={`rounded border px-2 py-0.5 font-mono-tabular text-[11px] ${l.status === 'ACTIVE'
                    ? 'border-black/10 bg-[#edf4ef] text-[#1e4027]'
                    : 'border-black/10 bg-[#fafafa] text-[#525252]'
                    }`}
                >
                  {STATUS_LABELS[l.status] ?? l.status}
                </span>
              </div>
            </div>

            {l.images.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {l.images.map((img) => (
                  <ListingImageThumb key={img.id} imageId={img.id} filename={img.filename} />
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3 text-[13px]">
              <div className="flex flex-wrap items-center gap-3 text-[#525252]">
                <span>{PRICING_LABELS[l.commercialPreference] ?? l.commercialPreference}</span>
                <span>·</span>
                <span>{COLLECTION_LABELS[l.collectionPreference] ?? l.collectionPreference}</span>
                <PhotoUploadControl
                  variant="compact"
                  label="Add photo"
                  count={l.images.length}
                  uploading={uploadingListingId === l.id}
                  onSelectFile={(f) => void uploadImage(l.id, f)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/supplier/plants?listingId=${l.id}`}
                  className="rounded-lg bg-[#2f5d3a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#254b2e]"
                >
                  Find Consumers
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setEditingListingId(l.id);
                    setEditForm({
                      title: l.title,
                      categoryId:
                        l.categoryId ||
                        categories.find((c) => c.name === l.categoryName)?.id ||
                        categories[0]?.id ||
                        '',
                      quantityKg: String(l.quantityKg),
                      frequency: l.frequency,
                      commercialPreference: l.commercialPreference,
                      collectionPreference: l.collectionPreference,
                      knownContamination: l.knownContamination ?? 'None declared',
                    });
                  }}
                  className="rounded-lg border border-black/10 px-3 py-1.5 text-[12px] text-[#171717] hover:bg-[#f4f4f5]"
                >
                  Edit
                </button>
                {confirmDeleteId === l.id ? (
                  <>
                    <button
                      type="button"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(l.id)}
                      className="rounded-lg bg-[#dc2626] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#b91c1c] disabled:opacity-60"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-lg border border-black/10 px-3 py-1.5 text-[12px] text-[#525252] hover:bg-[#f4f4f5]"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingListingId(null);
                      setConfirmDeleteId(l.id);
                    }}
                    className="rounded-lg border border-[#dc2626]/25 px-3 py-1.5 text-[12px] text-[#dc2626] hover:bg-[#fef2f2]"
                  >
                    Delete
                  </button>
                )}
                {l.status === 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() => statusMutation.mutate({ id: l.id, status: 'CLOSED' })}
                    className="rounded-lg border border-black/10 px-3 py-1.5 text-[12px] text-[#525252] hover:bg-[#f4f4f5]"
                  >
                    Mark closed
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => statusMutation.mutate({ id: l.id, status: 'ACTIVE' })}
                    className="rounded-lg border border-black/10 px-3 py-1.5 text-[12px] text-[#2f5d3a] hover:bg-[#edf4ef]"
                  >
                    Republish
                  </button>
                )}
              </div>
            </div>

            {editingListingId === l.id && (
              <div className="mt-4 rounded-xl border border-black/[0.08] bg-[#fafafa] p-4">
                <div className="text-[13px] font-medium text-[#171717]">Edit waste listing</div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="text-[11px] font-medium text-[#737373]">Waste title</label>
                    <input
                      value={editForm.title}
                      onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                      className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
                    />
                  </div>
                  <SelectField
                    label="Category"
                    value={editForm.categoryId}
                    onChange={(v) => setEditForm((f) => ({ ...f, categoryId: v }))}
                    options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  />
                  <div>
                    <label className="text-[11px] font-medium text-[#737373]">Quantity (kg)</label>
                    <input
                      type="number"
                      min="1"
                      value={editForm.quantityKg}
                      onChange={(e) => setEditForm((f) => ({ ...f, quantityKg: e.target.value }))}
                      className="mt-1 h-9 w-full rounded-lg border border-black/12 bg-white px-2.5 font-mono-tabular text-[13px]"
                    />
                  </div>
                  <SelectField
                    label="Frequency"
                    value={editForm.frequency}
                    onChange={(v) => setEditForm((f) => ({ ...f, frequency: v }))}
                    options={[
                      { value: 'DAILY', label: 'Daily' },
                      { value: 'WEEKLY', label: 'Weekly' },
                      { value: 'ONE_TIME', label: 'One-time batch' },
                    ]}
                  />
                  <SelectField
                    label="Pricing preference"
                    value={editForm.commercialPreference}
                    onChange={(v) => setEditForm((f) => ({ ...f, commercialPreference: v }))}
                    options={[
                      { value: 'OPEN_TO_NEGOTIATION', label: 'Open to offers' },
                      { value: 'PAID_SUPPLY', label: 'Custom price per kg' },
                      { value: 'FREE_SUPPLY', label: 'Free pickup' },
                    ]}
                  />
                  <SelectField
                    label="Pickup / delivery"
                    value={editForm.collectionPreference}
                    onChange={(v) => setEditForm((f) => ({ ...f, collectionPreference: v }))}
                    options={[
                      { value: 'PLANT_PICKUP', label: 'Consumer pickup' },
                      { value: 'SUPPLIER_DELIVERY', label: 'Provider delivery' },
                      { value: 'EITHER', label: 'Either pickup or delivery' },
                    ]}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <input
                    value={editForm.knownContamination}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, knownContamination: e.target.value }))
                    }
                    placeholder="Contamination or handling notes"
                    className="h-9 min-w-[220px] flex-1 rounded-lg border border-black/12 bg-white px-2.5 text-[13px]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingListingId(null)}
                      className="rounded-lg border border-black/10 bg-white px-3.5 py-2 text-[12px] text-[#525252] hover:bg-[#f4f4f5]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={editMutation.isPending || !editForm.title.trim()}
                      onClick={() =>
                        editMutation.mutate({
                          id: l.id,
                          payload: {
                            title: editForm.title.trim(),
                            ...(editForm.categoryId ? { categoryId: editForm.categoryId } : {}),
                            quantityKg: Number(editForm.quantityKg) || l.quantityKg,
                            frequency: editForm.frequency,
                            commercialPreference: editForm.commercialPreference,
                            collectionPreference: editForm.collectionPreference,
                            knownContamination: editForm.knownContamination,
                          },
                        })
                      }
                      className="rounded-lg bg-[#2f5d3a] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#254b2e] disabled:opacity-60"
                    >
                      {editMutation.isPending ? 'Saving...' : 'Save changes'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </SupplierShell>
  );
}

export function SupplierDiscoverPlantsPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const { data: listings = [] } = useQuery({
    queryKey: ['supplier-listings'],
    queryFn: () =>
      apiFetch<Array<{ id: string; title: string; quantityKg: number; status: string }>>(
        '/supplier/listings',
      ),
  });
  const [selectedListingId, setSelectedListingId] = useState(
    () => searchParams.get('listingId') ?? '',
  );
  const activeListingId =
    selectedListingId || listings.find((l) => l.status === 'ACTIVE')?.id || listings[0]?.id || '';
  const [selectedLocality, setSelectedLocality] = useState('');
  const [offerPlantId, setOfferPlantId] = useState<string | null>(null);
  const [offerModel, setOfferModel] = useState<'PAID_SUPPLY' | 'FREE_SUPPLY' | 'DISPOSAL_FEE'>('PAID_SUPPLY');
  const [offerPrice, setOfferPrice] = useState('1.5');
  const [offerQty, setOfferQty] = useState('300');
  const [offerSuccess, setOfferSuccess] = useState<string | null>(null);

  const localityCoords = selectedLocality ? BLR_LOCALITIES[selectedLocality] : undefined;

  const { data: matchResult, isLoading } = useQuery({
    queryKey: ['discover-plants', activeListingId, selectedLocality],
    enabled: Boolean(activeListingId),
    queryFn: () => {
      const params = new URLSearchParams();
      if (selectedLocality) {
        params.set('locality', selectedLocality);
        if (localityCoords) {
          params.set('lat', String(localityCoords[0]));
          params.set('lng', String(localityCoords[1]));
        }
      }
      const qs = params.toString();
      return apiFetch<{
        matches: Array<{
          plantProfileId: string;
          plantName: string;
          plantType: string;
          locality: string;
          city: string;
          verificationStatus: string;
          badges: Array<{ badge: string; explanation: string }>;
          distanceKm: number;
          reasons: string[];
          matchingRequirements: Array<{
            id: string;
            title: string;
            commercialModel: string;
            ratePerKgInr: number;
          }>;
        }>;
        noMatchFallback: boolean;
      }>(`/discover/plants/${activeListingId}${qs ? `?${qs}` : ''}`);
    },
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
          qualityRequirements: 'Segregated organic waste per plant criteria',
          cancellationConditions: '48 hours prior notice',
          validHours: 72,
        }),
      }),
    onSuccess: () => {
      setOfferPlantId(null);
      setOfferSuccess('Request sent. Track or confirm your deal in Step 3.');
      qc.invalidateQueries({ queryKey: ['offers'] });
    },
  });

  return (
    <SupplierShell title="Find consumers">
      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="min-w-[240px] flex-1">
          <SelectField
            label="Your waste batch"
            value={activeListingId}
            onChange={setSelectedListingId}
            options={listings.map((l) => ({
              value: l.id,
              label: `${l.title} (${l.quantityKg} kg)`,
            }))}
            placeholder="Select a published waste batch"
          />
        </div>
        <div className="min-w-[220px] flex-1 sm:max-w-xs">
          <SelectField
            label="Choose locality"
            value={selectedLocality}
            onChange={setSelectedLocality}
            options={[
              { value: '', label: 'All Bangalore areas' },
              ...Object.keys(BLR_LOCALITIES).map((loc) => ({ value: loc, label: loc })),
            ]}
          />
        </div>
      </div>

      {offerSuccess && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#15803d]/25 bg-[#edf7f0] p-3 text-[13px] text-[#15803d]">
          <span>{offerSuccess}</span>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/supplier/offers"
              className="rounded-md bg-[#2f5d3a] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#254b2e]"
            >
              Next: Open Deals
            </Link>
            <Link
              to="/supplier/collections"
              className="rounded-md border border-[#15803d]/25 bg-white px-2.5 py-1 text-[12px] font-medium text-[#1e4027] hover:bg-[#fafafa]"
            >
              Schedule in Pickup
            </Link>
          </div>
        </div>
      )}

      {!activeListingId && (
        <div className="mt-6 rounded-xl border border-black/[0.08] bg-white p-8 text-center text-[14px] text-[#525252]">
          Publish a waste batch first to view compatible consumers in Bangalore.
        </div>
      )}

      {activeListingId && isLoading && (
        <div className="mt-6 text-[13px] text-[#737373]">Finding verified consumers...</div>
      )}

      {matchResult?.noMatchFallback && (
        <div className="mt-6 rounded-xl border border-[#b45309]/25 bg-[#fef6e7] p-6">
          <h3 className="text-[16px] font-medium text-[#171717]">No matching consumers in this selection</h3>
          <p className="mt-1 text-[13px] text-[#525252]">
            {selectedLocality
              ? `No verified consumer accepting this waste category was found serving ${selectedLocality}.`
              : 'No active verified consumer currently matches this waste category and batch size.'}
          </p>
          {selectedLocality && (
            <button
              type="button"
              onClick={() => setSelectedLocality('')}
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#171717] px-4 text-[13px] font-medium text-white"
            >
              Show all Bangalore areas
            </button>
          )}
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
                <div className="rounded-md border border-[#2f5d3a]/20 bg-[#edf4ef] px-2.5 py-1 text-[12px] font-medium text-[#1e4027]">
                  {selectedLocality ? `Serves ${selectedLocality}` : `Based in ${m.locality}`}
                </div>
              </div>
            </div>

            <div className="mt-3">
              <VerificationStrip status={m.verificationStatus} badges={m.badges} />
            </div>

            <div className="mt-4 rounded-lg bg-[#fafafa] p-3">
              <div className="text-[12px] font-medium text-[#525252]">Why this consumer fits</div>
              <ul className="mt-1.5 space-y-1 text-[13px] text-[#171717]">
                {m.reasons.map((r) => (
                  <li key={r}>· {r}</li>
                ))}
              </ul>
            </div>

            {offerPlantId === m.plantProfileId ? (
              <div className="mt-4 flex flex-wrap items-end gap-3 rounded-lg border border-black/10 bg-[#fafafa] p-4">
                <div className="min-w-[160px] flex-1">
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
                <div className="flex-1 text-[12px] text-[#525252]">
                  {m.matchingRequirements[0]
                    ? `Consumer rate: ₹${m.matchingRequirements[0].ratePerKgInr.toFixed(2)}/kg (${m.matchingRequirements[0].commercialModel.replaceAll('_', ' ').toLowerCase()})`
                    : 'Pricing will be set by the consumer on offer review.'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={sendOffer.isPending}
                    onClick={() => {
                      const req = m.matchingRequirements[0];
                      setOfferModel(
                        req?.commercialModel === 'FREE_SUPPLY' ? 'FREE_SUPPLY' : 'PAID_SUPPLY',
                      );
                      setOfferPrice(String(req?.ratePerKgInr ?? 1.5));
                      sendOffer.mutate(m.plantProfileId);
                    }}
                    className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white hover:bg-[#254b2e] disabled:opacity-60"
                  >
                    {sendOffer.isPending ? 'Sending...' : 'Send request'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOfferPlantId(null)}
                    className="h-9 rounded-lg border border-black/10 bg-white px-3 text-[13px] text-[#525252] hover:bg-[#f4f4f5]"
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
  const qc = useQueryClient();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'pending' | 'orders'>('pending');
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

  const { data: collections = [] } = useQuery({
    queryKey: ['collections'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          orderNumber: string;
          contractId: string;
          contractNumber: string;
          scheduledDate: string;
          declaredKg: number;
          pickupKg: number | null;
          acceptedKg: number | null;
          status: string;
        }>
      >('/collections'),
  });

  const repeatMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/contracts/${id}/repeat`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['offers'] }),
  });

  const pendingOffers = offers.filter((o) => o.status === 'PENDING' || o.status === 'COUNTERED');
  const otherOffers = offers.filter((o) => o.status !== 'PENDING' && o.status !== 'COUNTERED');

  const collectionsByContract = new Map<string, (typeof collections)[number]>();
  for (const col of collections) {
    const key = col.contractId || col.contractNumber;
    if (!collectionsByContract.has(key)) {
      collectionsByContract.set(key, col);
    }
  }

  return (
    <SupplierShell title="Orders">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-white p-2">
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
            Pending requests ({pendingOffers.length})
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
        <div className="flex items-center gap-3 px-2">
          <Link
            to="/supplier/plants"
            className="text-[12px] font-medium text-[#2f5d3a] hover:underline"
          >
            Find more consumers
          </Link>
          <Link
            to="/supplier/collections"
            className="text-[12px] font-medium text-[#2f5d3a] hover:underline"
          >
            Go to Pickup
          </Link>
        </div>
      </div>

      {activeTab === 'pending' ? (
        <div key="pending" className="animate-tab-panel space-y-4">
          <div className="space-y-3">
            {pendingOffers.map((o) => (
              <OfferThreadCard
                key={o.id}
                offer={o}
                currentOrgId={user?.organizationId}
                counterpartyLabel={o.plantName ?? ''}
              />
            ))}
            {pendingOffers.length === 0 && (
              <div className="rounded-xl border border-black/[0.08] bg-white p-6 text-center text-[13px] text-[#737373]">
                No pending price requests. Pick a consumer to send a request.
              </div>
            )}
          </div>

          {otherOffers.length > 0 && (
            <details className="rounded-xl border border-black/[0.08] bg-white p-4">
              <summary className="cursor-pointer text-[13px] font-medium text-[#525252]">
                Past requests ({otherOffers.length})
              </summary>
              <div className="mt-3 space-y-3">
                {otherOffers.map((o) => (
                  <OfferThreadCard
                    key={o.id}
                    offer={o}
                    currentOrgId={user?.organizationId}
                    counterpartyLabel={o.plantName ?? ''}
                  />
                ))}
              </div>
            </details>
          )}
        </div>
      ) : (
        <div key="orders" className="animate-tab-panel space-y-3">
          {contracts.map((c) => {
            const bookedCol =
              collectionsByContract.get(c.id) ?? collectionsByContract.get(c.contractNumber);
            return (
              <div key={c.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono-tabular text-[12px] text-[#737373]">
                      {c.contractNumber} · {c.categoryName} · {COLLECTION_LABELS[c.collectionMethod] ?? c.collectionMethod}
                    </div>
                    <div className="mt-1 text-[16px] font-medium text-[#171717]">{c.plantName}</div>
                    <p className="mt-1 text-[12px] text-[#525252]">{c.qualityRequirements}</p>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <div className="text-[14px] font-medium text-[#171717]">
                      {c.quantityKg.toLocaleString('en-IN')} kg · ₹{c.pricePerKgInr}/kg
                    </div>
                    <div className="text-[12px] text-[#2f5d3a]">
                      {PRICING_LABELS[c.commercialModel] ?? c.commercialModel}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3">
                  <div>
                    {bookedCol ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#2f5d3a]/25 bg-[#edf4ef] px-2.5 py-1 font-mono-tabular text-[12px] font-medium text-[#1e4027]">
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {COLLECTION_STATUS_LABELS[bookedCol.status] ?? bookedCol.status} ·{' '}
                        {new Date(bookedCol.scheduledDate).toLocaleDateString('en-IN')} ·{' '}
                        {(bookedCol.acceptedKg ?? bookedCol.pickupKg ?? bookedCol.declaredKg).toLocaleString('en-IN')} kg
                      </span>
                    ) : (
                      <span className="text-[12px] text-[#737373]">
                        Order confirmed — no pickup booked yet
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => repeatMutation.mutate(c.id)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/10 px-3 text-[12px] text-[#525252] hover:text-[#171717]"
                    >
                      <Repeat className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Repeat order
                    </button>
                    {bookedCol ? (
                      <Link
                        to="/supplier/collections"
                        className="inline-flex h-8 items-center rounded-lg border border-[#2f5d3a]/30 bg-[#edf4ef] px-3 text-[12px] font-medium text-[#1e4027] hover:bg-[#e1eee5]"
                      >
                        View pickup
                      </Link>
                    ) : (
                      <Link
                        to={`/supplier/collections?contractId=${c.id}`}
                        className="inline-flex h-8 items-center rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white hover:bg-[#254b2e]"
                      >
                        Book pickup
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {contracts.length === 0 && (
            <div className="rounded-xl border border-black/[0.08] bg-white p-6 text-center text-[13px] text-[#737373]">
              No active supply orders yet. Confirm an open request to unlock pickups.
            </div>
          )}
        </div>
      )}
    </SupplierShell>
  );
}

export function SupplierAgreementsPage() {
  return <SupplierOffersPage />;
}

const COLLECTION_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Pickup scheduled',
  ASSIGNED: 'Vehicle assigned',
  PICKED_UP: 'Picked up at site',
  IN_TRANSIT: 'In transit to plant',
  DELIVERED: 'Arrived at consumer gate',
  INSPECTED: 'Weighed & settled',
  CANCELLED: 'Cancelled',
};

export function SupplierCollectionsPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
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
          collectionMethod: string;
          assignedPartyName: string;
          vehicleNumber: string | null;
          driverPhone: string | null;
          declaredKg: number;
          pickupKg: number | null;
          pickupConfirmedAt: string | null;
          receivingKg: number | null;
          deliveredAt: string | null;
          weighbridgeSlipRef: string | null;
          acceptedKg: number | null;
          rejectedKg: number | null;
          physicalDiscrepancyKg: number | null;
          inspectionOutcome: string | null;
          rejectionReason: string | null;
          status: string;
        }>
      >('/collections'),
  });

  const { data: contracts = [] } = useQuery({
    queryKey: ['contracts'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          contractNumber: string;
          status: string;
          quantityKg: number;
          collectionMethod: string;
          plantName: string;
          categoryName: string;
        }>
      >('/contracts'),
  });

  const activeContracts = contracts.filter((c) => c.status === 'ACTIVE');
  const [selectedContractId, setSelectedContractId] = useState(
    () => searchParams.get('contractId') ?? '',
  );
  const targetContract =
    activeContracts.find((c) => c.id === selectedContractId) ?? activeContracts[0];
  const [schedDate, setSchedDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  );
  const [schedKg, setSchedKg] = useState('');
  const [schedNotice, setSchedNotice] = useState<string | null>(null);

  const [pickupKgInput, setPickupKgInput] = useState<Record<string, string>>({});
  const [disputeColId, setDisputeColId] = useState<string | null>(null);
  const [disputeDesc, setDisputeDesc] = useState('');

  const scheduleFromCollections = useMutation({
    mutationFn: () => {
      if (!targetContract) {
        throw new Error('Confirm a supply agreement before booking a pickup.');
      }
      return apiFetch('/collections', {
        method: 'POST',
        body: JSON.stringify({
          contractId: targetContract.id,
          scheduledDate: new Date(schedDate).toISOString(),
          declaredKg: Number(schedKg || targetContract.quantityKg),
          collectionMethod: targetContract.collectionMethod,
          assignedPartyName: `${targetContract.plantName} Scheduled Fleet`,
        }),
      });
    },
    onSuccess: () => {
      setSchedNotice('Pickup slot scheduled. Confirm actual gate weight once the vehicle loads.');
      qc.invalidateQueries({ queryKey: ['collections'] });
      qc.invalidateQueries({ queryKey: ['supplier-overview'] });
    },
  });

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

  const activePickups = collections.filter((c) => c.status !== 'INSPECTED' && c.status !== 'CANCELLED');
  const completedPickups = collections.filter((c) => c.status === 'INSPECTED' || c.status === 'CANCELLED');
  const [pickupTab, setPickupTab] = useState<'active' | 'completed'>('active');
  const [bookOpen, setBookOpen] = useState(() => Boolean(searchParams.get('contractId')));
  const visiblePickups = pickupTab === 'active' ? activePickups : completedPickups;

  return (
    <SupplierShell title="Pickup">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-black/[0.08] bg-white p-1">
            <button
              type="button"
              onClick={() => setPickupTab('active')}
              className={`group inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-[13px] font-medium transition-ui ${
                pickupTab === 'active'
                  ? 'bg-[#2f5d3a] text-white'
                  : 'text-[#525252] hover:text-[#171717]'
              }`}
            >
              <Truck
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  pickupTab === 'active' ? 'animate-icon-pop' : 'group-hover:scale-105'
                }`}
                fill={pickupTab === 'active' ? 'currentColor' : 'none'}
                fillOpacity={pickupTab === 'active' ? 0.25 : 0}
                strokeWidth={pickupTab === 'active' ? 2 : 1.5}
              />
              Active pickups ({activePickups.length})
            </button>
            <button
              type="button"
              onClick={() => setPickupTab('completed')}
              className={`group inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-[13px] font-medium transition-ui ${
                pickupTab === 'completed'
                  ? 'bg-[#2f5d3a] text-white'
                  : 'text-[#525252] hover:text-[#171717]'
              }`}
            >
              <CheckCircle2
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  pickupTab === 'completed' ? 'animate-icon-pop' : 'group-hover:scale-105'
                }`}
                fill={pickupTab === 'completed' ? 'currentColor' : 'none'}
                fillOpacity={pickupTab === 'completed' ? 0.25 : 0}
                strokeWidth={pickupTab === 'completed' ? 2 : 1.5}
              />
              Completed pickups ({completedPickups.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBookOpen((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2f5d3a] px-3.5 text-[13px] font-medium text-white hover:bg-[#254b2e]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            {bookOpen ? 'Hide booking form' : 'Book pickup'}
          </button>
        </div>

        {schedNotice && (
          <div className="rounded-lg border border-[#15803d]/25 bg-[#edf7f0] p-3 text-[13px] text-[#15803d]">
            {schedNotice}
          </div>
        )}

        {bookOpen && (
          <div className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-medium text-[#171717]">Book a pickup</h3>
              {activeContracts.length === 0 && (
                <div className="flex flex-wrap gap-2">
                  <Link
                    to="/supplier/plants"
                    className="inline-flex h-8 items-center rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white hover:bg-[#254b2e]"
                  >
                    Find Consumers
                  </Link>
                  <Link
                    to="/supplier/offers"
                    className="inline-flex h-8 items-center rounded-lg border border-black/10 px-3 text-[12px] text-[#171717] hover:bg-[#f4f4f5]"
                  >
                    Open Deals
                  </Link>
                </div>
              )}
            </div>

            {activeContracts.length > 0 ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSchedNotice(null);
                  scheduleFromCollections.mutate();
                }}
                className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:items-end"
              >
                <SelectField
                  label="Confirmed deal"
                  value={targetContract?.id ?? ''}
                  onChange={(val) => {
                    setSelectedContractId(val);
                    const found = activeContracts.find((c) => c.id === val);
                    if (found) setSchedKg(String(found.quantityKg));
                  }}
                  options={activeContracts.map((c) => ({
                    value: c.id,
                    label: `${c.plantName} · ${c.categoryName}`,
                  }))}
                />
                <div>
                  <label className="block text-[12px] font-medium text-[#525252]">Pickup date &amp; time</label>
                  <input
                    type="datetime-local"
                    required
                    value={schedDate}
                    onChange={(e) => setSchedDate(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#525252]">Estimated weight (kg)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={schedKg || String(targetContract?.quantityKg ?? '')}
                    onChange={(e) => setSchedKg(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={scheduleFromCollections.isPending}
                  className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white hover:bg-[#254b2e] disabled:opacity-60"
                >
                  {scheduleFromCollections.isPending ? 'Booking...' : 'Confirm pickup'}
                </button>
              </form>
            ) : (
              <p className="mt-2 text-[13px] text-[#737373]">
                Confirm a deal with a biogas consumer first to unlock pickup booking.
              </p>
            )}
          </div>
        )}

        {/* Selected tab list */}
        <div key={pickupTab} className="animate-tab-panel space-y-3">
          {visiblePickups.map((c) => {
            const fmtDateTime = (iso: string | null) =>
              iso
                ? new Date(iso).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : null;

            return pickupTab === 'active' ? (
              <div key={c.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono-tabular text-[12px] text-[#737373]">
                      {c.orderNumber} · {c.contractNumber} · {c.categoryName}
                    </div>
                    <h3 className="mt-1 text-[16px] font-medium text-[#171717]">{c.plantName}</h3>
                  </div>
                  <span className="rounded border border-[#2f5d3a]/25 bg-[#edf4ef] px-2.5 py-0.5 font-mono-tabular text-[12px] text-[#1e4027]">
                    {COLLECTION_STATUS_LABELS[c.status] ?? c.status}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-[#fafafa] px-3 py-2.5 text-[12px] text-[#525252]">
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[#171717]">
                    <Clock className="h-3.5 w-3.5 text-[#737373]" strokeWidth={1.5} />
                    {fmtDateTime(c.scheduledDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5 text-[#737373]" strokeWidth={1.5} />
                    {COLLECTION_LABELS[c.collectionMethod] ?? c.collectionMethod} · {c.assignedPartyName}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                    <Scale className="h-3.5 w-3.5 text-[#737373]" strokeWidth={1.5} />
                    {c.pickupKg !== null
                      ? `${c.pickupKg.toLocaleString('en-IN')} kg confirmed`
                      : `${c.declaredKg.toLocaleString('en-IN')} kg est.`}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3">
                  {c.status === 'SCHEDULED' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="text-[12px] text-[#525252]">Actual gate kg</label>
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
                        className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white hover:bg-[#254b2e]"
                      >
                        Confirm pickup weight
                      </button>
                    </div>
                  ) : (
                    <div className="font-mono-tabular text-[12px] text-[#525252]">
                      Gate pickup confirmed: {(c.pickupKg ?? c.declaredKg).toLocaleString('en-IN')} kg
                    </div>
                  )}

                  {disputeColId === c.id ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        value={disputeDesc}
                        onChange={(e) => setDisputeDesc(e.target.value)}
                        placeholder="Describe issue (min 10 chars)"
                        className="h-8 flex-1 rounded-lg border border-black/12 px-2.5 text-[13px]"
                      />
                      <button
                        type="button"
                        onClick={() => raiseDispute.mutate(c.id)}
                        className="h-8 rounded-lg bg-[#b45309] px-3 text-[12px] font-medium text-white"
                      >
                        Submit
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDisputeColId(c.id)}
                      className="text-[12px] text-[#737373] hover:text-[#b45309] hover:underline"
                    >
                      Report issue
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div key={c.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono-tabular text-[12px] text-[#737373]">
                      {c.orderNumber} · {c.contractNumber} · {c.categoryName}
                    </div>
                    <h3 className="mt-1 text-[16px] font-medium text-[#171717]">{c.plantName}</h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <Link
                      to="/supplier/transactions"
                      className="text-[12px] font-medium text-[#2f5d3a] hover:underline"
                    >
                      View payment
                    </Link>
                    <span className="rounded border border-[#2f5d3a]/25 bg-[#edf4ef] px-2.5 py-0.5 font-mono-tabular text-[12px] text-[#1e4027]">
                      {COLLECTION_STATUS_LABELS[c.status] ?? c.status}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-[#fafafa] px-3 py-2.5 text-[12px] text-[#525252]">
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[#171717]">
                    <Clock className="h-3.5 w-3.5 text-[#737373]" strokeWidth={1.5} />
                    {fmtDateTime(c.scheduledDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                    <Scale className="h-3.5 w-3.5 text-[#737373]" strokeWidth={1.5} />
                    {(c.acceptedKg ?? c.pickupKg ?? c.declaredKg).toLocaleString('en-IN')} kg{' '}
                    {c.acceptedKg !== null ? 'accepted' : 'logged'}
                  </span>
                  {c.deliveredAt && (
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#2f5d3a]" strokeWidth={1.5} />
                      {fmtDateTime(c.deliveredAt)}
                    </span>
                  )}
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
                      <p className="mt-2 text-[12px] text-[#dc2626]">
                        Note: {c.rejectionReason}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {visiblePickups.length === 0 && (
            <div className="rounded-xl border border-black/[0.08] bg-white p-8 text-center text-[13px] text-[#737373]">
              {pickupTab === 'active'
                ? 'No active pickups scheduled right now.'
                : 'No completed pickups yet.'}
            </div>
          )}
        </div>
      </div>
    </SupplierShell>
  );
}

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending payout',
  SETTLED: 'Settled',
  WAIVED: 'Free pickup (₹0)',
};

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
          paidTotalInr?: number;
          paymentRecords?: Array<{
            paidAmountInr: number;
            paymentReference: string;
            paymentMethod: string;
            paidAt: string;
          }>;
          paymentStatus: string;
        }>
      >('/transactions'),
  });

  const totalSettled = txns.reduce((sum, t) => sum + (t.paidTotalInr ?? 0), 0);
  const totalPending = txns
    .filter((t) => t.paymentStatus === 'PENDING')
    .reduce((sum, t) => sum + Math.max(0, t.netSupplierAmountInr - (t.paidTotalInr ?? 0)), 0);

  return (
    <SupplierShell title="Payments">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="text-[13px] text-[#737373]">Total received</div>
            <div className="mt-2 font-mono-tabular text-[26px] font-medium leading-none text-[#2f5d3a]">
              ₹{totalSettled.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="text-[13px] text-[#737373]">Pending payout</div>
            <div className="mt-2 font-mono-tabular text-[26px] font-medium leading-none text-[#171717]">
              ₹{totalPending.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="text-[13px] text-[#737373]">Inspected batches billed</div>
            <div className="mt-2 font-mono-tabular text-[26px] font-medium leading-none text-[#171717]">
              {txns.length}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-black/[0.08] bg-[#fafafa] text-[#737373]">
              <tr>
                <th className="px-4 py-3 font-medium">Transaction</th>
                <th className="px-4 py-3 font-medium">Biogas consumer</th>
                <th className="px-4 py-3 font-medium">Pricing terms</th>
                <th className="px-4 py-3 text-right font-medium">Accepted kg</th>
                <th className="px-4 py-3 text-right font-medium">Transport</th>
                <th className="px-4 py-3 text-right font-medium">Net payout (₹)</th>
                <th className="px-4 py-3 font-medium">Payment reference</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {txns.map((t) => {
                const latestPay = t.paymentRecords?.[0];
                return (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-mono-tabular">
                      <div className="font-medium text-[#171717]">{t.transactionNumber}</div>
                      <div className="text-[11px] text-[#737373]">{t.orderNumber}</div>
                    </td>
                    <td className="px-4 py-3">{t.plantName}</td>
                    <td className="px-4 py-3 text-[12px] text-[#525252]">
                      {PRICING_LABELS[t.commercialModel] ?? t.commercialModel}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular">{t.acceptedKg.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular">
                      ₹{t.transportSupplierInr.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-medium text-[#171717]">
                      ₹{t.netSupplierAmountInr.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[12px] text-[#525252]">
                      {latestPay
                        ? `${latestPay.paymentMethod} · ${latestPay.paymentReference}`
                        : 'Awaiting transfer'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 font-mono-tabular text-[11px] ${t.paymentStatus === 'SETTLED'
                          ? 'border-[#2f5d3a]/25 bg-[#edf4ef] text-[#1e4027]'
                          : 'border-black/10 bg-[#fafafa] text-[#525252]'
                          }`}
                      >
                        {PAYMENT_STATUS_LABELS[t.paymentStatus] ?? t.paymentStatus}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {txns.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#737373]">
                    No settlements yet. Payout records appear automatically once a pickup is weighed and inspected.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
          Documents remain private to your organization and WasteInEnergyOut verification reviewers.
        </p>
        <VerificationStrip
          status={data?.org.verificationStatus ?? 'NOT_SUBMITTED'}
          badges={data?.badges ?? []}
        />

        <div className="mt-6 grid gap-3 border-t border-black/[0.08] pt-5 sm:grid-cols-3 sm:items-start">
          <SelectField
            value={docType}
            onChange={setDocType}
            options={[
              { value: 'GST_OR_SHOP_ACT', label: 'GST / Shop Act License' },
              { value: 'FSSAI_REGISTRATION', label: 'FSSAI Certificate' },
              { value: 'BUSINESS_ADDRESS_PROOF', label: 'Utility / Premises Proof' },
            ]}
          />
          <input
            value={docNum}
            onChange={(e) => setDocNum(e.target.value)}
            placeholder="Masked ref (e.g. 29AA***123)"
            className="h-9 rounded-lg border border-black/12 px-3 font-mono-tabular text-[13px]"
          />
          <PhotoUploadControl
            variant="compact"
            label="Upload private document"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onSelectFile={(f) => void upload(f)}
          />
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
            Invite nearby commercial kitchens, mandis, or food units in Bangalore.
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
            <h2 className="text-[16px] font-medium text-[#171717]">Bangalore Support Desk</h2>
            <p className="mt-1 text-[13px] text-[#525252]">
              Phone: <span className="font-mono-tabular">+91 80 4100 1100</span> · Email: support@wasteinenergyout.in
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
