import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from './app.module.js';
import { pool } from './db/pool.js';
import { runSeed } from './db/seed.js';

describe('BioSetu API End-to-End Integration', () => {
  let app: INestApplication;
  let supplierToken = '';
  let plantToken = '';
  let adminToken = '';
  let listingId = '';
  let plantProfileId = '';
  let offerId = '';
  let counterOfferId = '';
  let contractId = '';
  let collectionId = '';
  let categoryId = '';

  beforeAll(async () => {
    await runSeed();
    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it('logs in seeded supplier, plant, and admin accounts strictly through their portals and enforces RBAC', async () => {
    const supLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'indiranagar.hotel@wasteinenergyout.in', password: 'WasteInEnergyOut@2026', portal: 'SUPPLIER' })
      .expect(201);
    supplierToken = supLogin.body.accessToken;
    expect(supLogin.body.user.orgType).toBe('SUPPLIER');

    // Cross-workflow login attempt is rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'indiranagar.hotel@wasteinenergyout.in', password: 'WasteInEnergyOut@2026', portal: 'PLANT' })
      .expect(403);

    const plantLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'peenya.plant@wasteinenergyout.in', password: 'WasteInEnergyOut@2026', portal: 'PLANT' })
      .expect(201);
    plantToken = plantLogin.body.accessToken;
    expect(plantLogin.body.user.orgType).toBe('PLANT');

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@wasteinenergyout.in', password: 'WasteInEnergyOut@2026', portal: 'PLATFORM' })
      .expect(201);
    adminToken = adminLogin.body.accessToken;

    // Supplier cannot access admin KPIs
    await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/kpis')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(403);
  });

  it('creates a waste listing and discovers deterministic plant matches with reasons', async () => {
    const cats = await request(app.getHttpServer())
      .get('/api/v1/feedstock-categories')
      .expect(200);
    const foodCat = cats.body.find((c: { slug: string }) => c.slug === 'food-waste');
    categoryId = foodCat.id;

    const created = await request(app.getHttpServer())
      .post('/api/v1/supplier/listings')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        title: 'Integration Test Banquet Kitchen Batch — Indiranagar',
        categoryId,
        quantityKg: 1000,
        frequency: 'DAILY',
        availableFrom: '2026-12-01',
        availableUntil: '2026-12-30',
        sourceDescription: 'Segregated cooked and prep organic kitchen waste',
        storageConditions: 'Covered 120L bins',
        knownContamination: 'None declared',
        commercialPreference: 'PAID_SUPPLY',
        expectedPricePerKgInr: 1.5,
        collectionPreference: 'PLANT_PICKUP',
        motivation: 'RELIABLE_COLLECTION',
        locality: 'Indiranagar',
        city: 'Bangalore',
        latitude: 12.9719,
        longitude: 77.6412,
      })
      .expect(201);

    listingId = created.body.id;

    const discover = await request(app.getHttpServer())
      .get(`/api/v1/discover/plants/${listingId}`)
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);

    expect(discover.body.matches.length).toBeGreaterThanOrEqual(4);
    expect(discover.body.matches[0].reasons.length).toBeGreaterThanOrEqual(3);
    const peenyaMatch = discover.body.matches.find((m: { locality: string }) =>
      m.locality.includes('Peenya'),
    );
    expect(peenyaMatch).toBeDefined();
    plantProfileId = peenyaMatch.plantProfileId;

    const discoverLocal = await request(app.getHttpServer())
      .get(
        `/api/v1/discover/plants/${listingId}?locality=Peenya%20Industrial%20Area&lat=13.0285&lng=77.5197`,
      )
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);
    expect(discoverLocal.body.matches.length).toBeGreaterThanOrEqual(1);
    expect(discoverLocal.body.matches[0].locality).toContain('Peenya');
    expect(discoverLocal.body.matches[0].distanceKm).toBe(0);
  });

  it('runs offer -> counteroffer -> idempotent accept -> collection -> inspection reconciliation', async () => {
    const offerRes = await request(app.getHttpServer())
      .post('/api/v1/offers')
      .set('Authorization', `Bearer ${supplierToken}`)
      .set('Idempotency-Key', `offer-test-${listingId}`)
      .send({
        listingId,
        plantId: plantProfileId,
        quantityKg: 1000,
        frequency: 'DAILY',
        commercialModel: 'PAID_SUPPLY',
        pricePerKgInr: 2.0,
        collectionMethod: 'PLANT_PICKUP',
        transportFeeInr: 500,
        transportPaidBy: 'PLANT',
        contractDurationDays: 30,
        quantityTolerancePct: 10,
        qualityRequirements: 'Less than 3% inert material',
        cancellationConditions: '24h notice',
        validHours: 48,
      })
      .expect(201);
    offerId = offerRes.body.id;

    // Plant counters at 1.80 INR/kg
    const counterRes = await request(app.getHttpServer())
      .post(`/api/v1/offers/${offerId}/counter`)
      .set('Authorization', `Bearer ${plantToken}`)
      .send({
        quantityKg: 1000,
        frequency: 'DAILY',
        commercialModel: 'PAID_SUPPLY',
        pricePerKgInr: 1.8,
        collectionMethod: 'PLANT_PICKUP',
        transportFeeInr: 500,
        transportPaidBy: 'PLANT',
        contractDurationDays: 30,
        quantityTolerancePct: 10,
        qualityRequirements: 'Less than 3% inert material',
        cancellationConditions: '24h notice',
        validHours: 48,
      })
      .expect(201);
    counterOfferId = counterRes.body.id;

    // Supplier accepts counteroffer twice -> second call is idempotent
    const accept1 = await request(app.getHttpServer())
      .post(`/api/v1/offers/${counterOfferId}/accept`)
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(201);
    contractId = accept1.body.id;

    const accept2 = await request(app.getHttpServer())
      .post(`/api/v1/offers/${counterOfferId}/accept`)
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(201);
    expect(accept2.body.id).toBe(contractId);

    // Schedule collection
    const colRes = await request(app.getHttpServer())
      .post('/api/v1/collections')
      .set('Authorization', `Bearer ${plantToken}`)
      .send({
        contractId,
        scheduledDate: '2026-12-02T08:00:00Z',
        declaredKg: 1000,
        collectionMethod: 'PLANT_PICKUP',
        assignedPartyName: 'Cauvery Fleet Tempo',
        vehicleNumber: 'KA-04-AB-1024',
      })
      .expect(201);
    collectionId = colRes.body.id;

    // Confirm pickup at 990 kg
    await request(app.getHttpServer())
      .post(`/api/v1/collections/${collectionId}/pickup-confirm`)
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({ pickupKg: 990 })
      .expect(201);

    // Inspect at plant: 980 received, 900 accepted, 80 rejected -> 20 discrepancy
    const inspectRes = await request(app.getHttpServer())
      .post(`/api/v1/collections/${collectionId}/inspect`)
      .set('Authorization', `Bearer ${plantToken}`)
      .send({
        receivingKg: 980,
        acceptedKg: 900,
        rejectedKg: 80,
        rejectionReason: '80 kg packaging residue',
        weighbridgeSlipRef: 'WB-TEST-001',
      })
      .expect(201);

    expect(inspectRes.body.reconciliation.physicalDiscrepancyKg).toBe(20);
    expect(inspectRes.body.settlement.materialAmountInr).toBe(1620);
    expect(inspectRes.body.settlement.netSupplierAmountInr).toBe(1620);

    // Re-inspecting finalized collection is blocked
    await request(app.getHttpServer())
      .post(`/api/v1/collections/${collectionId}/inspect`)
      .set('Authorization', `Bearer ${plantToken}`)
      .send({
        receivingKg: 980,
        acceptedKg: 980,
        rejectedKg: 0,
      })
      .expect(409);

    // Database trigger prevents mutating inventory_transactions
    await expect(
      pool.query(`UPDATE inventory_transactions SET quantity_delta_kg = 9999`),
    ).rejects.toThrow(/append-only/);
  });

  it('supports OTP auth, callback lead creation, and admin KPIs', async () => {
    const uniquePhone = `+919822${String(Date.now()).slice(-6)}`;
    const otpReq = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ phone: uniquePhone, purpose: 'REGISTER' })
      .expect(201);
    expect(otpReq.body.devCode).toHaveLength(6);

    const otpVerify = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({
        phone: uniquePhone,
        code: otpReq.body.devCode,
        fullName: 'Kiran Rao',
        orgType: 'SUPPLIER',
        organizationName: 'Rao Canteen Services',
        businessType: 'COMMERCIAL_KITCHEN',
        city: 'Bangalore',
      })
      .expect(201);
    expect(otpVerify.body.accessToken).toBeTruthy();

    await request(app.getHttpServer())
      .post('/api/v1/public/callbacks')
      .send({
        businessName: 'Madiwala Fruit Traders',
        contactPerson: 'Amol Gowda',
        phone: '+919845077665',
        location: 'Madiwala, Bangalore',
        estimatedDailyKg: 600,
      })
      .expect(201);

    const kpis = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/kpis')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(kpis.body.kpis.northStarAcceptedKg).toBeGreaterThanOrEqual(1800);

    // Demo profiles list & 1-click portal-scoped demo login
    const demoSup = await request(app.getHttpServer())
      .get('/api/v1/auth/demo-profiles?portal=SUPPLIER')
      .expect(200);
    expect(demoSup.body.length).toBeGreaterThanOrEqual(1);
    expect(demoSup.body.every((p: { orgType: string }) => p.orgType === 'SUPPLIER')).toBe(true);

    const demoLoginOk = await request(app.getHttpServer())
      .post('/api/v1/auth/demo-login')
      .send({ userId: demoSup.body[0].userId, portal: 'SUPPLIER' })
      .expect(201);
    expect(demoLoginOk.body.accessToken).toBeTruthy();

    await request(app.getHttpServer())
      .post('/api/v1/auth/demo-login')
      .send({ userId: demoSup.body[0].userId, portal: 'PLANT' })
      .expect(403);
  });

  it('exercises all remaining supplier, plant, marketplace, finance, trust, and admin endpoints cleanly', async () => {
    await request(app.getHttpServer()).get('/api/v1/public/pilot-summary').expect(200);
    const pubPlants = await request(app.getHttpServer()).get('/api/v1/plants/public').expect(200);
    expect(Array.isArray(pubPlants.body)).toBe(true);

    // Supplier endpoints & supply infographics
    const supOverview = await request(app.getHttpServer())
      .get('/api/v1/supplier/overview')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);
    expect(supOverview.body.supplyPipeline).toBeDefined();
    expect(Array.isArray(supOverview.body.suppliedByCategory)).toBe(true);
    expect(Array.isArray(supOverview.body.supplySeries)).toBe(true);

    const supProfile = await request(app.getHttpServer())
      .get('/api/v1/supplier/profile')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);
    expect(supProfile.body).toBeDefined();

    await request(app.getHttpServer())
      .put('/api/v1/supplier/profile')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        businessType: 'RESTAURANT',
        primaryMotivation: 'SELL_WASTE',
        locality: 'Indiranagar',
        city: 'Bangalore',
        latitude: 12.9716,
        longitude: 77.6412,
        contactPerson: 'Rohan Rao',
      })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/supplier/waste-profiles')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/supplier/waste-profiles')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        categoryId,
        typicalQuantityKg: 350,
        frequency: 'DAILY',
        city: 'Bangalore',
        locality: 'Indiranagar',
        latitude: 12.9716,
        longitude: 77.6412,
        storageConditions: 'Covered SS bins',
        segregationPractices: 'Source segregated',
        knownContamination: 'None declared',
        collectionAvailability: '08:00-11:00',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/supplier/listings/${listingId}`)
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({ status: 'ACTIVE', title: 'Updated Supplier Listing Title', quantityKg: 1100 })
      .expect(200);

    const tempListingRes = await request(app.getHttpServer())
      .post('/api/v1/supplier/listings')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        categoryId,
        title: 'Temporary Listing To Delete',
        quantityKg: 120,
        frequency: 'ONE_TIME',
        availableFrom: '2026-12-01',
        availableUntil: '2026-12-31',
        sourceDescription: 'Kitchen waste',
        storageConditions: 'Covered bins',
        knownContamination: 'None declared',
        commercialPreference: 'OPEN_TO_NEGOTIATION',
        collectionPreference: 'PLANT_PICKUP',
        motivation: 'RELIABLE_COLLECTION',
        locality: 'Indiranagar',
        city: 'Bangalore',
        latitude: 12.9716,
        longitude: 77.6412,
      })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/api/v1/supplier/listings/${tempListingRes.body.id}`)
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);

    const afterDeleteListings = await request(app.getHttpServer())
      .get('/api/v1/supplier/listings')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);
    expect(
      afterDeleteListings.body.some((l: { id: string }) => l.id === tempListingRes.body.id),
    ).toBe(false);

    await request(app.getHttpServer())
      .get('/api/v1/supplier/referrals')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);

    // Plant endpoints & energy yield infographics
    const plantOverview = await request(app.getHttpServer())
      .get('/api/v1/plants/me/overview')
      .set('Authorization', `Bearer ${plantToken}`)
      .expect(200);
    expect(plantOverview.body.energySummary).toBeDefined();
    expect(plantOverview.body.energySummary.estimatedEnergyKwh).toBeGreaterThan(0);
    expect(plantOverview.body.energySummary.estimatedCylindersSaved).toBeGreaterThan(0);
    expect(plantOverview.body.energySummary.estimatedFuelValueInr).toBeGreaterThan(0);
    expect(typeof plantOverview.body.energySummary.netMoneySavedInr).toBe('number');
    expect(Array.isArray(plantOverview.body.intakeByCategory)).toBe(true);
    expect(Array.isArray(plantOverview.body.intakeSeries)).toBe(true);

    const plantProfile = await request(app.getHttpServer())
      .get('/api/v1/plants/me/profile')
      .set('Authorization', `Bearer ${plantToken}`)
      .expect(200);
    expect(plantProfile.body.profile.id).toBe(plantProfileId);

    await request(app.getHttpServer())
      .put('/api/v1/plants/me/profile')
      .set('Authorization', `Bearer ${plantToken}`)
      .send({
        plantName: plantProfile.body.profile.plantName,
        plantType: 'CBG',
        dailyCapacityKg: 25000,
        serviceRadiusKm: 45,
        addressLine: 'Plot 44, Peenya Industrial Area',
        locality: 'Peenya',
        city: 'Bangalore',
        latitude: 13.0285,
        longitude: 77.5197,
        operationalHours: '06:00-22:00',
        weighbridgeAvailable: true,
        supportedCollectionMethods: ['PLANT_PICKUP', 'SUPPLIER_DELIVERY'],
        commercialModelsSupported: ['PAID_SUPPLY', 'FREE_SUPPLY'],
        description: 'Peenya CSTR CBG digester',
      })
      .expect(200);

    await request(app.getHttpServer())
      .put('/api/v1/plants/me/acceptance')
      .set('Authorization', `Bearer ${plantToken}`)
      .send({
        rules: [
          {
            categoryId,
            minBatchKg: 100,
            maxContaminationPct: 5,
            segregationRequired: 'Plastic-free kitchen organics',
            notes: 'Primary digester feed',
          },
        ],
      })
      .expect(200);

    const reqCreate = await request(app.getHttpServer())
      .post('/api/v1/plants/me/requirements')
      .set('Authorization', `Bearer ${plantToken}`)
      .send({
        title: 'Bangalore Kitchen Scrap Procurement',
        categoryIds: [categoryId],
        minQuantityKg: 200,
        maxQuantityKg: 3000,
        frequency: 'DAILY',
        commercialModel: 'PAID_SUPPLY',
        ratePerKgInr: 4.5,
        collectionMethod: 'PLANT_PICKUP',
        validFrom: '2026-12-01',
        validUntil: '2027-03-01',
        qualitySpecs: 'Max 5% moisture inert contamination',
        maxContaminationPct: 5,
      })
      .expect(201);
    const reqId = reqCreate.body.id;

    await request(app.getHttpServer())
      .get('/api/v1/plants/me/requirements')
      .set('Authorization', `Bearer ${plantToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/plants/me/requirements/${reqId}`)
      .set('Authorization', `Bearer ${plantToken}`)
      .send({ isActive: true })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/plants/me/inventory')
      .set('Authorization', `Bearer ${plantToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/discover/suppliers')
      .set('Authorization', `Bearer ${plantToken}`)
      .expect(200);

    // Offers, repeat contracts, collections & transactions
    const offersList = await request(app.getHttpServer())
      .get('/api/v1/offers')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);
    expect(Array.isArray(offersList.body)).toBe(true);

    await request(app.getHttpServer())
      .get(`/api/v1/offers/${offerId}/history`)
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);

    const repeatOffer = await request(app.getHttpServer())
      .post(`/api/v1/contracts/${contractId}/repeat`)
      .set('Authorization', `Bearer ${plantToken}`)
      .expect(201);
    const repeatedOfferId = repeatOffer.body.id;

    await request(app.getHttpServer())
      .post(`/api/v1/offers/${repeatedOfferId}/withdraw`)
      .set('Authorization', `Bearer ${plantToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/contracts')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/collections')
      .set('Authorization', `Bearer ${plantToken}`)
      .expect(200);

    const txList = await request(app.getHttpServer())
      .get('/api/v1/transactions')
      .set('Authorization', `Bearer ${plantToken}`)
      .expect(200);
    expect(Array.isArray(txList.body)).toBe(true);
    if (txList.body.length > 0) {
      await request(app.getHttpServer())
        .post(`/api/v1/transactions/${txList.body[0].id}/payments`)
        .set('Authorization', `Bearer ${plantToken}`)
        .send({
          paidAmountInr: 1000,
          paymentReference: 'UTR-BLR-9012',
          paymentMethod: 'BANK_TRANSFER',
        })
        .expect(201);

      const supTxns = await request(app.getHttpServer())
        .get('/api/v1/transactions')
        .set('Authorization', `Bearer ${supplierToken}`)
        .expect(200);
      const updatedTxn = supTxns.body.find((t: { id: string }) => t.id === txList.body[0].id);
      expect(updatedTxn.paidTotalInr).toBeGreaterThanOrEqual(1000);
      expect(Array.isArray(updatedTxn.paymentRecords)).toBe(true);
      expect(updatedTxn.paymentRecords[0].paymentReference).toBe('UTR-BLR-9012');
    }

    // Trust, disputes, reviews, reports, organization updates
    const myVerif = await request(app.getHttpServer())
      .get('/api/v1/verifications/me')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(200);
    expect(myVerif.body).toBeDefined();

    const disputeRes = await request(app.getHttpServer())
      .post('/api/v1/disputes')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        collectionOrderId: collectionId,
        category: 'QUANTITY_DISCREPANCY',
        description: 'Weighbridge docket differed by 30 kg at gate',
      })
      .expect(201);
    const disputeId = disputeRes.body.id;

    await request(app.getHttpServer())
      .get('/api/v1/disputes')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/disputes/${disputeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'RESOLVED',
        resolutionNotes: 'Verified dual weighbridge tickets and closed',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${plantToken}`)
      .send({
        contractId,
        communicationScore: 5,
        reliabilityScore: 5,
        timelinessScore: 4,
        collectionScore: 5,
        qualityScore: 5,
        comment: 'Consistent source separation from Koramangala kitchen',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        reportedOrgId: plantProfile.body.profile.organizationId,
        reason: 'Requested faster gate weighbridge confirmation turnaround',
      })
      .expect(201);

    const orgId = supProfile.body.organizationId;
    if (orgId) {
      await request(app.getHttpServer())
        .get(`/api/v1/organizations/${orgId}`)
        .set('Authorization', `Bearer ${supplierToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/api/v1/organizations/${orgId}`)
        .set('Authorization', `Bearer ${supplierToken}`)
        .send({ city: 'Bangalore', addressLine: '100 Feet Road, Indiranagar' })
        .expect(200);
    }

    // Admin endpoints
    await request(app.getHttpServer())
      .get('/api/v1/admin/organizations')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const leadsRes = await request(app.getHttpServer())
      .get('/api/v1/admin/leads')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    if (Array.isArray(leadsRes.body) && leadsRes.body.length > 0) {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/leads/${leadsRes.body[0].id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'CONTACTED' })
        .expect(200);
    }

    await request(app.getHttpServer())
      .post('/api/v1/admin/assisted-onboarding')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessName: 'Ulsoor Market Vendors',
        contactPerson: 'Deepak Nair',
        phone: `+919845${String(Date.now()).slice(-6)}`,
        businessType: 'FRUIT_VEG_MARKET',
        city: 'Bangalore',
        locality: 'Ulsoor',
        latitude: 12.9817,
        longitude: 77.6286,
        consentRecorded: true,
        categoryId,
        typicalQuantityKg: 420,
        frequency: 'DAILY',
      })
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/admin/listings')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/listings/${listingId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE', moderationNotes: 'Verified segregation notes' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
