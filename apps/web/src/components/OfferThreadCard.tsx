import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { SelectField } from './SelectField';

export interface OfferSummary {
  id: string;
  listingTitle: string;
  plantName?: string;
  supplierName?: string;
  initiatedByOrgId: string;
  version: number;
  quantityKg: number;
  frequency?: string;
  commercialModel: string;
  pricePerKgInr: number;
  collectionMethod?: string;
  transportFeeInr?: number;
  status: string;
}

interface HistoryItem {
  id: string;
  version: number;
  status: string;
  quantityKg: number;
  commercialModel: string;
  pricePerKgInr: number;
  initiatedByOrgName: string;
  createdAt: string;
}

const OFFER_PRICING_LABELS: Record<string, string> = {
  PAID_SUPPLY: 'Paid per kg',
  FREE_SUPPLY: 'Free pickup',
  DISPOSAL_FEE: 'Processing fee',
};

const OFFER_COLLECTION_LABELS: Record<string, string> = {
  PLANT_PICKUP: 'Buyer pickup',
  SUPPLIER_DELIVERY: 'Drop-off at consumer',
  THIRD_PARTY_LOGISTICS: 'Local transport',
};

const OFFER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Waiting reply',
  COUNTERED: 'Countered',
  ACCEPTED: 'Confirmed',
  REJECTED: 'Declined',
  WITHDRAWN: 'Withdrawn',
  EXPIRED: 'Expired',
};

export function OfferThreadCard({
  offer,
  currentOrgId,
  counterpartyLabel,
}: {
  offer: OfferSummary;
  currentOrgId?: string;
  counterpartyLabel: string;
}) {
  const qc = useQueryClient();
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterQty, setCounterQty] = useState(String(offer.quantityKg));
  const [counterPrice, setCounterPrice] = useState(String(offer.pricePerKgInr));
  const [counterModel, setCounterModel] = useState(offer.commercialModel);
  const [history, setHistory] = useState<HistoryItem[] | null>(null);

  const isMine = offer.initiatedByOrgId === currentOrgId;

  const action = useMutation({
    mutationFn: (op: 'accept' | 'reject' | 'withdraw') =>
      apiFetch(`/offers/${offer.id}/${op}`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['offers'] });
      qc.invalidateQueries({ queryKey: ['contracts'] });
    },
  });

  const counterMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/offers/${offer.id}/counter`, {
        method: 'POST',
        body: JSON.stringify({
          quantityKg: Number(counterQty),
          frequency: offer.frequency ?? 'DAILY',
          commercialModel: counterModel,
          pricePerKgInr: counterModel === 'FREE_SUPPLY' ? 0 : Number(counterPrice),
          collectionMethod: offer.collectionMethod ?? 'PLANT_PICKUP',
          transportFeeInr: offer.transportFeeInr ?? 0,
          transportPaidBy: 'PLANT',
          contractDurationDays: 30,
          quantityTolerancePct: 10,
          qualityRequirements: 'Segregated organic waste per agreed criteria',
          cancellationConditions: '48 hours prior notice',
          validHours: 72,
        }),
      }),
    onSuccess: () => {
      setCounterOpen(false);
      qc.invalidateQueries({ queryKey: ['offers'] });
    },
  });

  const toggleHistory = async () => {
    if (history) {
      setHistory(null);
      return;
    }
    const items = await apiFetch<HistoryItem[]>(`/offers/${offer.id}/history`);
    setHistory(items);
  };

  return (
    <div className="rounded-xl border border-black/[0.08] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-mono-tabular text-[12px] text-[#737373]">
            Round {offer.version} · {OFFER_PRICING_LABELS[offer.commercialModel] ?? offer.commercialModel} ·{' '}
            {OFFER_COLLECTION_LABELS[offer.collectionMethod ?? 'PLANT_PICKUP'] ?? offer.collectionMethod}
          </div>
          <div className="mt-1 text-[16px] font-medium text-[#171717]">
            {offer.listingTitle} — {counterpartyLabel}
          </div>
        </div>
        <span className="rounded border border-black/10 bg-[#fafafa] px-2.5 py-0.5 font-mono-tabular text-[12px]">
          {OFFER_STATUS_LABELS[offer.status] ?? offer.status}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3 text-[13px]">
        <div className="flex items-center gap-3">
          <span className="font-mono-tabular text-[#525252]">
            {offer.quantityKg.toLocaleString('en-IN')} kg · ₹{offer.pricePerKgInr}/kg
          </span>
          <button
            type="button"
            onClick={toggleHistory}
            className="text-[12px] text-[#525252] hover:text-[#171717] hover:underline"
          >
            {history ? 'Hide history' : 'History'}
          </button>
        </div>

        {offer.status === 'PENDING' && (
          <div className="flex flex-wrap gap-2">
            {isMine ? (
              <button
                type="button"
                onClick={() => action.mutate('withdraw')}
                className="h-8 rounded-lg border border-black/10 px-3 text-[12px]"
              >
                Withdraw
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => action.mutate('accept')}
                  className="h-8 rounded-lg bg-[#2f5d3a] px-3 text-[12px] font-medium text-white"
                >
                  Confirm order
                </button>
                <button
                  type="button"
                  onClick={() => setCounterOpen((v) => !v)}
                  className="h-8 rounded-lg border border-black/12 px-3 text-[12px] font-medium text-[#171717]"
                >
                  Suggest other rate
                </button>
                <button
                  type="button"
                  onClick={() => action.mutate('reject')}
                  className="h-8 rounded-lg border border-[#dc2626]/25 px-3 text-[12px] text-[#dc2626]"
                >
                  Reject
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {counterOpen && (
        <div className="mt-3 grid gap-2 border-t border-black/[0.06] pt-3 sm:grid-cols-4">
          <SelectField
            value={counterModel}
            onChange={setCounterModel}
            options={[
              { value: 'PAID_SUPPLY', label: 'Paid per kg' },
              { value: 'FREE_SUPPLY', label: 'Free pickup' },
            ]}
          />
          <input
            type="number"
            value={counterQty}
            onChange={(e) => setCounterQty(e.target.value)}
            placeholder="Quantity kg"
            className="h-9 rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
          />
          <input
            type="number"
            step="0.1"
            value={counterPrice}
            onChange={(e) => setCounterPrice(e.target.value)}
            placeholder="Rate INR/kg"
            className="h-9 rounded-lg border border-black/12 px-2.5 font-mono-tabular text-[13px]"
          />
          <button
            type="button"
            onClick={() => counterMutation.mutate()}
            className="h-9 rounded-lg bg-[#171717] text-[13px] font-medium text-white"
          >
            Send counter
          </button>
        </div>
      )}

      {history && (
        <div className="mt-3 space-y-1.5 border-t border-black/[0.06] pt-3 text-[12px] text-[#525252]">
          {history.map((h) => (
            <div key={h.id} className="flex justify-between font-mono-tabular">
              <span>
                v{h.version} · {h.initiatedByOrgName} · {h.quantityKg} kg @ ₹{h.pricePerKgInr}/kg
              </span>
              <span>{h.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
