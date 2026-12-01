import {
  Archive,
  ArrowRight,
  Ban,
  CheckCircle2,
  FileText,
  Info,
  Leaf,
  PackageX,
  Scale,
  ShieldAlert,
} from 'lucide-react';

const PREPARATION_STEPS = [
  {
    num: '01',
    title: 'Separate organics',
    text: 'Separate food waste, fruit peels, vegetable scraps and other organic material.',
    icon: Leaf,
  },
  {
    num: '02',
    title: 'Keep dry waste out',
    text: 'Keep plastic, glass, metal, cardboard, packaging and other dry waste separate.',
    icon: PackageX,
  },
  {
    num: '03',
    title: 'Avoid contaminants',
    text: 'Avoid mixing chemicals, sanitary waste and other unsuitable contaminants.',
    icon: ShieldAlert,
  },
  {
    num: '04',
    title: 'Estimate weight',
    text: 'Estimate or weigh the organic waste quantity in kilograms.',
    icon: Scale,
  },
  {
    num: '05',
    title: 'Store covered',
    text: 'Store organic waste in a suitable covered container.',
    icon: Archive,
  },
  {
    num: '06',
    title: 'Disclose notes',
    text: 'Disclose any known contamination or special handling requirements.',
    icon: FileText,
  },
];

const SUITABLE_EXAMPLES = [
  'Cooked food scraps',
  'Fruit peels & market produce',
  'Vegetable trimmings',
  'Bakery & dough rejects',
  'Food processing pulp',
  'Dairy & farm organics',
];

const UNSUITABLE_EXAMPLES = [
  'Plastic bags & wrappers',
  'Glass, metal & foil',
  'Cardboard & dry packaging',
  'Chemicals & cleaning liquids',
  'Sanitary or medical waste',
  'Stones, sand & wire',
];

export function WastePreparationGuide({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-black/[0.08] bg-white p-6">
        <div>
          <h2 className="text-[19px] font-medium text-[#171717]">
            Organic Waste Preparation Guide
          </h2>
          <p className="mt-1 text-[13px] text-[#525252]">
            Follow these simple steps before listing your batch. No checklist or proof upload is required to continue.
          </p>
        </div>

        {/* 6 clear numbered steps */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PREPARATION_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.num}
                className="rounded-xl border border-black/[0.07] bg-[#fafafa] p-4"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#edf4ef] text-[#2f5d3a]">
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <div>
                    <div className="font-mono-tabular text-[11px] font-medium text-[#2f5d3a]">
                      Step {item.num}
                    </div>
                    <div className="text-[13px] font-medium text-[#171717]">{item.title}</div>
                  </div>
                </div>
                <p className="mt-2.5 text-[13px] leading-5 text-[#525252]">{item.text}</p>
              </div>
            );
          })}
        </div>

        {/* Visual suitable vs unsuitable examples */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#2f5d3a]/20 bg-[#edf4ef]/55 p-4">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#1e4027]">
              <CheckCircle2 className="h-4 w-4 text-[#2f5d3a]" strokeWidth={1.5} />
              <span>Suitable organic waste examples</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUITABLE_EXAMPLES.map((ex) => (
                <span
                  key={ex}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#2f5d3a]/20 bg-white px-2.5 py-1 text-[12px] text-[#171717]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#2f5d3a]" strokeWidth={1.5} />
                  {ex}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#dc2626]/20 bg-[#fef2f2]/60 p-4">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#991b1b]">
              <Ban className="h-4 w-4 text-[#dc2626]" strokeWidth={1.5} />
              <span>Unsuitable items to keep separate</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {UNSUITABLE_EXAMPLES.map((ex) => (
                <span
                  key={ex}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#dc2626]/20 bg-white px-2.5 py-1 text-[12px] text-[#171717]"
                >
                  <Ban className="h-3.5 w-3.5 text-[#dc2626]" strokeWidth={1.5} />
                  {ex}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Mixed waste & plant inspection notice */}
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-black/[0.08] bg-[#fafafa] p-4 text-[13px] leading-5 text-[#525252]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2f5d3a]" strokeWidth={1.5} />
          <div className="space-y-1">
            <div>
              <span className="font-medium text-[#171717]">Currently have mixed waste?</span> You can still post a listing — simply disclose any mixed materials or special handling notes in the listing form.
            </div>
            <div>
              Final acceptance depends on the receiving plant&apos;s feedstock requirements and inspection.
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4">
          <span className="text-[12px] text-[#737373]">
            You can revisit this guide anytime from the Preparation guide link on My waste.
          </span>
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2f5d3a] px-5 text-[13px] font-medium text-white transition-ui hover:bg-[#254b2e]"
          >
            <span>Continue to List Waste</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
