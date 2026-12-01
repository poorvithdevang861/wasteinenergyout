import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  computeFinancialSettlement,
  computeQuantityReconciliation,
  type CommercialModel,
  type recordInspectionSchema,
  type scheduleCollectionSchema,
} from '@biosetu/shared';
import { AuditService } from '../../common/audit.service.js';
import type { AuthUserContext } from '../../common/auth.guard.js';
import { StorageService } from '../../common/storage.service.js';
import { queryMany, queryOne, withTransaction } from '../../db/pool.js';

@Injectable()
export class LogisticsService {
  constructor(
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  async listCollections(user: AuthUserContext) {
    return queryMany(
      `SELECT co.id, co.order_number AS "orderNumber", co.contract_id AS "contractId",
              sc.contract_number AS "contractNumber",
              co.scheduled_date AS "scheduledDate", co.collection_method AS "collectionMethod",
              co.assigned_party_name AS "assignedPartyName", co.vehicle_number AS "vehicleNumber",
              co.driver_phone AS "driverPhone",
              co.declared_kg::float AS "declaredKg", co.pickup_kg::float AS "pickupKg",
              co.pickup_confirmed_at AS "pickupConfirmedAt", co.status,
              sup_org.name AS "supplierName", sup_org.id AS "supplierOrgId",
              pp.plant_name AS "plantName", pp.organization_id AS "plantOrgId",
              fc.name AS "categoryName",
              dr.receiving_kg::float AS "receivingKg", dr.delivered_at AS "deliveredAt",
              dr.weighbridge_slip_ref AS "weighbridgeSlipRef",
              qi.accepted_kg::float AS "acceptedKg", qi.rejected_kg::float AS "rejectedKg",
              qi.physical_discrepancy_kg::float AS "physicalDiscrepancyKg",
              qi.outcome AS "inspectionOutcome", qi.rejection_reason AS "rejectionReason"
       FROM collection_orders co
       JOIN supply_contracts sc ON sc.id = co.contract_id
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN organizations sup_org ON sup_org.id = sp.organization_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       JOIN feedstock_categories fc ON fc.id = sc.category_id
       LEFT JOIN delivery_records dr ON dr.collection_order_id = co.id
       LEFT JOIN quality_inspections qi ON qi.delivery_record_id = dr.id
       WHERE ($1 = 'PLATFORM_ADMIN' OR sp.organization_id = $2 OR pp.organization_id = $2 OR co.assigned_logistics_org_id = $2)
       ORDER BY co.scheduled_date DESC`,
      [user.roleKey, user.organizationId],
    );
  }

  async scheduleCollection(
    user: AuthUserContext,
    body: z.infer<typeof scheduleCollectionSchema>,
  ) {
    const sc = await queryOne<{
      id: string;
      status: string;
      supplier_org_id: string;
      plant_org_id: string;
    }>(
      `SELECT sc.id, sc.status, sp.organization_id AS supplier_org_id, pp.organization_id AS plant_org_id
       FROM supply_contracts sc
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       WHERE sc.id = $1`,
      [body.contractId],
    );
    if (!sc) throw new NotFoundException('Supply agreement not found');
    if (sc.status !== 'ACTIVE') throw new ConflictException('Supply agreement is not active');
    if (
      sc.supplier_org_id !== user.organizationId &&
      sc.plant_org_id !== user.organizationId
    ) {
      throw new ForbiddenException('Not authorized to schedule collection for this agreement');
    }

    const seq = await queryOne<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM collection_orders`);
    const orderNumber = `COL-${new Date().getFullYear()}-${String(Number(seq?.cnt ?? 0) + 1).padStart(4, '0')}`;

    const created = await queryOne<{ id: string; orderNumber: string; status: string }>(
      `INSERT INTO collection_orders
        (order_number, contract_id, scheduled_date, collection_method, assigned_party_name, vehicle_number, driver_phone, declared_kg, notes)
       VALUES ($1, $2, $3::timestamptz, $4, $5, $6, $7, $8, $9)
       RETURNING id, order_number AS "orderNumber", status`,
      [
        orderNumber,
        body.contractId,
        body.scheduledDate,
        body.collectionMethod,
        body.assignedPartyName,
        body.vehicleNumber ?? null,
        body.driverPhone ?? null,
        body.declaredKg,
        body.notes ?? null,
      ],
    );

    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'COLLECTION_SCHEDULED',
      entityType: 'COLLECTION_ORDER',
      entityId: created?.id,
    });
    return created;
  }

  async confirmPickup(collectionId: string, user: AuthUserContext, pickupKg: number) {
    if (pickupKg <= 0) throw new BadRequestException('Pickup weight must be positive');
    const col = await queryOne<{
      id: string;
      status: string;
      supplier_org_id: string;
      plant_org_id: string;
      assigned_logistics_org_id: string | null;
    }>(
      `SELECT co.id, co.status, sp.organization_id AS supplier_org_id,
              pp.organization_id AS plant_org_id, co.assigned_logistics_org_id
       FROM collection_orders co
       JOIN supply_contracts sc ON sc.id = co.contract_id
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       WHERE co.id = $1`,
      [collectionId],
    );
    if (!col) throw new NotFoundException('Collection order not found');
    if (
      col.supplier_org_id !== user.organizationId &&
      col.plant_org_id !== user.organizationId &&
      col.assigned_logistics_org_id !== user.organizationId &&
      user.roleKey !== 'PLATFORM_ADMIN'
    ) {
      throw new ForbiddenException('Not authorized for this collection');
    }
    if (!['SCHEDULED', 'ASSIGNED'].includes(col.status)) {
      throw new ConflictException(`Cannot confirm pickup in status ${col.status}`);
    }

    const updated = await queryOne(
      `UPDATE collection_orders
       SET pickup_kg = $2, pickup_confirmed_at = NOW(), pickup_confirmed_by_user_id = $3,
           status = 'PICKED_UP', updated_at = NOW()
       WHERE id = $1
       RETURNING id, status, pickup_kg::float AS "pickupKg", pickup_confirmed_at AS "pickupConfirmedAt"`,
      [collectionId, pickupKg, user.userId],
    );

    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'PICKUP_CONFIRMED',
      entityType: 'COLLECTION_ORDER',
      entityId: collectionId,
      metadata: { pickupKg },
    });
    return updated;
  }

  async recordDeliveryAndInspect(
    collectionId: string,
    user: AuthUserContext,
    body: z.infer<typeof recordInspectionSchema> & { weighbridgeSlipRef?: string; notes?: string },
  ) {
    return withTransaction(async (client) => {
      const colRes = await client.query<{
        id: string;
        status: string;
        declared_kg: string;
        pickup_kg: string | null;
        contract_id: string;
        plant_profile_id: string;
        category_id: string;
        supplier_org_id: string;
        plant_org_id: string;
        commercial_model: CommercialModel;
        price_per_kg_inr: string;
        transport_fee_inr: string;
        transport_paid_by: 'SUPPLIER' | 'PLANT' | 'SHARED';
      }>(
        `SELECT co.id, co.status, co.declared_kg, co.pickup_kg, co.contract_id,
                sc.plant_profile_id, sc.category_id,
                sp.organization_id AS supplier_org_id, pp.organization_id AS plant_org_id,
                sc.commercial_model, sc.price_per_kg_inr, sc.transport_fee_inr, sc.transport_paid_by
         FROM collection_orders co
         JOIN supply_contracts sc ON sc.id = co.contract_id
         JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
         JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
         WHERE co.id = $1 FOR UPDATE`,
        [collectionId],
      );

      const col = colRes.rows[0];
      if (!col) throw new NotFoundException('Collection order not found');
      if (col.plant_org_id !== user.organizationId) {
        throw new ForbiddenException('Only the receiving plant can record delivery inspection');
      }
      if (col.status === 'INSPECTED') {
        throw new ConflictException('Delivery inspection has already been finalized and is immutable');
      }

      const reconciliation = computeQuantityReconciliation({
        declaredKg: Number(col.declared_kg),
        pickupKg: col.pickup_kg === null ? null : Number(col.pickup_kg),
        receivingKg: body.receivingKg,
        acceptedKg: body.acceptedKg,
        rejectedKg: body.rejectedKg,
      });

      const delRes = await client.query<{ id: string }>(
        `INSERT INTO delivery_records
          (collection_order_id, declared_kg, pickup_kg, receiving_kg, delivered_at, received_by_user_id, weighbridge_slip_ref, notes)
         VALUES ($1, $2, $3, $4, NOW(), $5, $6, $7)
         RETURNING id`,
        [
          collectionId,
          reconciliation.declaredKg,
          reconciliation.pickupKg,
          reconciliation.receivingKg,
          user.userId,
          body.weighbridgeSlipRef ?? null,
          body.notes ?? null,
        ],
      );
      const deliveryId = delRes.rows[0].id;

      const inspRes = await client.query<{ id: string }>(
        `INSERT INTO quality_inspections
          (delivery_record_id, inspector_user_id, accepted_kg, rejected_kg, physical_discrepancy_kg, outcome, rejection_reason, moisture_notes, contamination_notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          deliveryId,
          user.userId,
          reconciliation.acceptedKg,
          reconciliation.rejectedKg,
          reconciliation.physicalDiscrepancyKg,
          reconciliation.outcome,
          body.rejectionReason ?? null,
          body.moistureNotes ?? null,
          body.contaminationNotes ?? null,
        ],
      );

      // Append-only inventory entry
      await client.query(
        `INSERT INTO inventory_transactions
          (plant_profile_id, category_id, delivery_record_id, quantity_delta_kg, recorded_by_user_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [col.plant_profile_id, col.category_id, deliveryId, reconciliation.acceptedKg, user.userId],
      );

      const feeBps = Number(process.env.DEFAULT_PLATFORM_FEE_BPS ?? 0);
      const settlement = computeFinancialSettlement({
        acceptedKg: reconciliation.acceptedKg,
        commercialModel: col.commercial_model,
        pricePerKgInr: Number(col.price_per_kg_inr),
        transportFeeInr: Number(col.transport_fee_inr),
        transportPaidBy: col.transport_paid_by,
        platformFeeBps: feeBps,
      });

      const txSeq = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM financial_transactions`,
      );
      const txNum = `TXN-${new Date().getFullYear()}-${String(Number(txSeq.rows[0].cnt) + 1).padStart(4, '0')}`;

      const finRes = await client.query<{ id: string }>(
        `INSERT INTO financial_transactions
          (transaction_number, contract_id, collection_order_id, supplier_org_id, plant_org_id, commercial_model, accepted_kg, rate_per_kg_inr, material_amount_inr, disposal_fee_amount_inr, transport_supplier_inr, transport_plant_inr, platform_fee_inr, net_supplier_amount_inr, payment_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         RETURNING id`,
        [
          txNum,
          col.contract_id,
          collectionId,
          col.supplier_org_id,
          col.plant_org_id,
          col.commercial_model,
          reconciliation.acceptedKg,
          col.price_per_kg_inr,
          settlement.materialAmountInr,
          settlement.disposalFeeAmountInr,
          settlement.transportChargeToSupplierInr,
          settlement.transportChargeToPlantInr,
          settlement.platformFeeInr,
          settlement.netSupplierAmountInr,
          col.commercial_model === 'FREE_SUPPLY' && settlement.netSupplierAmountInr === 0
            ? 'WAIVED'
            : 'PENDING',
        ],
      );

      await client.query(
        `INSERT INTO platform_fees (financial_transaction_id, fee_bps, amount_inr) VALUES ($1, $2, $3)`,
        [finRes.rows[0].id, feeBps, settlement.platformFeeInr],
      );

      await client.query(
        `UPDATE collection_orders SET status = 'INSPECTED', updated_at = NOW() WHERE id = $1`,
        [collectionId],
      );

      // Update referral first completed transaction if applicable
      if (reconciliation.acceptedKg > 0) {
        await client.query(
          `UPDATE referrals
           SET first_completed_contract_id = COALESCE(first_completed_contract_id, $2),
               first_completed_at = COALESCE(first_completed_at, NOW())
           WHERE referred_org_id = $1`,
          [col.supplier_org_id, col.contract_id],
        );
      }

      await this.audit.log(
        {
          actorUserId: user.userId,
          actorOrgId: user.organizationId,
          action: 'DELIVERY_INSPECTED_AND_SETTLED',
          entityType: 'COLLECTION_ORDER',
          entityId: collectionId,
          metadata: {
            deliveryId,
            inspectionId: inspRes.rows[0].id,
            transactionId: finRes.rows[0].id,
            acceptedKg: reconciliation.acceptedKg,
            rejectedKg: reconciliation.rejectedKg,
            physicalDiscrepancyKg: reconciliation.physicalDiscrepancyKg,
          },
        },
        client,
      );

      return {
        deliveryId,
        inspectionId: inspRes.rows[0].id,
        financialTransactionId: finRes.rows[0].id,
        transactionNumber: txNum,
        reconciliation,
        settlement,
      };
    });
  }

  async addAttachment(
    collectionId: string,
    user: AuthUserContext,
    attachmentType: string,
    file: { originalname: string; mimetype: string; buffer: Buffer; size: number },
  ) {
    const col = await queryOne<{ id: string }>(
      `SELECT co.id
       FROM collection_orders co
       JOIN supply_contracts sc ON sc.id = co.contract_id
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       WHERE co.id = $1 AND ($2 = 'PLATFORM_ADMIN' OR sp.organization_id = $3 OR pp.organization_id = $3)`,
      [collectionId, user.roleKey, user.organizationId],
    );
    if (!col) throw new ForbiddenException('Collection order not found or not accessible');
    const saved = this.storage.savePrivateFile('deliveries', file);
    return queryOne(
      `INSERT INTO delivery_attachments (collection_order_id, attachment_type, storage_key, original_filename, mime_type, uploaded_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, attachment_type AS "attachmentType", original_filename AS "originalFilename"`,
      [collectionId, attachmentType, saved.storageKey, saved.originalFilename, saved.mimeType, user.userId],
    );
  }

  async listFinancialTransactions(user: AuthUserContext) {
    return queryMany(
      `SELECT ft.id, ft.transaction_number AS "transactionNumber", ft.contract_id AS "contractId",
              sc.contract_number AS "contractNumber", ft.collection_order_id AS "collectionOrderId",
              co.order_number AS "orderNumber",
              ft.commercial_model AS "commercialModel",
              ft.accepted_kg::float AS "acceptedKg", ft.rate_per_kg_inr::float AS "ratePerKgInr",
              ft.material_amount_inr::float AS "materialAmountInr",
              ft.disposal_fee_amount_inr::float AS "disposalFeeAmountInr",
              ft.transport_supplier_inr::float AS "transportSupplierInr",
              ft.transport_plant_inr::float AS "transportPlantInr",
              ft.platform_fee_inr::float AS "platformFeeInr",
              ft.other_charges_inr::float AS "otherChargesInr",
              ft.net_supplier_amount_inr::float AS "netSupplierAmountInr",
              ft.payment_status AS "paymentStatus",
              COALESCE(
                (SELECT SUM(pr.paid_amount_inr) FROM payment_records pr WHERE pr.financial_transaction_id = ft.id),
                0
              )::float AS "paidTotalInr",
              COALESCE(
                (SELECT json_agg(
                   json_build_object(
                     'paidAmountInr', pr.paid_amount_inr::float,
                     'paymentReference', pr.payment_reference,
                     'paymentMethod', pr.payment_method,
                     'paidAt', pr.paid_at
                   ) ORDER BY pr.paid_at DESC
                 )
                 FROM payment_records pr
                 WHERE pr.financial_transaction_id = ft.id),
                '[]'::json
              ) AS "paymentRecords",
              sup_org.name AS "supplierName", plant_org.name AS "plantName",
              ft.created_at AS "createdAt"
       FROM financial_transactions ft
       JOIN supply_contracts sc ON sc.id = ft.contract_id
       JOIN collection_orders co ON co.id = ft.collection_order_id
       JOIN organizations sup_org ON sup_org.id = ft.supplier_org_id
       JOIN organizations plant_org ON plant_org.id = ft.plant_org_id
       WHERE ($1 = 'PLATFORM_ADMIN' OR ft.supplier_org_id = $2 OR ft.plant_org_id = $2)
       ORDER BY ft.created_at DESC`,
      [user.roleKey, user.organizationId],
    );
  }

  async recordPayment(
    transactionId: string,
    user: AuthUserContext,
    body: { paidAmountInr: number; paymentReference: string; paymentMethod: string; notes?: string },
  ) {
    return withTransaction(async (client) => {
      const txRes = await client.query<{
        id: string;
        plant_org_id: string;
        net_supplier_amount_inr: string;
      }>(`SELECT id, plant_org_id, net_supplier_amount_inr FROM financial_transactions WHERE id = $1 FOR UPDATE`, [
        transactionId,
      ]);
      const tx = txRes.rows[0];
      if (!tx) throw new NotFoundException('Transaction not found');
      if (tx.plant_org_id !== user.organizationId && user.roleKey !== 'PLATFORM_ADMIN') {
        throw new ForbiddenException('Not authorized to record payment on this transaction');
      }

      await client.query(
        `INSERT INTO payment_records (financial_transaction_id, paid_amount_inr, payment_reference, payment_method, recorded_by_user_id, notes)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          transactionId,
          body.paidAmountInr,
          body.paymentReference,
          body.paymentMethod,
          user.userId,
          body.notes ?? null,
        ],
      );

      const paidSumRes = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(paid_amount_inr), 0)::text AS total FROM payment_records WHERE financial_transaction_id = $1`,
        [transactionId],
      );
      const totalPaid = Number(paidSumRes.rows[0].total);
      const due = Math.abs(Number(tx.net_supplier_amount_inr));
      const newStatus = totalPaid >= due ? 'SETTLED' : 'PENDING';

      await client.query(
        `UPDATE financial_transactions SET payment_status = $2, updated_at = NOW() WHERE id = $1`,
        [transactionId, newStatus],
      );

      await this.audit.log(
        {
          actorUserId: user.userId,
          actorOrgId: user.organizationId,
          action: 'PAYMENT_RECORDED',
          entityType: 'FINANCIAL_TRANSACTION',
          entityId: transactionId,
          metadata: { paidAmountInr: body.paidAmountInr, newStatus },
        },
        client,
      );

      return { transactionId, totalPaid, paymentStatus: newStatus };
    });
  }
}
