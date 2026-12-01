import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  ClipboardList,
  FileText,
  History,
  LayoutDashboard,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AppShell, type NavGroup } from '../../components/AppShell';
import { VerificationStrip } from '../../components/VerificationStrip';
import { apiFetch } from '../../lib/api';

const ADMIN_NAV: NavGroup[] = [
  {
    label: 'Marketplace',
    items: [
      { to: '/admin', label: 'Analytics & KPIs', icon: LayoutDashboard, end: true },
      { to: '/admin/organizations', label: 'Organizations', icon: Building2 },
      { to: '/admin/verifications', label: 'Verification Queue', icon: ShieldCheck },
      { to: '/admin/listings', label: 'Listing Moderation', icon: FileText },
    ],
  },
  {
    label: 'Field ops & trust',
    items: [
      { to: '/admin/leads', label: 'Leads & Callbacks', icon: ClipboardList },
      { to: '/admin/assisted-onboarding', label: 'Assisted Onboarding', icon: UserPlus },
      { to: '/admin/disputes', label: 'Disputes', icon: AlertTriangle },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: History },
    ],
  },
];

function AdminShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <AppShell title={title} groups={ADMIN_NAV}>
      {children}
    </AppShell>
  );
}

export function AdminOverviewPage() {
  const { data } = useQuery({
    queryKey: ['admin-kpis'],
    queryFn: () =>
      apiFetch<{
        kpis: {
          northStarAcceptedKg: number;
          verifiedSuppliers: number;
          totalSuppliers: number;
          verifiedPlants: number;
          activeListings: number;
          totalContracts: number;
          completedCollections: number;
          openDisputes: number;
          totalLeads: number;
        };
        liquidityByCategory: Array<{
          categoryName: string;
          activeListings: number;
          acceptingPlants: number;
        }>;
      }>('/admin/analytics/kpis'),
  });

  const k = data?.kpis;

  return (
    <AdminShell title="Platform operations & KPIs">
      <div className="rounded-xl border border-black/[0.08] bg-white p-6">
        <div className="text-[13px] text-[#737373]">North Star Metric · Accepted organic feedstock</div>
        <div className="mt-2 font-mono-tabular text-[36px] font-medium leading-none text-[#2f5d3a]">
          {(k?.northStarAcceptedKg ?? 0).toLocaleString('en-IN')} kg
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Verified suppliers', `${k?.verifiedSuppliers ?? 0} / ${k?.totalSuppliers ?? 0}`],
          ['Verified plants', String(k?.verifiedPlants ?? 0)],
          ['Supply contracts', String(k?.totalContracts ?? 0)],
          ['Open disputes', String(k?.openDisputes ?? 0)],
        ].map(([label, val]) => (
          <div key={label} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="text-[13px] text-[#737373]">{label}</div>
            <div className="mt-2 font-mono-tabular text-[26px] font-medium leading-none text-[#171717]">
              {val}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-black/[0.08] bg-white p-5">
        <h2 className="text-[15px] font-medium text-[#171717]">Bangalore liquidity by category</h2>
        <p className="mt-1 text-[12px] text-[#737373]">
          Verify accepting plants exist in each feedstock category before launching supplier acquisition campaigns.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-black/[0.08] text-[#737373]">
              <tr>
                <th className="py-2 font-medium">Feedstock category</th>
                <th className="py-2 text-right font-medium">Active listings</th>
                <th className="py-2 text-right font-medium">Accepting plants</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {data?.liquidityByCategory.map((row) => (
                <tr key={row.categoryName}>
                  <td className="py-2.5 font-medium text-[#171717]">{row.categoryName}</td>
                  <td className="py-2.5 text-right font-mono-tabular">{row.activeListings}</td>
                  <td className="py-2.5 text-right font-mono-tabular">{row.acceptingPlants}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

export function AdminOrganizationsVerificationPage({ mode }: { mode: 'orgs' | 'verify' }) {
  const qc = useQueryClient();
  const { data: orgs = [] } = useQuery({
    queryKey: ['admin-orgs'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          name: string;
          orgType: string;
          city: string;
          verificationStatus: string;
          isSuspended: boolean;
          badges: string[];
          documentCount: number;
        }>
      >('/admin/organizations'),
  });

  const reviewMutation = useMutation({
    mutationFn: (orgId: string) =>
      apiFetch(`/admin/verifications/${orgId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'VERIFIED',
          badgesGranted: ['CONTACT_VERIFIED', 'BUSINESS_VERIFIED', 'LOCATION_VERIFIED', 'DOCUMENTS_REVIEWED'],
          reviewNotes: 'Reviewed and approved by Bangalore operations admin',
        }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-orgs'] }),
  });

  const suspendMutation = useMutation({
    mutationFn: ({ id, isSuspended }: { id: string; isSuspended: boolean }) =>
      apiFetch(`/admin/organizations/${id}/suspend`, {
        method: 'POST',
        body: JSON.stringify({ isSuspended, reason: 'Admin moderation action' }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-orgs'] }),
  });

  return (
    <AdminShell title={mode === 'verify' ? 'Organization verification queue' : 'Organizations'}>
      <div className="space-y-3">
        {orgs.map((o) => (
          <div key={o.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-[12px] text-[#737373]">
                  {o.orgType} · {o.city} · {o.documentCount} documents
                </div>
                <div className="mt-1 text-[16px] font-medium text-[#171717]">{o.name}</div>
                <div className="mt-2">
                  <VerificationStrip
                    status={o.isSuspended ? 'SUSPENDED' : o.verificationStatus}
                    badges={o.badges.map((b) => ({ badge: b }))}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                {o.verificationStatus !== 'VERIFIED' && (
                  <button
                    type="button"
                    onClick={() => reviewMutation.mutate(o.id)}
                    className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white"
                  >
                    Approve verification
                  </button>
                )}
                {o.orgType !== 'PLATFORM' && (
                  <button
                    type="button"
                    onClick={() => suspendMutation.mutate({ id: o.id, isSuspended: !o.isSuspended })}
                    className="h-8 rounded-lg border border-black/10 px-3 text-[12px] text-[#525252]"
                  >
                    {o.isSuspended ? 'Unsuspend' : 'Suspend'}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}

export function AdminLeadsPage() {
  const qc = useQueryClient();
  const { data: leads = [] } = useQuery({
    queryKey: ['admin-leads'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          businessName: string;
          contactPerson: string;
          phone: string;
          location: string;
          wasteCategory: string | null;
          estimatedQuantityKg: number | null;
          status: string;
        }>
      >('/admin/leads'),
  });

  const updateLead = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/admin/leads/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-leads'] }),
  });

  return (
    <AdminShell title="Leads & callback queue">
      <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-black/[0.08] bg-[#fafafa] text-[#737373]">
            <tr>
              <th className="px-4 py-3 font-medium">Business</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 font-medium">Location</th>
              <th className="px-4 py-3 text-right font-medium">Est. kg/day</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06]">
            {leads.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-medium text-[#171717]">{l.businessName}</td>
                <td className="px-4 py-3">
                  <div>{l.contactPerson}</div>
                  <div className="font-mono-tabular text-[12px] text-[#737373]">{l.phone}</div>
                </td>
                <td className="px-4 py-3">{l.location}</td>
                <td className="px-4 py-3 text-right font-mono-tabular">
                  {l.estimatedQuantityKg ?? '—'}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={l.status}
                    onChange={(e) => updateLead.mutate({ id: l.id, status: e.target.value })}
                    className="h-8 rounded-md border border-black/12 bg-white px-2 font-mono-tabular text-[12px]"
                  >
                    {['NEW', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'ONBOARDING', 'CONVERTED', 'NOT_INTERESTED'].map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ),
                    )}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

export function AdminAssistedOnboardingPage() {
  const { data: categories = [] } = useQuery({
    queryKey: ['feedstock-categories'],
    queryFn: () => apiFetch<Array<{ id: string; name: string }>>('/feedstock-categories', { skipAuth: true }),
  });

  const [form, setForm] = useState({
    businessName: '',
    contactPerson: '',
    phone: '+91',
    businessType: 'RESTAURANT',
    locality: 'Indiranagar',
    categoryId: '',
    typicalQuantityKg: '350',
    consentRecorded: true,
  });
  const [createdOrgId, setCreatedOrgId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch<{ organizationId: string }>('/admin/assisted-onboarding', {
        method: 'POST',
        body: JSON.stringify({
          businessName: form.businessName,
          contactPerson: form.contactPerson,
          phone: form.phone,
          businessType: form.businessType,
          city: 'Bangalore',
          locality: form.locality,
          latitude: 12.9719,
          longitude: 77.6412,
          consentRecorded: true,
          categoryId: form.categoryId || categories[0]?.id,
          typicalQuantityKg: Number(form.typicalQuantityKg),
          frequency: 'DAILY',
          publishInitialListing: true,
        }),
      }),
    onSuccess: (res) => {
      setCreatedOrgId(res.organizationId);
      setForm((f) => ({ ...f, businessName: '', contactPerson: '' }));
    },
  });

  return (
    <AdminShell title="Assisted supplier onboarding">
      <div className="max-w-2xl rounded-xl border border-black/[0.08] bg-white p-6">
        <h2 className="text-[16px] font-medium text-[#171717]">Create supplier profile with consent</h2>
        <p className="mt-1 text-[13px] text-[#737373]">
          Field operations can onboard offline waste generators after recording verbal or written consent.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="mt-5 grid gap-4 sm:grid-cols-2"
        >
          <input
            required
            placeholder="Business name"
            value={form.businessName}
            onChange={(e) => setForm({ ...form, businessName: e.target.value })}
            className="h-9 rounded-lg border border-black/12 px-3 text-[13px]"
          />
          <input
            required
            placeholder="Contact person"
            value={form.contactPerson}
            onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            className="h-9 rounded-lg border border-black/12 px-3 text-[13px]"
          />
          <input
            required
            placeholder="Phone (+91...)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="h-9 rounded-lg border border-black/12 px-3 font-mono-tabular text-[13px]"
          />
          <input
            required
            placeholder="Locality"
            value={form.locality}
            onChange={(e) => setForm({ ...form, locality: e.target.value })}
            className="h-9 rounded-lg border border-black/12 px-3 text-[13px]"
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
          <input
            type="number"
            value={form.typicalQuantityKg}
            onChange={(e) => setForm({ ...form, typicalQuantityKg: e.target.value })}
            placeholder="Daily kg"
            className="h-9 rounded-lg border border-black/12 px-3 font-mono-tabular text-[13px]"
          />
          <label className="sm:col-span-2 flex items-center gap-2 text-[13px] text-[#171717]">
            <input type="checkbox" checked={form.consentRecorded} readOnly />
            Business representative confirmed consent to publish initial profile &amp; listing
          </label>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="h-9 rounded-lg bg-[#2f5d3a] px-4 text-[13px] font-medium text-white sm:col-span-2"
          >
            {mutation.isPending ? 'Onboarding...' : 'Create supplier & initial listing'}
          </button>
        </form>

        {createdOrgId && (
          <div className="mt-4 rounded-lg border border-[#15803d]/25 bg-[#edf7f0] p-3 text-[13px] text-[#15803d]">
            Supplier created (Organization ID: <span className="font-mono-tabular">{createdOrgId}</span>).
          </div>
        )}
      </div>
    </AdminShell>
  );
}

export function AdminDisputesListingsAuditPage({ mode }: { mode: 'disputes' | 'listings' | 'audit' }) {
  const qc = useQueryClient();

  const { data: disputes = [] } = useQuery({
    queryKey: ['disputes'],
    enabled: mode === 'disputes',
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          disputeNumber: string;
          orderNumber: string;
          raisedByOrgName: string;
          againstOrgName: string;
          category: string;
          description: string;
          status: string;
        }>
      >('/disputes'),
  });

  const { data: listings = [] } = useQuery({
    queryKey: ['admin-listings'],
    enabled: mode === 'listings',
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          title: string;
          supplierName: string;
          categoryName: string;
          quantityKg: number;
          status: string;
        }>
      >('/admin/listings'),
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['admin-audit-logs'],
    enabled: mode === 'audit',
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          action: string;
          entityType: string;
          actorName: string | null;
          actorOrgName: string | null;
          createdAt: string;
        }>
      >('/admin/audit-logs'),
  });

  const resolveDispute = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/disputes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'RESOLVED',
          resolutionNotes: 'Reviewed weighbridge evidence and issued final reconciliation note.',
        }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['disputes'] }),
  });

  const moderateListing = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/admin/listings/${id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-listings'] }),
  });

  return (
    <AdminShell
      title={
        mode === 'disputes'
          ? 'Dispute resolution'
          : mode === 'listings'
            ? 'Listing moderation'
            : 'Immutable audit logs'
      }
    >
      {mode === 'disputes' && (
        <div className="space-y-3">
          {disputes.map((d) => (
            <div key={d.id} className="rounded-xl border border-black/[0.08] bg-white p-5">
              <div className="flex items-center justify-between font-mono-tabular text-[12px] text-[#737373]">
                <span>{d.disputeNumber} · {d.orderNumber} · {d.category}</span>
                <span>{d.status}</span>
              </div>
              <div className="mt-1 text-[14px] font-medium text-[#171717]">
                {d.raisedByOrgName} vs {d.againstOrgName}
              </div>
              <p className="mt-1 text-[13px] text-[#525252]">{d.description}</p>
              {d.status !== 'RESOLVED' && d.status !== 'CLOSED' && (
                <button
                  type="button"
                  onClick={() => resolveDispute.mutate(d.id)}
                  className="mt-3 h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white"
                >
                  Mark resolved
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {mode === 'listings' && (
        <div className="space-y-3">
          {listings.map((l) => (
            <div key={l.id} className="flex items-center justify-between rounded-xl border border-black/[0.08] bg-white p-4 text-[13px]">
              <div>
                <div className="font-medium text-[#171717]">{l.title}</div>
                <div className="text-[#737373]">
                  {l.supplierName} · {l.categoryName} · {l.quantityKg} kg
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-[12px]">{l.status}</span>
                <button
                  type="button"
                  onClick={() =>
                    moderateListing.mutate({ id: l.id, status: l.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' })
                  }
                  className="h-8 rounded-lg border border-black/10 px-3 text-[12px]"
                >
                  {l.status === 'ACTIVE' ? 'Pause' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'audit' && (
        <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-black/[0.08] bg-[#fafafa] text-[#737373]">
              <tr>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Entity</th>
                <th className="px-4 py-3 font-medium">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 font-mono-tabular text-[12px]">
                    {new Date(l.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 font-mono-tabular text-[12px] text-[#171717]">
                    {l.action}
                  </td>
                  <td className="px-4 py-2.5 font-mono-tabular text-[12px] text-[#525252]">
                    {l.entityType}
                  </td>
                  <td className="px-4 py-2.5 text-[#525252]">
                    {l.actorName ?? 'System'} {l.actorOrgName ? `(${l.actorOrgName})` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
