import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, FileCheck2, MapPin, Scale, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../../components/PublicLayout';
import { ReconciliationLedger } from '../../components/ReconciliationLedger';
import { VerificationStrip } from '../../components/VerificationStrip';
import { apiFetch } from '../../lib/api';

interface PilotSummary {
  region: string;
  counts: {
    verifiedPlants: number;
    feedstockCategories: number;
    totalAcceptedKg: number;
  };
  sampleReconciliation: {
    orderNumber: string;
    supplierName: string;
    supplierCity: string;
    plantName: string;
    categoryName: string;
    declaredKg: number;
    pickupKg: number | null;
    receivingKg: number;
    acceptedKg: number;
    rejectedKg: number;
    physicalDiscrepancyKg: number;
    commercialModel: string;
    netSupplierAmountInr: number;
  } | null;
}

export function HomePage() {
  const { data: summary } = useQuery({
    queryKey: ['public-pilot-summary'],
    queryFn: () => apiFetch<PilotSummary>('/public/pilot-summary', { skipAuth: true }),
    retry: 1,
  });

  const sample = summary?.sampleReconciliation ?? {
    orderNumber: 'COL-2026-0001',
    supplierName: 'Deccan Courtyard Hotel & Kitchen',
    supplierCity: 'Wakad, PCMC',
    plantName: 'Sahyadri CBG Chakan Unit',
    categoryName: 'Food waste',
    declaredKg: 1000,
    pickupKg: 990,
    receivingKg: 980,
    acceptedKg: 900,
    rejectedKg: 80,
    physicalDiscrepancyKg: 20,
    commercialModel: 'PAID_SUPPLY',
    netSupplierAmountInr: 1620,
  };

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-8 sm:px-6 lg:pt-20">
        <div className="max-w-3xl animate-enter">
          <div className="inline-flex items-center gap-2 rounded-md border border-black/10 bg-[#fdfbf7] px-2.5 py-1 font-mono-tabular text-[12px] text-[#5e554a]">
            <MapPin className="h-3.5 w-3.5 text-[#2f5d3a]" strokeWidth={1.5} />
            Pune &amp; PCMC Pilot Exchange
          </div>

          <h1 className="font-serif-display mt-5 text-[42px] leading-[1.04] tracking-[-0.02em] text-[#1f1b16] sm:text-[60px]">
            Turn your organic waste into a managed resource
          </h1>

          <p className="mt-5 max-w-2xl text-[18px] leading-[28px] text-[#5e554a]">
            Discover suitable commercial biogas and CBG plants, arrange reliable collection, and track weighed quantities and settlement across every transaction.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/register"
              className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#2f5d3a] px-5 text-[15px] font-medium text-white transition-ui hover:bg-[#254b2e]"
            >
              List Your Organic Waste
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
            <Link
              to="/plants"
              className="inline-flex h-12 items-center rounded-lg border border-black/12 bg-[#fdfbf7] px-5 text-[15px] font-medium text-[#1f1b16] transition-ui hover:bg-[#efe9df]"
            >
              Find a Biogas Plant
            </Link>
          </div>

          <p className="mt-4 text-[13px] leading-5 text-[#7b7266]">
            Acceptance, commercial terms, and pickup availability depend on plant technical criteria, material quality, batch quantity, location, and capacity.
          </p>
        </div>

        {/* Product Moment: Live Dispatch & Weighbridge Manifest rising from bottom */}
        <div className="mt-12 rounded-2xl border border-black/10 bg-[#ffffff] p-5 shadow-[0_8px_24px_rgba(31,27,22,0.06)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/[0.08] pb-4">
            <div>
              <div className="flex items-center gap-2 font-mono-tabular text-[12px] text-[#737373]">
                <span>{sample.orderNumber}</span>
                <span>·</span>
                <span>{sample.categoryName}</span>
                <span>·</span>
                <span>{sample.commercialModel.replaceAll('_', ' ')}</span>
              </div>
              <div className="mt-1 text-[17px] font-medium text-[#171717]">
                {sample.supplierName} → {sample.plantName}
              </div>
            </div>

            <VerificationStrip
              status="VERIFIED"
              badges={[
                { badge: 'CONTACT_VERIFIED' },
                { badge: 'BUSINESS_VERIFIED' },
                { badge: 'LOCATION_VERIFIED' },
                { badge: 'DOCUMENTS_REVIEWED' },
                { badge: 'REGULATORY_REVIEWED' },
              ]}
            />
          </div>

          <div className="mt-4">
            <ReconciliationLedger
              declaredKg={sample.declaredKg}
              pickupKg={sample.pickupKg}
              receivingKg={sample.receivingKg}
              acceptedKg={sample.acceptedKg}
              rejectedKg={sample.rejectedKg}
              physicalDiscrepancyKg={sample.physicalDiscrepancyKg}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#525252]">
            <span>
              Physical transit shortfall ({sample.physicalDiscrepancyKg} kg) is recorded separately from quality rejection ({sample.rejectedKg} kg).
            </span>
            <span className="font-mono-tabular font-medium text-[#171717]">
              Net supplier settlement: ₹{sample.netSupplierAmountInr.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </section>

      {/* Three Core Capabilities */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="max-w-xl">
          <h2 className="text-[28px] font-medium leading-tight tracking-[-0.015em] text-[#1f1b16]">
            Built for commercial waste generators first
          </h2>
          <p className="mt-2 text-[15px] leading-6 text-[#5e554a]">
            BioSetu coordinates discovery, negotiation, pickup scheduling, and weight reconciliation without operating trucks or biogas plants itself.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-black/10 bg-[#fdfbf7] p-6">
            <MapPin className="h-5 w-5 text-[#2f5d3a]" strokeWidth={1.5} />
            <h3 className="mt-4 text-[17px] font-medium text-[#1f1b16]">Verified plant matching</h3>
            <p className="mt-2 text-[14px] leading-6 text-[#5e554a]">
              Filter verified Pune and PCMC biogas plants by accepted feedstock category, batch quantity, service radius, and collection method.
            </p>
          </div>

          <div className="rounded-xl border border-black/10 bg-[#fdfbf7] p-6">
            <Truck className="h-5 w-5 text-[#2f5d3a]" strokeWidth={1.5} />
            <h3 className="mt-4 text-[17px] font-medium text-[#1f1b16]">Structured collection &amp; proof</h3>
            <p className="mt-2 text-[14px] leading-6 text-[#5e554a]">
              Coordinate plant pickup, supplier delivery, or third-party transport with pickup confirmation, weighbridge slips, and receiving logs.
            </p>
          </div>

          <div className="rounded-xl border border-black/10 bg-[#fdfbf7] p-6">
            <Scale className="h-5 w-5 text-[#2f5d3a]" strokeWidth={1.5} />
            <h3 className="mt-4 text-[17px] font-medium text-[#1f1b16]">Transparent weight &amp; settlement</h3>
            <p className="mt-2 text-[14px] leading-6 text-[#5e554a]">
              Every transaction separates material price, disposal fee, and transport charges, with immutable inspection records and dispute review.
            </p>
          </div>
        </div>
      </section>

      {/* Four Supplier Motivations */}
      <section className="border-y border-black/10 bg-[#fdfbf7]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="text-[28px] font-medium leading-tight tracking-[-0.015em] text-[#1f1b16]">
                Every commercial arrangement supported
              </h2>
              <p className="mt-3 text-[15px] leading-6 text-[#5e554a]">
                Whether your kitchen generates high-energy food slurry or your mandi needs reliable daily clearance, terms are agreed explicitly before pickup.
              </p>
              <Link
                to="/how-it-works"
                className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#2f5d3a] hover:underline"
              >
                Explore the 13-step supplier workflow
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  title: 'Sell suitable feedstock',
                  body: 'Receive per-kg payment when high-value segregated organics match active plant procurement demand.',
                  tag: 'PAID_SUPPLY',
                },
                {
                  title: 'Supply at zero material cost',
                  body: 'Transfer segregated organics for free while saving landfill haulage and ensuring compliant processing.',
                  tag: 'FREE_SUPPLY',
                },
                {
                  title: 'Pay an agreed disposal fee',
                  body: 'Secure documented processing for low-yield or moisture-heavy streams at transparent per-kg rates.',
                  tag: 'DISPOSAL_FEE',
                },
                {
                  title: 'Prefer assisted onboarding',
                  body: 'Speak directly with our Pune field operations desk to verify your site and publish your first listing.',
                  tag: 'ASSISTED',
                },
              ].map((card) => (
                <div key={card.tag} className="rounded-xl border border-black/10 bg-[#f7f4ee] p-5">
                  <div className="font-mono-tabular text-[11px] text-[#7b7266]">{card.tag}</div>
                  <div className="mt-1.5 text-[16px] font-medium text-[#1f1b16]">{card.title}</div>
                  <p className="mt-1.5 text-[14px] leading-5 text-[#5e554a]">{card.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Assisted Onboarding Callout */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-6 rounded-2xl border border-black/10 bg-[#fdfbf7] p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#2f5d3a]">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
              Granular verification, never vague badges
            </div>
            <h2 className="mt-2 text-[24px] font-medium text-[#1f1b16]">
              Prefer speaking with our Pune onboarding team before listing
            </h2>
            <p className="mt-2 max-w-2xl text-[14px] leading-6 text-[#5e554a]">
              Request a callback or share your waste profile over phone or WhatsApp. Our field operations team confirms local plant capacity before onboarding your location.
            </p>
            <div className="mt-4 flex flex-wrap gap-4 text-[13px] text-[#5e554a]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#2f5d3a]" strokeWidth={1.5} />
                {summary?.counts.verifiedPlants ?? 2} verified Pune/PCMC plants active
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileCheck2 className="h-4 w-4 text-[#2f5d3a]" strokeWidth={1.5} />
                {summary?.counts.feedstockCategories ?? 6} standardized feedstock categories
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            <Link
              to="/contact"
              className="inline-flex h-11 items-center rounded-lg bg-[#1f1b16] px-5 text-[14px] font-medium text-white transition-ui hover:bg-black"
            >
              Request Callback
            </Link>
            <Link
              to="/suitable-waste"
              className="inline-flex h-11 items-center rounded-lg border border-black/12 bg-white px-5 text-[14px] font-medium text-[#1f1b16] transition-ui hover:bg-[#efe9df]"
            >
              Check Waste Suitability
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
