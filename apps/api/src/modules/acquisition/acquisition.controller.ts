import crypto from 'node:crypto';
import { Body, Controller, Get, Inject, NotFoundException, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import {
  assistedOnboardingSchema,
  callbackRequestSchema,
  updateLeadSchema,
} from '@biosetu/shared';
import {
  CurrentUser,
  JwtAuthGuard,
  RequirePermissions,
  type AuthUserContext,
} from '../../common/auth.guard.js';
import { AuditService } from '../../common/audit.service.js';
import { ZodValidationPipe } from '../../common/zod.pipe.js';
import { isPostgisAvailable, queryMany, queryOne, withTransaction } from '../../db/pool.js';

@ApiTags('acquisition')
@Controller()
export class AcquisitionController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  @Post('public/callbacks')
  async createCallback(
    @Body(new ZodValidationPipe(callbackRequestSchema))
    body: z.infer<typeof callbackRequestSchema>,
  ) {
    return withTransaction(async (client) => {
      const cbRes = await client.query<{ id: string }>(
        `INSERT INTO callback_requests
          (business_name, contact_person, phone, location, waste_category_slug, estimated_daily_kg, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [
          body.businessName,
          body.contactPerson,
          body.phone,
          body.location,
          body.wasteCategorySlug ?? null,
          body.estimatedDailyKg ?? null,
          body.notes ?? null,
        ],
      );

      const leadRes = await client.query<{ id: string }>(
        `INSERT INTO leads
          (callback_request_id, lead_source, business_name, contact_person, phone, location, waste_category, estimated_quantity_kg, status)
         VALUES ($1, 'CALLBACK_FORM', $2, $3, $4, $5, $6, $7, 'NEW') RETURNING id`,
        [
          cbRes.rows[0].id,
          body.businessName,
          body.contactPerson,
          body.phone,
          body.location,
          body.wasteCategorySlug ?? null,
          body.estimatedDailyKg ?? null,
        ],
      );

      return {
        callbackRequestId: cbRes.rows[0].id,
        leadId: leadRes.rows[0].id,
        message: 'Callback request recorded. A Bangalore onboarding representative will reach out.',
      };
    });
  }

  @Get('public/pilot-summary')
  async getPublicPilotSummary() {
    const counts = await queryOne(
      `SELECT
        (SELECT COUNT(*)::int FROM plant_profiles pp JOIN organizations o ON o.id = pp.organization_id WHERE o.verification_status = 'VERIFIED' AND pp.is_accepting = TRUE) AS "verifiedPlants",
        (SELECT COUNT(*)::int FROM feedstock_categories WHERE parent_id IS NULL AND is_active = TRUE) AS "feedstockCategories",
        (SELECT COALESCE(SUM(qi.accepted_kg), 0)::float FROM quality_inspections qi) AS "totalAcceptedKg"`,
    );
    const sampleReconciliation = await queryOne(
      `SELECT co.order_number AS "orderNumber", sup.name AS "supplierName", sup.city AS "supplierCity",
              pp.plant_name AS "plantName", fc.name AS "categoryName",
              dr.declared_kg::float AS "declaredKg", dr.pickup_kg::float AS "pickupKg",
              dr.receiving_kg::float AS "receivingKg", qi.accepted_kg::float AS "acceptedKg",
              qi.rejected_kg::float AS "rejectedKg", qi.physical_discrepancy_kg::float AS "physicalDiscrepancyKg",
              ft.commercial_model AS "commercialModel", ft.net_supplier_amount_inr::float AS "netSupplierAmountInr"
       FROM quality_inspections qi
       JOIN delivery_records dr ON dr.id = qi.delivery_record_id
       JOIN collection_orders co ON co.id = dr.collection_order_id
       JOIN supply_contracts sc ON sc.id = co.contract_id
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN organizations sup ON sup.id = sp.organization_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       JOIN feedstock_categories fc ON fc.id = sc.category_id
       LEFT JOIN financial_transactions ft ON ft.collection_order_id = co.id
       ORDER BY qi.inspected_at DESC LIMIT 1`,
    );
    return {
      region: 'Bangalore Pilot',
      supportPhone: process.env.SUPPORT_PHONE ?? '+918041001100',
      whatsappNumber: process.env.WHATSAPP_SUPPORT_NUMBER ?? '+918041001100',
      supportEmail: process.env.SUPPORT_EMAIL ?? 'support@wasteinenergyout.in',
      counts,
      sampleReconciliation,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('ops:leads')
  @Get('admin/leads')
  listLeads() {
    return queryMany(
      `SELECT l.id, l.lead_source AS "leadSource", l.business_name AS "businessName",
              l.contact_person AS "contactPerson", l.phone, l.location,
              l.waste_category AS "wasteCategory", l.estimated_quantity_kg::float AS "estimatedQuantityKg",
              l.status, l.converted_org_id AS "convertedOrgId", l.created_at AS "createdAt"
       FROM leads l ORDER BY l.created_at DESC`,
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('ops:leads')
  @Patch('admin/leads/:id')
  async updateLead(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(updateLeadSchema)) body: z.infer<typeof updateLeadSchema>,
  ) {
    const updated = await withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE leads SET status = $2, updated_at = NOW() WHERE id = $1
         RETURNING id, status`,
        [id, body.status],
      );
      if (!res.rows[0]) throw new NotFoundException('Lead not found');
      if (body.note) {
        await client.query(
          `INSERT INTO lead_activities (lead_id, actor_user_id, activity_type, note)
           VALUES ($1, $2, 'STATUS_UPDATE', $3)`,
          [id, user.userId, body.note],
        );
      }
      return res.rows[0];
    });
    return updated;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('ops:assisted_onboarding')
  @Post('admin/assisted-onboarding')
  async assistedOnboard(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(assistedOnboardingSchema))
    body: z.infer<typeof assistedOnboardingSchema>,
  ) {
    const hasPostgis = await isPostgisAvailable();
    return withTransaction(async (client) => {
      const userRes = await client.query<{ id: string }>(
        `INSERT INTO users (full_name, phone, email, phone_verified)
         VALUES ($1, $2, $3, FALSE) RETURNING id`,
        [body.contactPerson, body.phone, body.email ?? null],
      );
      const newUserId = userRes.rows[0].id;

      const refCode = `${body.businessName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const orgRes = await client.query<{ id: string }>(
        `INSERT INTO organizations (name, org_type, city, address_line, verification_status, referral_code, created_by_user_id)
         VALUES ($1, 'SUPPLIER', $2, $3, 'PENDING', $4, $5) RETURNING id`,
        [body.businessName, body.city, `${body.locality}, ${body.city}`, refCode, user.userId],
      );
      const orgId = orgRes.rows[0].id;

      const roleRes = await client.query<{ id: string }>(
        `SELECT id FROM roles WHERE key = 'SUPPLIER_ADMIN'`,
      );
      await client.query(
        `INSERT INTO organization_members (organization_id, user_id, role_id, is_primary)
         VALUES ($1, $2, $3, TRUE)`,
        [orgId, newUserId, roleRes.rows[0].id],
      );

      const spRes = await client.query<{ id: string }>(
        `INSERT INTO supplier_profiles
          (organization_id, business_type, locality, city, latitude, longitude, contact_person, assisted_by_ops, consent_recorded_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, NOW()) RETURNING id`,
        [
          orgId,
          body.businessType,
          body.locality,
          body.city,
          body.latitude,
          body.longitude,
          body.contactPerson,
        ],
      );
      const supplierProfileId = spRes.rows[0].id;

      await client.query(
        `INSERT INTO waste_generation_profiles
          (supplier_profile_id, category_id, typical_quantity_kg, frequency, city, locality, latitude, longitude, storage_conditions, segregation_practices, collection_availability)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Covered bins (recorded during assisted onboarding)', 'Source-segregated organics', 'Morning collection window')`,
        [
          supplierProfileId,
          body.categoryId,
          body.typicalQuantityKg,
          body.frequency,
          body.city,
          body.locality,
          body.latitude,
          body.longitude,
        ],
      );

      let listingId: string | null = null;
      if (body.publishInitialListing) {
        const listRes = await client.query<{ id: string }>(
          `INSERT INTO waste_listings
            (supplier_profile_id, category_id, title, quantity_kg, remaining_quantity_kg, frequency, available_from, available_until, source_description, storage_conditions, commercial_preference, collection_preference, locality, city, latitude, longitude)
           VALUES ($1, $2, $3, $4, $4, $5, CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days', $6, 'Covered bins at loading gate', $7, $8, $9, $10, $11, $12)
           RETURNING id`,
          [
            supplierProfileId,
            body.categoryId,
            `${body.businessName} — ${body.locality} Organic Feedstock`,
            body.typicalQuantityKg,
            body.frequency,
            `Assisted listing created with business consent by ${user.fullName}.`,
            body.commercialPreference,
            body.collectionPreference,
            body.locality,
            body.city,
            body.latitude,
            body.longitude,
          ],
        );
        listingId = listRes.rows[0].id;
      }

      if (hasPostgis) {
        await client.query(
          `UPDATE supplier_profiles SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
          [body.longitude, body.latitude, supplierProfileId],
        );
        if (listingId) {
          await client.query(
            `UPDATE waste_listings SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
            [body.longitude, body.latitude, listingId],
          );
        }
      }

      if (body.leadId) {
        await client.query(
          `UPDATE leads SET status = 'CONVERTED', converted_org_id = $2, updated_at = NOW() WHERE id = $1`,
          [body.leadId, orgId],
        );
      }

      await this.audit.log(
        {
          actorUserId: user.userId,
          actorOrgId: user.organizationId,
          action: 'ASSISTED_SUPPLIER_ONBOARDED',
          entityType: 'ORGANIZATION',
          entityId: orgId,
          metadata: { leadId: body.leadId ?? null, listingId },
        },
        client,
      );

      return { organizationId: orgId, supplierProfileId, listingId };
    });
  }
}
