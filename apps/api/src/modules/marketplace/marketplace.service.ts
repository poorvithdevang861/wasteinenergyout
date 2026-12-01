import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import type { counterOfferSchema, createOfferSchema } from '@biosetu/shared';
import { AuditService } from '../../common/audit.service.js';
import type { AuthUserContext } from '../../common/auth.guard.js';
import { queryMany, queryOne, withTransaction } from '../../db/pool.js';

@Injectable()
export class MarketplaceService {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  private async ensureOfferParticipant(offerId: string, user: AuthUserContext) {
    const row = await queryOne<{
      id: string;
      thread_id: string;
      listing_id: string;
      plant_profile_id: string;
      supplier_org_id: string;
      plant_org_id: string;
      initiated_by_org_id: string;
      version: number;
      status: string;
      expires_at: string;
      quantity_kg: string;
      frequency: string;
      commercial_model: string;
      price_per_kg_inr: string;
      collection_method: string;
      transport_fee_inr: string;
      transport_paid_by: string;
      contract_duration_days: number;
      quantity_tolerance_pct: string;
      quality_requirements: string;
      cancellation_conditions: string;
      supplier_profile_id: string;
      category_id: string;
    }>(
      `SELECT po.*, sp.id AS supplier_profile_id, sp.organization_id AS supplier_org_id,
              pp.organization_id AS plant_org_id, wl.category_id
       FROM procurement_offers po
       JOIN waste_listings wl ON wl.id = po.listing_id
       JOIN supplier_profiles sp ON sp.id = wl.supplier_profile_id
       JOIN plant_profiles pp ON pp.id = po.plant_profile_id
       WHERE po.id = $1`,
      [offerId],
    );
    if (!row) throw new NotFoundException('Offer not found');
    const isParticipant =
      row.supplier_org_id === user.organizationId ||
      row.plant_org_id === user.organizationId ||
      user.roleKey === 'PLATFORM_ADMIN';
    if (!isParticipant) throw new ForbiddenException('Not authorized for this offer');
    return row;
  }

  async listOffers(user: AuthUserContext) {
    return queryMany(
      `SELECT po.id, po.thread_id AS "threadId", po.parent_offer_id AS "parentOfferId",
              po.listing_id AS "listingId", wl.title AS "listingTitle",
              po.plant_profile_id AS "plantProfileId", pp.plant_name AS "plantName",
              sp.organization_id AS "supplierOrgId", sup_org.name AS "supplierName",
              pp.organization_id AS "plantOrgId",
              po.initiated_by_org_id AS "initiatedByOrgId",
              po.version, po.quantity_kg::float AS "quantityKg", po.frequency,
              po.commercial_model AS "commercialModel", po.price_per_kg_inr::float AS "pricePerKgInr",
              po.collection_method AS "collectionMethod", po.transport_fee_inr::float AS "transportFeeInr",
              po.transport_paid_by AS "transportPaidBy",
              po.contract_duration_days AS "contractDurationDays",
              po.quantity_tolerance_pct::float AS "quantityTolerancePct",
              po.quality_requirements AS "qualityRequirements",
              po.cancellation_conditions AS "cancellationConditions",
              po.notes, po.status, po.expires_at AS "expiresAt", po.created_at AS "createdAt"
       FROM procurement_offers po
       JOIN waste_listings wl ON wl.id = po.listing_id
       JOIN supplier_profiles sp ON sp.id = wl.supplier_profile_id
       JOIN organizations sup_org ON sup_org.id = sp.organization_id
       JOIN plant_profiles pp ON pp.id = po.plant_profile_id
       WHERE ($1 = 'PLATFORM_ADMIN' OR sp.organization_id = $2 OR pp.organization_id = $2)
       ORDER BY po.created_at DESC`,
      [user.roleKey, user.organizationId],
    );
  }

