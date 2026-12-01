import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  Check,
  MessageSquare,
  Phone,
  Printer,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useParams } from 'react-router-dom';
import { PublicLayout } from '../../components/PublicLayout';
import { ReconciliationLedger } from '../../components/ReconciliationLedger';
import { VerificationStrip } from '../../components/VerificationStrip';
import { apiFetch } from '../../lib/api';

interface FeedstockCategory {
  id: string;
  parentId: string | null;
  slug: string;
  name: string;
  description: string;
  examples: string;
  segregationGuidance: string;
  contaminationRisks: string;
}

interface PublicPlant {
  id: string;
  plantName: string;
  plantType: string;
  dailyCapacityKg: number;
  serviceRadiusKm: number;
  locality: string;
  city: string;
  operationalHours: string;
  weighbridgeAvailable: boolean;
  supportedCollectionMethods: string[];
  commercialModelsSupported: string[];
  verificationStatus: string;
  badges: Array<{ badge: string; explanation: string }>;
  acceptedCategories: string[];
}

export function HowItWorksPage() {
  const steps = [
    ['1. Awareness', 'Learn how commercial biogas plants evaluate organic waste and how transactions work.'],
    ['2. Education', 'Review waste suitability, segregation standards, and contamination risks.'],
    ['3. Registration', 'Create an account with Phone OTP or Email & Password in under two minutes.'],
    ['4. Business verification', 'Submit business details and documents so plants see verified identity checks.'],
    ['5. Waste generation profile', 'Record your typical daily or weekly output separately from immediate stock.'],
    ['6. Publish a waste listing', 'Advertise currently available feedstock quantity, dates, storage, and preferences.'],
    ['7. Discover biogas plants', 'Filter verified plants by distance, accepted categories, and commercial model.'],
    ['8. Offers and negotiation', 'Send or receive structured offers, counteroffer terms, and view full history.'],
    ['9. Confirm supply agreement', 'Lock feedstock category, rate or disposal fee, tolerance, and cancellation rules.'],
    ['10. Collection scheduling', 'Coordinate plant pickup, supplier delivery, or third-party transport.'],
    ['11. Delivery & inspection', 'Track declared, pickup, receiving, accepted, and rejected weights separately.'],
    ['12. Settlement ledger', 'Review itemized material, disposal, and transport charges with payment status.'],
    ['13. Repeat supply', 'Clone confirmed agreements into recurring or repeat supply proposals.'],
  ];

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="font-serif-display text-[42px] leading-tight text-[#1f1b16]">
          How WasteInEnergyOut works for organic waste generators
        </h1>
        <p className="mt-3 max-w-2xl text-[16px] leading-7 text-[#5e554a]">
          From first suitability check to weighed settlement, every step keeps quantity, commercial terms, and verification explicit.
        </p>

        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map(([title, desc]) => (
            <div key={title} className="rounded-xl border border-black/10 bg-[#fdfbf7] p-5">
              <div className="text-[15px] font-medium text-[#1f1b16]">{title}</div>
              <p className="mt-1.5 text-[14px] leading-6 text-[#5e554a]">{desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap gap-3">
          <Link
            to="/register"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#2f5d3a] px-5 text-[14px] font-medium text-white hover:bg-[#254b2e]"
          >
            Start Supplier Registration
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          <Link
            to="/contact"
            className="inline-flex h-11 items-center rounded-lg border border-black/12 bg-[#fdfbf7] px-5 text-[14px] font-medium text-[#1f1b16] hover:bg-[#efe9df]"
          >
            Request Assisted Onboarding
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

export function WhatHappensPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="font-serif-display text-[42px] leading-tight text-[#1f1b16]">
          What happens to your organic waste
        </h1>
        <p className="mt-3 max-w-2xl text-[16px] leading-7 text-[#5e554a]">
          Commercial biogas and Compressed Biogas (CBG) plants convert segregated biodegradable material into methane-rich biogas and nutrient-rich digestate through anaerobic digestion.
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-4">
          {[
            ['1. Source segregation', 'Organic waste is kept free of plastics, glass, metal, and chemical wash at your kitchen or market yard.'],
            ['2. Suitable feedstock', 'Material is weighed at pickup and checked for moisture, particle size, and contamination tolerance.'],
            ['3. Anaerobic digester', 'Inside sealed oxygen-free tanks at the verified plant, microbes break down organics over 20–40 days.'],
            ['4. Biogas & CBG output', 'Raw gas is scrubbed into Compressed Biogas (CBG) or thermal/electric energy depending on the facility.'],
          ].map(([head, body]) => (
            <div key={head} className="rounded-xl border border-black/10 bg-[#fdfbf7] p-5">
              <Sprout className="h-5 w-5 text-[#2f5d3a]" strokeWidth={1.5} />
              <h2 className="mt-3 text-[16px] font-medium text-[#1f1b16]">{head}</h2>
              <p className="mt-2 text-[14px] leading-6 text-[#5e554a]">{body}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-xl border border-[#b45309]/25 bg-[#fef6e7] p-5 text-[14px] leading-6 text-[#5e554a]">
          <strong className="font-medium text-[#1f1b16]">Why plant acceptance varies:</strong> Digesters are biological systems. Not every plant can accept woody agricultural stalks, high-oil grease, or mixed dairy slurry. Always review a plant&apos;s published feedstock acceptance rules before dispatching material.
        </div>
      </div>
    </PublicLayout>
  );
}

export function SuitableWastePage() {
  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['feedstock-categories'],
    queryFn: () => apiFetch<FeedstockCategory[]>('/feedstock-categories', { skipAuth: true }),
  });

  const topCategories = categories.filter((c) => !c.parentId);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="font-serif-display text-[42px] leading-tight text-[#1f1b16]">
          What organic waste can you supply
        </h1>
        <p className="mt-3 max-w-2xl text-[16px] leading-7 text-[#5e554a]">
          Review each feedstock category, common examples, source segregation expectations, and contamination risks before publishing a listing.
        </p>

        {isLoading ? (
          <div className="mt-8 text-[14px] text-[#7b7266]">Loading feedstock taxonomy...</div>
        ) : (
          <div className="mt-8 space-y-4">
            {topCategories.map((cat) => (
              <div key={cat.id} className="rounded-xl border border-black/10 bg-[#fdfbf7] p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-[19px] font-medium text-[#1f1b16]">{cat.name}</h2>
                  <span className="font-mono-tabular text-[12px] text-[#7b7266]">{cat.slug}</span>
                </div>
                <p className="mt-2 text-[14px] leading-6 text-[#5e554a]">{cat.description}</p>
                <div className="mt-4 grid gap-4 border-t border-black/[0.08] pt-4 text-[13px] md:grid-cols-3">
                  <div>
                    <div className="font-medium text-[#1f1b16]">Examples</div>
                    <div className="mt-1 text-[#5e554a]">{cat.examples}</div>
                  </div>
                  <div>
                    <div className="font-medium text-[#1f1b16]">Segregation required</div>
                    <div className="mt-1 text-[#5e554a]">{cat.segregationGuidance}</div>
                  </div>
                  <div>
                    <div className="font-medium text-[#b45309]">Contamination risks</div>
                    <div className="mt-1 text-[#5e554a]">{cat.contaminationRisks}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

const SEGMENTS: Record<
  string,
  { title: string; typicalWaste: string; challenge: string; workflow: string }
> = {
  'restaurants-hotels': {
    title: 'Restaurants & hotels',
    typicalWaste: '150–600 kg/day of kitchen prep trimmings, buffet surplus, and bakery rejects.',
    challenge: 'Irregular municipal or private clearance and no visibility into where waste ends up.',
    workflow: 'Set up two-bin source segregation, publish a daily or alternate-day listing, and schedule morning rear-gate collection with a verified Peenya or Doddaballapur plant.',
  },
  'vegetable-fruit-markets': {
    title: 'Vegetable & fruit markets',
    typicalWaste: '500–4,000 kg/day of leafy trimmings, bruised produce, and mandi culls.',
    challenge: 'Produce culls mixed with crates, nylon netting, and floor sweeping cannot be processed.',
    workflow: 'Separate wet produce at stall clusters before sweeping and match with nearby biogas plants accepting high-moisture fruit and vegetable waste.',
  },
  'food-processing': {
    title: 'Food processing units',
    typicalWaste: '500–10,000 kg/day of fruit pomace, dairy whey, potato peel slurry, or spent grain.',
    challenge: 'High COD disposal costs and strict compliance reporting requirements.',
    workflow: 'Publish consistent industrial byproduct profiles with IBC tote or tanker loading specs and negotiate long-term supply agreements with weighbridge proof.',
  },
  agricultural: {
    title: 'Agricultural & dairy businesses',
    typicalWaste: '500–5,000 kg/day of green fodder rejects, crop residue, and cattle shed slurry.',
    challenge: 'Sand bedding, stones, or oversized stalks cause plant rejection.',
    workflow: 'Confirm particle-size and contamination thresholds upfront with nearby agro-biogas facilities before scheduling pickup.',
  },
  'commercial-kitchens': {
    title: 'Commercial & institutional kitchens',
    typicalWaste: '200–1,500 kg/day from IT park cafeterias, hospital kitchens, and university messes.',
    challenge: 'Need audited disposal documentation and reliable scheduled morning pickup.',
    workflow: 'Use WasteInEnergyOut verified plant agreements and download transaction weight logs for internal facility records.',
  },
};

export function ForBusinessesPage() {
  const { segment } = useParams();
  const activeKey = segment && SEGMENTS[segment] ? segment : 'restaurants-hotels';
  const active = SEGMENTS[activeKey];

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="font-serif-display text-[42px] leading-tight text-[#1f1b16]">
          Built for commercial organic waste generators
        </h1>
        <p className="mt-3 max-w-2xl text-[16px] leading-7 text-[#5e554a]">
          Select your business category to review typical feedstock volumes, segregation setup, and collection workflows in Bangalore.
        </p>

        <div className="mt-8 flex flex-wrap gap-2">
          {Object.entries(SEGMENTS).map(([key, val]) => (
            <Link
              key={key}
              to={`/for-businesses/${key}`}
              className={`rounded-lg border px-3.5 py-2 text-[14px] transition-ui ${
                key === activeKey
                  ? 'border-[#2f5d3a] bg-[#2f5d3a] font-medium text-white'
                  : 'border-black/10 bg-[#fdfbf7] text-[#5e554a] hover:text-[#1f1b16]'
              }`}
            >
              {val.title}
            </Link>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-black/10 bg-[#fdfbf7] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[#2f5d3a]">
            <Building2 className="h-4 w-4" strokeWidth={1.5} />
            Segment Guide
          </div>
          <h2 className="mt-2 text-[24px] font-medium text-[#1f1b16]">{active.title}</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            <div>
              <div className="text-[13px] font-medium text-[#1f1b16]">Typical generation</div>
              <p className="mt-1.5 text-[14px] leading-6 text-[#5e554a]">{active.typicalWaste}</p>
            </div>
            <div>
              <div className="text-[13px] font-medium text-[#b45309]">Common bottleneck</div>
              <p className="mt-1.5 text-[14px] leading-6 text-[#5e554a]">{active.challenge}</p>
            </div>
            <div>
              <div className="text-[13px] font-medium text-[#2f5d3a]">Recommended setup</div>
              <p className="mt-1.5 text-[14px] leading-6 text-[#5e554a]">{active.workflow}</p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3 border-t border-black/[0.08] pt-6">
            <Link
              to="/register"
              className="inline-flex h-10 items-center rounded-lg bg-[#2f5d3a] px-4 text-[14px] font-medium text-white hover:bg-[#254b2e]"
            >
              Register your business
            </Link>
            <Link
              to="/contact"
              className="inline-flex h-10 items-center rounded-lg border border-black/10 bg-white px-4 text-[14px] font-medium text-[#1f1b16]"
            >
              Request site onboarding call
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function TrustPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="font-serif-display text-[42px] leading-tight text-[#1f1b16]">
          Trust, verification, and quantity transparency
        </h1>
        <p className="mt-3 max-w-2xl text-[16px] leading-7 text-[#5e554a]">
          WasteInEnergyOut never displays a generic verified badge that hides what was actually checked. Every participant profile shows individual verification milestones and immutable collection evidence.
        </p>

        <div className="mt-8 rounded-2xl border border-black/10 bg-[#fdfbf7] p-6">
          <div className="text-[15px] font-medium text-[#1f1b16]">Five explicit verification checks</div>
          <div className="mt-3">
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
          <div className="mt-4 grid gap-3 text-[13px] text-[#5e554a] sm:grid-cols-2 lg:grid-cols-3">
            <div><strong className="text-[#1f1b16]">Contact:</strong> Phone OTP or primary email verified.</div>
            <div><strong className="text-[#1f1b16]">Business:</strong> Legal entity name and operating type confirmed.</div>
            <div><strong className="text-[#1f1b16]">Location:</strong> Pickup gate or plant coordinates validated.</div>
            <div><strong className="text-[#1f1b16]">Docs:</strong> Private GST/FSSAI/incorporation files reviewed.</div>
            <div><strong className="text-[#1f1b16]">Regulatory:</strong> Applicable PCB/operational consents reviewed for plants.</div>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-black/10 bg-[#ffffff] p-6">
          <div className="flex items-center gap-2 text-[15px] font-medium text-[#171717]">
            <ShieldCheck className="h-4 w-4 text-[#2f5d3a]" strokeWidth={1.5} />
            Example quantity reconciliation (immutable once inspected)
          </div>
          <p className="mt-1 mb-4 text-[13px] text-[#525252]">
            Transit weight loss is separated from contamination rejection so neither party can silently alter completed records.
          </p>
          <ReconciliationLedger
            declaredKg={1000}
            pickupKg={990}
            receivingKg={980}
            acceptedKg={900}
            rejectedKg={80}
            physicalDiscrepancyKg={20}
          />
        </div>
      </div>
    </PublicLayout>
  );
}

const FAQS = [
  ['Will I get paid for my waste?', 'Some feedstocks (such as clean, high-energy segregated food or food-processing residues) may qualify for per-kg payment when nearby plants have active paid demand. Others are supplied free or require an acceptance fee.'],
  ['Can I supply it for free?', 'Yes. Many commercial kitchens and mandis supply segregated organics at zero material cost (FREE_SUPPLY) to secure dependable daily clearance.'],
  ['Do I have to pay a disposal fee?', 'Certain high-moisture or lower-yield waste streams carry an agreed per-kg disposal/processing fee (DISPOSAL_FEE), negotiated transparently before pickup.'],
  ['Which waste types are accepted?', 'Food waste, fruit & vegetable waste, agricultural residues, animal-related substrates, food processing residues, and other suitable biodegradable organics—subject to each plant’s published acceptance rules.'],
  ['Who collects the waste?', 'Collections can be handled by the receiving plant’s fleet, delivered by your own vehicle, or assigned to a third-party logistics partner as agreed in the supply contract.'],
  ['How far away can a plant be?', 'Each plant sets its operational service radius (typically 25–50 km around Bangalore). Matching ranks nearby plants first to keep transport viable.'],
  ['What happens if a plant rejects the waste?', 'The receiving plant records the receiving weight, accepted quantity, rejected quantity, and explicit rejection reason with supporting evidence. You can raise a formal dispute if you disagree.'],
  ['How is the quantity measured?', 'Every stage records declared weight, pickup weight, and plant receiving/weighbridge weight separately so physical transit loss and quality rejection never blur together.'],
  ['Can I supply waste every day?', 'Yes. Agreements support one-time, daily, twice-weekly, weekly, and monthly schedules, and completed agreements can be repeated with one action.'],
  ['How do I know the receiving plant is verified?', 'Each plant profile displays individual verification checks (Contact, Business, Location, Documents, Regulatory) and recent transaction history where available.'],
];

export function FaqPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <h1 className="font-serif-display text-[42px] leading-tight text-[#1f1b16]">
          Frequently asked questions
        </h1>
        <div className="mt-8 divide-y divide-black/10 rounded-2xl border border-black/10 bg-[#fdfbf7]">
          {FAQS.map(([q, a]) => (
            <div key={q} className="p-6">
              <h2 className="text-[16px] font-medium text-[#1f1b16]">{q}</h2>
              <p className="mt-2 text-[14px] leading-6 text-[#5e554a]">{a}</p>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

export function PublicPlantsPage() {
  const { data: plants = [], isLoading } = useQuery({
    queryKey: ['public-plants'],
    queryFn: () => apiFetch<PublicPlant[]>('/plants/public', { skipAuth: true }),
  });

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif-display text-[42px] leading-tight text-[#1f1b16]">
              Verified biogas &amp; CBG plants
            </h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-6 text-[#5e554a]">
              Verified facilities currently onboarding and accepting organic feedstock across the Bangalore industrial corridor.
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex h-10 items-center rounded-lg bg-[#2f5d3a] px-4 text-[14px] font-medium text-white hover:bg-[#254b2e]"
          >
            Match your listing
          </Link>
        </div>

        {isLoading ? (
          <div className="mt-8 text-[14px] text-[#7b7266]">Loading verified plants...</div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {plants.map((p) => (
              <div key={p.id} className="rounded-xl border border-black/10 bg-[#fdfbf7] p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono-tabular text-[12px] text-[#7b7266]">
                      {p.plantType} · {p.locality}, {p.city}
                    </div>
                    <h2 className="mt-1 text-[18px] font-medium text-[#1f1b16]">{p.plantName}</h2>
                  </div>
                  <span className="rounded-md border border-black/10 bg-white px-2.5 py-1 font-mono-tabular text-[12px] text-[#1f1b16]">
                    {p.serviceRadiusKm} km radius
                  </span>
                </div>

                <div className="mt-3">
                  <VerificationStrip status={p.verificationStatus} badges={p.badges} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-black/[0.08] pt-4 text-[13px]">
                  <div>
                    <div className="text-[#7b7266]">Daily capacity</div>
                    <div className="font-mono-tabular font-medium text-[#1f1b16]">
                      {p.dailyCapacityKg.toLocaleString('en-IN')} kg/day
                    </div>
                  </div>
                  <div>
                    <div className="text-[#7b7266]">Weighbridge</div>
                    <div className="font-medium text-[#1f1b16]">
                      {p.weighbridgeAvailable ? 'On-site certified scale' : 'Platform scale'}
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="text-[12px] text-[#7b7266]">Accepted feedstock categories</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {p.acceptedCategories.map((c) => (
                      <span
                        key={c}
                        className="rounded-md border border-black/10 bg-white px-2 py-0.5 text-[12px] text-[#1f1b16]"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

export function ContactPage() {
  const [form, setForm] = useState({
    businessName: '',
    contactPerson: '',
    phone: '+91',
    location: 'Indiranagar, Bangalore',
    wasteCategorySlug: 'food-waste',
    estimatedDailyKg: '300',
    notes: '',
  });
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch<{ message: string }>('/public/callbacks', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          ...form,
          estimatedDailyKg: Number(form.estimatedDailyKg) || 0,
        }),
      }),
    onSuccess: (res) => {
      setSubmittedMsg(res.message);
    },
  });

  const registerUrl = `${window.location.origin}/register`;

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h1 className="font-serif-display text-[42px] leading-tight text-[#1f1b16]">
              Request assisted onboarding
            </h1>
            <p className="mt-3 text-[15px] leading-6 text-[#5e554a]">
              Prefer speaking with our Bangalore field desk instead of filling out listings yourself? Share your details and we will verify nearby plant capacity and call you back.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                mutation.mutate();
              }}
              className="mt-6 space-y-4 rounded-2xl border border-black/10 bg-[#fdfbf7] p-6"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Business name</label>
                  <input
                    required
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    placeholder="e.g. Hotel Shreyas"
                    className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Contact person</label>
                  <input
                    required
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                    placeholder="Full name"
                    className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Phone number</label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+919822001122"
                    className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Area / Locality</label>
                  <input
                    required
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Waste category</label>
                  <select
                    value={form.wasteCategorySlug}
                    onChange={(e) => setForm({ ...form, wasteCategorySlug: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px]"
                  >
                    <option value="food-waste">Food waste</option>
                    <option value="fruit-vegetable-waste">Fruit and vegetable waste</option>
                    <option value="food-processing-residues">Food processing residues</option>
                    <option value="agricultural-feedstock">Agricultural feedstock</option>
                    <option value="animal-related-feedstock">Animal-related feedstock</option>
                    <option value="other-organic-feedstock">Other suitable organic feedstock</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#1f1b16]">Estimated daily quantity (kg)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.estimatedDailyKg}
                    onChange={(e) => setForm({ ...form, estimatedDailyKg: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-black/12 bg-white px-3 font-mono-tabular text-[14px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[#1f1b16]">Notes or preferred pickup window</label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-black/12 bg-white p-3 text-[14px]"
                />
              </div>

              {mutation.isError && (
                <div className="rounded-lg border border-[#dc2626]/20 bg-[#fef2f2] p-3 text-[13px] text-[#dc2626]">
                  {(mutation.error as Error).message}
                </div>
              )}

              {submittedMsg && (
                <div className="flex items-center gap-2 rounded-lg border border-[#15803d]/25 bg-[#edf7f0] p-3 text-[13px] text-[#15803d]">
                  <Check className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  {submittedMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={mutation.isPending}
                className="inline-flex h-11 items-center rounded-lg bg-[#2f5d3a] px-5 text-[14px] font-medium text-white transition-ui hover:bg-[#254b2e] disabled:opacity-60"
              >
                {mutation.isPending ? 'Submitting...' : 'Request callback'}
              </button>
            </form>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-black/10 bg-[#fdfbf7] p-6">
              <div className="text-[16px] font-medium text-[#1f1b16]">Direct channels</div>
              <div className="mt-4 space-y-3 text-[14px]">
                <a
                  href="tel:+918041001100"
                  className="flex items-center gap-3 rounded-lg border border-black/10 bg-white px-4 py-3 text-[#1f1b16] hover:bg-[#efe9df]"
                >
                  <Phone className="h-4 w-4 text-[#2f5d3a]" strokeWidth={1.5} />
                  <span className="font-mono-tabular">+91 80 4100 1100</span>
                </a>
                <a
                  href="https://wa.me/918041001100?text=Hello%20WasteInEnergyOut%20Bangalore%20Onboarding%20Desk"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-lg border border-black/10 bg-white px-4 py-3 text-[#1f1b16] hover:bg-[#efe9df]"
                >
                  <MessageSquare className="h-4 w-4 text-[#2f5d3a]" strokeWidth={1.5} />
                  <span>Message on WhatsApp</span>
                </a>
              </div>
            </div>

            {/* PRD 8.3 Reusable Supplier Awareness Material + QR */}
            <div className="rounded-2xl border border-black/10 bg-[#fdfbf7] p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[16px] font-medium text-[#1f1b16]">Supplier awareness poster &amp; QR</div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-black/10 bg-white px-2.5 py-1 text-[12px] text-[#5e554a] hover:text-[#1f1b16]"
                >
                  <Printer className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Print one-pager
                </button>
              </div>
              <p className="mt-2 text-[13px] leading-5 text-[#5e554a]">
                Share this QR code on mandi noticeboards or WhatsApp groups to link businesses straight to supplier registration.
              </p>
              <div className="mt-4 flex items-center gap-4 rounded-xl border border-black/10 bg-white p-4">
                <QRCodeSVG value={registerUrl} size={88} level="M" fgColor="#1f1b16" />
                <div className="text-[12px] leading-5 text-[#5e554a]">
                  <div className="font-medium text-[#1f1b16]">WasteInEnergyOut Supplier Registration</div>
                  <div>Segregate organics → List batch → Connect with verified Bangalore biogas plants.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
