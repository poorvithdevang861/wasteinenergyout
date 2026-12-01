import type { CommercialModel, InspectionOutcome } from './enums.js';

export interface ReconciliationInput {
  declaredKg: number;
  pickupKg: number | null;
  receivingKg: number;
  acceptedKg: number;
  rejectedKg: number;
}

export interface ReconciliationResult {
  declaredKg: number;
  pickupKg: number | null;
  receivingKg: number;
  acceptedKg: number;
  rejectedKg: number;
  physicalDiscrepancyKg: number;
  outcome: InspectionOutcome;
}

/**
 * Computes transparent physical discrepancy separately from quality rejection,
 * enforcing PRD Section 7.4 invariant:
 *   acceptedKg + rejectedKg === receivingKg
 *   physicalDiscrepancyKg = declaredKg - receivingKg (positive = transit loss/shortfall)
 */
export function computeQuantityReconciliation(input: ReconciliationInput): ReconciliationResult {
  const { declaredKg, pickupKg, receivingKg, acceptedKg, rejectedKg } = input;
  if (declaredKg < 0 || receivingKg < 0 || acceptedKg < 0 || rejectedKg < 0) {
    throw new Error('Quantities cannot be negative');
  }
  const sum = Number((acceptedKg + rejectedKg).toFixed(2));
  const receivedRounded = Number(receivingKg.toFixed(2));
  if (Math.abs(sum - receivedRounded) > 0.05) {
    throw new Error(
      `Accepted (${acceptedKg} kg) + Rejected (${rejectedKg} kg) must equal Receiving (${receivingKg} kg)`,
    );
  }
  const physicalDiscrepancyKg = Number((declaredKg - receivingKg).toFixed(2));
  let outcome: InspectionOutcome = 'PARTIALLY_ACCEPTED';
  if (acceptedKg === 0) {
    outcome = 'REJECTED';
  } else if (rejectedKg === 0) {
    outcome = 'ACCEPTED';
  }
  return {
    declaredKg: Number(declaredKg.toFixed(2)),
    pickupKg: pickupKg === null ? null : Number(pickupKg.toFixed(2)),
    receivingKg: receivedRounded,
    acceptedKg: Number(acceptedKg.toFixed(2)),
    rejectedKg: Number(rejectedKg.toFixed(2)),
    physicalDiscrepancyKg,
    outcome,
  };
}

export interface SettlementInput {
  acceptedKg: number;
  commercialModel: CommercialModel;
  pricePerKgInr: number;
  transportFeeInr: number;
  transportPaidBy: 'SUPPLIER' | 'PLANT' | 'SHARED';
  platformFeeBps: number;
}

export interface SettlementBreakdown {
  materialAmountInr: number;
  disposalFeeAmountInr: number;
  transportChargeToSupplierInr: number;
  transportChargeToPlantInr: number;
  platformFeeInr: number;
  /** Positive = payable to supplier; Negative = payable by supplier to plant */
  netSupplierAmountInr: number;
}

/**
 * Separates material price, disposal fee, transport fee, and platform fee
 * per PRD Section 12.
 */
export function computeFinancialSettlement(input: SettlementInput): SettlementBreakdown {
  const gross = Number((input.acceptedKg * input.pricePerKgInr).toFixed(2));
  let materialAmountInr = 0;
  let disposalFeeAmountInr = 0;

  if (input.commercialModel === 'PAID_SUPPLY') {
    materialAmountInr = gross;
  } else if (input.commercialModel === 'DISPOSAL_FEE') {
    disposalFeeAmountInr = gross;
  }

  let transportChargeToSupplierInr = 0;
  let transportChargeToPlantInr = 0;
  if (input.transportPaidBy === 'SUPPLIER') {
    transportChargeToSupplierInr = Number(input.transportFeeInr.toFixed(2));
  } else if (input.transportPaidBy === 'PLANT') {
    transportChargeToPlantInr = Number(input.transportFeeInr.toFixed(2));
  } else {
    transportChargeToSupplierInr = Number((input.transportFeeInr / 2).toFixed(2));
    transportChargeToPlantInr = Number((input.transportFeeInr - transportChargeToSupplierInr).toFixed(2));
  }

  const feeBase = Math.max(materialAmountInr, disposalFeeAmountInr);
  const platformFeeInr = Number(((feeBase * input.platformFeeBps) / 10000).toFixed(2));

  const netSupplierAmountInr = Number(
    (
      materialAmountInr -
      disposalFeeAmountInr -
      transportChargeToSupplierInr -
      platformFeeInr
    ).toFixed(2),
  );

  return {
    materialAmountInr,
    disposalFeeAmountInr,
    transportChargeToSupplierInr,
    transportChargeToPlantInr,
    platformFeeInr,
    netSupplierAmountInr,
  };
}

/** Haversine distance in km (used for unit tests and SQL-parity verification). */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}
