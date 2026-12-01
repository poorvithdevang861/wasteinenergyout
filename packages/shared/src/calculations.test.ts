import { describe, expect, it } from 'vitest';
import {
  computeFinancialSettlement,
  computeQuantityReconciliation,
  estimateFeedstockEnergyYield,
  haversineDistanceKm,
} from './calculations.js';

describe('computeQuantityReconciliation', () => {
  it('separates physical transit discrepancy from quality rejection (PRD 7.4 example)', () => {
    const res = computeQuantityReconciliation({
      declaredKg: 1000,
      pickupKg: 990,
      receivingKg: 980,
      acceptedKg: 900,
      rejectedKg: 80,
    });
    expect(res.physicalDiscrepancyKg).toBe(20);
    expect(res.acceptedKg).toBe(900);
    expect(res.rejectedKg).toBe(80);
    expect(res.outcome).toBe('PARTIALLY_ACCEPTED');
  });

  it('rejects mismatched accepted + rejected vs receiving weight', () => {
    expect(() =>
      computeQuantityReconciliation({
        declaredKg: 1000,
        pickupKg: 990,
        receivingKg: 980,
        acceptedKg: 950,
        rejectedKg: 10,
      }),
    ).toThrow();
  });
});

describe('computeFinancialSettlement', () => {
  it('computes PAID_SUPPLY with plant-paid transport and 0% pilot fee', () => {
    const res = computeFinancialSettlement({
      acceptedKg: 900,
      commercialModel: 'PAID_SUPPLY',
      pricePerKgInr: 2.5,
      transportFeeInr: 600,
      transportPaidBy: 'PLANT',
      platformFeeBps: 0,
    });
    expect(res.materialAmountInr).toBe(2250);
    expect(res.disposalFeeAmountInr).toBe(0);
    expect(res.transportChargeToPlantInr).toBe(600);
    expect(res.netSupplierAmountInr).toBe(2250);
  });

  it('computes DISPOSAL_FEE payable by supplier', () => {
    const res = computeFinancialSettlement({
      acceptedKg: 500,
      commercialModel: 'DISPOSAL_FEE',
      pricePerKgInr: 1.5,
      transportFeeInr: 300,
      transportPaidBy: 'SUPPLIER',
      platformFeeBps: 0,
    });
    expect(res.disposalFeeAmountInr).toBe(750);
    expect(res.netSupplierAmountInr).toBe(-1050);
  });
});

describe('haversineDistanceKm', () => {
  it('measures Indiranagar to Peenya corridor around 12-18 km', () => {
    const dist = haversineDistanceKm(12.9719, 77.6412, 13.0285, 77.5197);
    expect(dist).toBeGreaterThan(10);
    expect(dist).toBeLessThan(20);
  });
});

describe('estimateFeedstockEnergyYield', () => {
  it('estimates biogas m3, CBG kg, and energy kWh for accepted food waste', () => {
    const res = estimateFeedstockEnergyYield('food-waste', 900);
    expect(res.estimatedBiogasM3).toBe(108);
    expect(res.estimatedCbgKg).toBe(49.5);
    expect(res.estimatedEnergyKwh).toBe(594);
    expect(res.estimatedCylindersSaved).toBeGreaterThan(2);
    expect(res.estimatedFuelValueInr).toBeGreaterThan(3500);
  });
});