  async createOffer(
    user: AuthUserContext,
    body: z.infer<typeof createOfferSchema>,
    idempotencyKey?: string,
  ) {
    if (idempotencyKey) {
      const existing = await queryOne<{ id: string }>(
        `SELECT id FROM procurement_offers WHERE idempotency_key = $1`,
        [idempotencyKey],
      );
      if (existing) return existing;
    }

    const parties = await queryOne<{
      listing_id: string;
      supplier_org_id: string;
      plant_id: string;
      plant_org_id: string;
    }>(
      `SELECT wl.id AS listing_id, sp.organization_id AS supplier_org_id,
              pp.id AS plant_id, pp.organization_id AS plant_org_id
       FROM waste_listings wl
       JOIN supplier_profiles sp ON sp.id = wl.supplier_profile_id
       JOIN plant_profiles pp ON pp.id = $2
       WHERE wl.id = $1`,
      [body.listingId, body.plantId],
    );

    if (!parties) throw new NotFoundException('Listing or plant not found');
    if (
      user.organizationId !== parties.supplier_org_id &&
      user.organizationId !== parties.plant_org_id &&
      user.roleKey !== 'PLATFORM_ADMIN'
    ) {
      throw new ForbiddenException('Only the listing supplier or target plant can initiate an offer');
    }

    const threadId = crypto.randomUUID();
    const created = await queryOne<{ id: string; threadId: string; status: string }>(
      `INSERT INTO procurement_offers
        (thread_id, listing_id, plant_profile_id, procurement_requirement_id, initiated_by_org_id, initiated_by_user_id, version, quantity_kg, frequency, commercial_model, price_per_kg_inr, collection_method, transport_fee_inr, transport_paid_by, contract_duration_days, quantity_tolerance_pct, quality_requirements, cancellation_conditions, notes, expires_at, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, $6, 1, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, NOW() + ($19 || ' hours')::interval, $20)
       RETURNING id, thread_id AS "threadId", status`,
      [
        threadId,
        body.listingId,
        body.plantId,
        body.procurementRequirementId ?? null,
        user.organizationId,
        user.userId,
        body.quantityKg,
        body.frequency,
        body.commercialModel,
        body.pricePerKgInr,
        body.collectionMethod,
        body.transportFeeInr,
        body.transportPaidBy,
        body.contractDurationDays,
        body.quantityTolerancePct,
        body.qualityRequirements,
        body.cancellationConditions,
        body.notes ?? null,
        String(body.validHours),
        idempotencyKey ?? null,
      ],
    );

    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'OFFER_CREATED',
      entityType: 'PROCUREMENT_OFFER',
      entityId: created?.id,
    });
    return created;
  }

  async counterOffer(
    offerId: string,
    user: AuthUserContext,
    body: z.infer<typeof counterOfferSchema>,
  ) {
    const parent = await this.ensureOfferParticipant(offerId, user);
    if (parent.status !== 'PENDING') {
      throw new ConflictException(`Cannot counter an offer in status ${parent.status}`);
    }
    if (parent.initiated_by_org_id === user.organizationId) {
      throw new ForbiddenException('Wait for the counterparty to respond, or withdraw your offer');
    }
    if (new Date(parent.expires_at).getTime() < Date.now()) {
      await queryOne(`UPDATE procurement_offers SET status = 'EXPIRED' WHERE id = $1`, [offerId]);
      throw new ConflictException('Offer has expired');
    }

    return withTransaction(async (client) => {
      await client.query(
        `UPDATE procurement_offers SET status = 'COUNTERED', responded_by_user_id = $2, responded_at = NOW() WHERE id = $1`,
        [offerId, user.userId],
      );
      const res = await client.query<{ id: string; version: number; status: string }>(
        `INSERT INTO procurement_offers
          (thread_id, parent_offer_id, listing_id, plant_profile_id, procurement_requirement_id, initiated_by_org_id, initiated_by_user_id, version, quantity_kg, frequency, commercial_model, price_per_kg_inr, collection_method, transport_fee_inr, transport_paid_by, contract_duration_days, quantity_tolerance_pct, quality_requirements, cancellation_conditions, notes, expires_at)
         VALUES ($1, $2, $3, $4, NULL, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, NOW() + ($20 || ' hours')::interval)
         RETURNING id, version, status`,
        [
          parent.thread_id,
          offerId,
          parent.listing_id,
          parent.plant_profile_id,
          user.organizationId,
          user.userId,
          parent.version + 1,
          body.quantityKg,
          body.frequency,
          body.commercialModel,
          body.pricePerKgInr,
          body.collectionMethod,
          body.transportFeeInr,
          body.transportPaidBy,
          body.contractDurationDays,
          body.quantityTolerancePct,
          body.qualityRequirements,
          body.cancellationConditions,
          body.notes ?? null,
          String(body.validHours),
        ],
      );
      await this.audit.log(
        {
          actorUserId: user.userId,
          actorOrgId: user.organizationId,
          action: 'OFFER_COUNTERED',
          entityType: 'PROCUREMENT_OFFER',
          entityId: res.rows[0].id,
          metadata: { parentOfferId: offerId },
        },
        client,
      );
      return res.rows[0];
    });
  }

  async acceptOffer(offerId: string, user: AuthUserContext) {
    await this.ensureOfferParticipant(offerId, user);

    return withTransaction(async (client) => {
      const offerRes = await client.query<{
        id: string;
        listing_id: string;
        plant_profile_id: string;
        initiated_by_org_id: string;
        status: string;
        expires_at: string;
        quantity_kg: string;
        frequency: string;
        commercial_model: string;
        price_per_kg_inr: string;
        collection_method: string;
        transport_fee_inr: string;
        transport_paid_by: string;
        contract_duration_days: number;
        quantity_tolerance_pct: string;
        quality_requirements: string;
        cancellation_conditions: string;
      }>(`SELECT * FROM procurement_offers WHERE id = $1 FOR UPDATE`, [offerId]);

      const offer = offerRes.rows[0];
      if (!offer) throw new NotFoundException('Offer not found');

      // Idempotent return if already accepted & contract exists
      if (offer.status === 'ACCEPTED') {
        const existingContract = await client.query(
          `SELECT id, contract_number AS "contractNumber", status FROM supply_contracts WHERE offer_id = $1`,
          [offerId],
        );
        if (existingContract.rows[0]) return existingContract.rows[0];
      }

      if (offer.status !== 'PENDING') {
        throw new ConflictException(`Cannot accept offer in status ${offer.status}`);
      }
      if (offer.initiated_by_org_id === user.organizationId) {
        throw new ForbiddenException('Cannot accept your own offer; the counterparty must confirm');
      }
      if (new Date(offer.expires_at).getTime() < Date.now()) {
        await client.query(`UPDATE procurement_offers SET status = 'EXPIRED' WHERE id = $1`, [
          offerId,
        ]);
        throw new ConflictException('Offer has expired');
      }

      const listingInfo = await client.query<{
        supplier_profile_id: string;
        category_id: string;
      }>(
        `SELECT supplier_profile_id, category_id FROM waste_listings WHERE id = $1`,
        [offer.listing_id],
      );
      if (!listingInfo.rows[0]) throw new BadRequestException('Listing missing');

      await client.query(
        `UPDATE procurement_offers SET status = 'ACCEPTED', responded_by_user_id = $2, responded_at = NOW() WHERE id = $1`,
        [offerId, user.userId],
      );

      const seqRes = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM supply_contracts`,
      );
      const nextNum = Number(seqRes.rows[0].cnt) + 1;
      const contractNumber = `AGR-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;

      const contractRes = await client.query<{
        id: string;
        contractNumber: string;
        status: string;
      }>(
        `INSERT INTO supply_contracts
          (contract_number, offer_id, supplier_profile_id, plant_profile_id, listing_id, category_id, quantity_kg, frequency, commercial_model, price_per_kg_inr, collection_method, transport_fee_inr, transport_paid_by, contract_duration_days, quantity_tolerance_pct, quality_requirements, cancellation_conditions, confirmed_by_supplier_at, confirmed_by_plant_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW(), NOW())
         RETURNING id, contract_number AS "contractNumber", status`,
        [
          contractNumber,
          offerId,
          listingInfo.rows[0].supplier_profile_id,
          offer.plant_profile_id,
          offer.listing_id,
          listingInfo.rows[0].category_id,
          offer.quantity_kg,
          offer.frequency,
          offer.commercial_model,
          offer.price_per_kg_inr,
          offer.collection_method,
          offer.transport_fee_inr,
          offer.transport_paid_by,
          offer.contract_duration_days,
          offer.quantity_tolerance_pct,
          offer.quality_requirements,
          offer.cancellation_conditions,
        ],
      );

      await this.audit.log(
        {
          actorUserId: user.userId,
          actorOrgId: user.organizationId,
          action: 'SUPPLY_CONTRACT_CONFIRMED',
          entityType: 'SUPPLY_CONTRACT',
          entityId: contractRes.rows[0].id,
          metadata: { offerId, contractNumber },
        },
        client,
      );

      return contractRes.rows[0];
    });
  }

  async rejectOrWithdrawOffer(offerId: string, user: AuthUserContext, mode: 'REJECTED' | 'WITHDRAWN') {
    const offer = await this.ensureOfferParticipant(offerId, user);
    if (offer.status !== 'PENDING') {
      throw new ConflictException(`Cannot change offer in status ${offer.status}`);
    }
    if (mode === 'WITHDRAWN' && offer.initiated_by_org_id !== user.organizationId) {
      throw new ForbiddenException('Only the initiator can withdraw an offer');
    }
    if (mode === 'REJECTED' && offer.initiated_by_org_id === user.organizationId) {
      throw new ForbiddenException('Use withdraw for your own offer');
    }

    const updated = await queryOne(
      `UPDATE procurement_offers SET status = $2, responded_by_user_id = $3, responded_at = NOW()
       WHERE id = $1 RETURNING id, status`,
      [offerId, mode, user.userId],
    );
    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: `OFFER_${mode}`,
      entityType: 'PROCUREMENT_OFFER',
      entityId: offerId,
    });
    return updated;
  }

  async getThreadHistory(offerId: string, user: AuthUserContext) {
    const offer = await this.ensureOfferParticipant(offerId, user);
    return queryMany(
      `SELECT po.id, po.version, po.status, po.quantity_kg::float AS "quantityKg",
              po.commercial_model AS "commercialModel", po.price_per_kg_inr::float AS "pricePerKgInr",
              po.collection_method AS "collectionMethod", po.transport_fee_inr::float AS "transportFeeInr",
              po.notes, o.name AS "initiatedByOrgName", po.created_at AS "createdAt"
       FROM procurement_offers po
       JOIN organizations o ON o.id = po.initiated_by_org_id
       WHERE po.thread_id = $1
       ORDER BY po.version ASC`,
      [offer.thread_id],
    );
  }

  async listContracts(user: AuthUserContext) {
    return queryMany(
      `SELECT sc.id, sc.contract_number AS "contractNumber", sc.status,
              sc.quantity_kg::float AS "quantityKg", sc.frequency,
              sc.commercial_model AS "commercialModel", sc.price_per_kg_inr::float AS "pricePerKgInr",
              sc.collection_method AS "collectionMethod",
              sc.transport_fee_inr::float AS "transportFeeInr", sc.transport_paid_by AS "transportPaidBy",
              sc.contract_duration_days AS "contractDurationDays",
              sc.quantity_tolerance_pct::float AS "quantityTolerancePct",
              sc.quality_requirements AS "qualityRequirements",
              sc.cancellation_conditions AS "cancellationConditions",
              fc.name AS "categoryName",
              sup_org.name AS "supplierName", sup_org.id AS "supplierOrgId",
              pp.plant_name AS "plantName", pp.organization_id AS "plantOrgId",
              sc.listing_id AS "listingId", sc.plant_profile_id AS "plantProfileId",
              sc.created_at AS "createdAt"
       FROM supply_contracts sc
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN organizations sup_org ON sup_org.id = sp.organization_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       JOIN feedstock_categories fc ON fc.id = sc.category_id
       WHERE ($1 = 'PLATFORM_ADMIN' OR sp.organization_id = $2 OR pp.organization_id = $2)
       ORDER BY sc.created_at DESC`,
      [user.roleKey, user.organizationId],
    );
  }

  async repeatContract(contractId: string, user: AuthUserContext) {
    const sc = await queryOne<{
      id: string;
      listing_id: string;
      plant_profile_id: string;
      supplier_org_id: string;
      plant_org_id: string;
      quantity_kg: string;
      frequency: string;
      commercial_model: 'PAID_SUPPLY' | 'FREE_SUPPLY' | 'DISPOSAL_FEE';
      price_per_kg_inr: string;
      collection_method: 'PLANT_PICKUP' | 'SUPPLIER_DELIVERY' | 'THIRD_PARTY_LOGISTICS';
      transport_fee_inr: string;
      transport_paid_by: 'SUPPLIER' | 'PLANT' | 'SHARED';
      contract_duration_days: number;
      quantity_tolerance_pct: string;
      quality_requirements: string;
      cancellation_conditions: string;
    }>(
      `SELECT sc.*, sp.organization_id AS supplier_org_id, pp.organization_id AS plant_org_id
       FROM supply_contracts sc
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       WHERE sc.id = $1`,
      [contractId],
    );
    if (!sc) throw new NotFoundException('Contract not found');
    if (sc.supplier_org_id !== user.organizationId && sc.plant_org_id !== user.organizationId) {
      throw new ForbiddenException('Not authorized to repeat this agreement');
    }

    return this.createOffer(user, {
      listingId: sc.listing_id,
      plantId: sc.plant_profile_id,
      quantityKg: Number(sc.quantity_kg),
      frequency: sc.frequency as 'DAILY',
      commercialModel: sc.commercial_model,
      pricePerKgInr: Number(sc.price_per_kg_inr),
      collectionMethod: sc.collection_method,
      transportFeeInr: Number(sc.transport_fee_inr),
      transportPaidBy: sc.transport_paid_by,
      contractDurationDays: sc.contract_duration_days,
      quantityTolerancePct: Number(sc.quantity_tolerance_pct),
      qualityRequirements: sc.quality_requirements,
      cancellationConditions: sc.cancellation_conditions,
      validHours: 72,
      notes: `Repeat supply proposal based on agreement`,
    });
  }
}
