import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  createProcurementRequirementSchema,
  estimateFeedstockEnergyYield,
  plantProfileSchema,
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

const acceptanceRulesSchema = z.object({
  rules: z
    .array(
      z.object({
        categoryId: z.string().uuid(),
        minBatchKg: z.coerce.number().positive(),
        maxContaminationPct: z.coerce.number().min(0).max(50),
        segregationRequired: z.string().trim().min(3).max(400),
        notes: z.string().trim().max(300).optional(),
      }),
    )
    .min(1),
});

@ApiTags('plants')
@Controller('plants')
export class PlantsController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  private async getPlantProfileId(orgId: string): Promise<string> {
    const pp = await queryOne<{ id: string }>(
      `SELECT id FROM plant_profiles WHERE organization_id = $1`,
      [orgId],
    );
    if (!pp) throw new ForbiddenException('Plant profile is only available to plant organizations');
    return pp.id;
  }

  /** Public verified directory preview (privacy-safe) */
  @Get('public')
  async listPublicPlants(@Query('city') city?: string) {
    return queryMany(
      `SELECT pp.id, pp.organization_id AS "organizationId", pp.plant_name AS "plantName",
              pp.plant_type AS "plantType", pp.daily_capacity_kg::float AS "dailyCapacityKg",
              pp.service_radius_km::float AS "serviceRadiusKm", pp.locality, pp.city,
              pp.operational_hours AS "operationalHours",
              pp.weighbridge_available AS "weighbridgeAvailable",
              pp.supported_collection_methods AS "supportedCollectionMethods",
              pp.commercial_models_supported AS "commercialModelsSupported",
              o.verification_status AS "verificationStatus",
              COALESCE(
                (SELECT json_agg(json_build_object('badge', ob.badge, 'explanation', ob.explanation))
                 FROM organization_badges ob WHERE ob.organization_id = o.id AND ob.revoked_at IS NULL),
                '[]'::json
              ) AS badges,
              COALESCE(
                (SELECT json_agg(DISTINCT fc.name)
                 FROM plant_feedstock_acceptance pfa
                 JOIN feedstock_categories fc ON fc.id = pfa.category_id
                 WHERE pfa.plant_profile_id = pp.id),
                '[]'::json
              ) AS "acceptedCategories"
       FROM plant_profiles pp
       JOIN organizations o ON o.id = pp.organization_id
       WHERE o.verification_status = 'VERIFIED' AND o.is_suspended = FALSE AND pp.is_accepting = TRUE
         AND ($1::text IS NULL OR LOWER(pp.city) = LOWER($1))
       ORDER BY pp.daily_capacity_kg DESC`,
      [city ?? null],
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('plant:manage')
  @Get('me/overview')
  async getPlantOverview(@CurrentUser() user: AuthUserContext) {
    const ppId = await this.getPlantProfileId(user.organizationId);
    const stats = await queryOne(
      `SELECT
        (SELECT COUNT(*)::int FROM procurement_requirements WHERE plant_profile_id = $1 AND is_active = TRUE) AS "activeRequirements",
        (SELECT COUNT(DISTINCT supplier_profile_id)::int FROM supply_contracts WHERE plant_profile_id = $1 AND status = 'ACTIVE') AS "activeSuppliers",
        (SELECT COUNT(*)::int FROM procurement_offers WHERE plant_profile_id = $1 AND status IN ('PENDING', 'COUNTERED')) AS "pendingOffers",
        (SELECT COUNT(*)::int FROM collection_orders co JOIN supply_contracts sc ON sc.id = co.contract_id WHERE sc.plant_profile_id = $1 AND co.status IN ('SCHEDULED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED')) AS "upcomingDeliveries",
        (SELECT COALESCE(SUM(quantity_delta_kg), 0)::float FROM inventory_transactions WHERE plant_profile_id = $1) AS "acceptedInventoryKg",
        (SELECT COALESCE(SUM(net_supplier_amount_inr), 0)::float FROM financial_transactions WHERE plant_org_id = $2 AND payment_status IN ('PENDING', 'PARTIAL')) AS "pendingPayablesInr",
        (SELECT COALESCE(SUM(CASE WHEN net_supplier_amount_inr > 0 THEN net_supplier_amount_inr ELSE 0 END), 0)::float FROM financial_transactions WHERE plant_org_id = $2) AS "totalWasteSpendInr"`,
      [ppId, user.organizationId],
    );

    const rawByCategory = await queryMany<{
      categoryName: string;
      slug: string;
      acceptedKg: number;
      deliveriesCount: number;
    }>(
      `SELECT fc.name AS "categoryName", fc.slug,
              COUNT(it.id)::int AS "deliveriesCount",
              COALESCE(SUM(it.quantity_delta_kg), 0)::float AS "acceptedKg"
       FROM inventory_transactions it
       JOIN feedstock_categories fc ON fc.id = it.category_id
       WHERE it.plant_profile_id = $1
       GROUP BY fc.name, fc.slug
       ORDER BY "acceptedKg" DESC`,
      [ppId],
    );

    const intakeByCategory = rawByCategory.map((row) => {
      const energy = estimateFeedstockEnergyYield(row.slug, row.acceptedKg);
      return {
        categoryName: row.categoryName,
        slug: row.slug,
        deliveriesCount: row.deliveriesCount,
        ...energy,
      };
    });

    const rawSeries = await queryMany<{
      orderNumber: string;
      supplierName: string;
      categoryName: string;
      slug: string;
      acceptedKg: number;
      recordedAt: string;
    }>(
      `SELECT co.order_number AS "orderNumber",
              sup_org.name AS "supplierName",
              fc.name AS "categoryName",
              fc.slug,
              it.quantity_delta_kg::float AS "acceptedKg",
              it.recorded_at AS "recordedAt"
       FROM inventory_transactions it
       JOIN feedstock_categories fc ON fc.id = it.category_id
       JOIN delivery_records dr ON dr.id = it.delivery_record_id
       JOIN collection_orders co ON co.id = dr.collection_order_id
       JOIN supply_contracts sc ON sc.id = co.contract_id
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN organizations sup_org ON sup_org.id = sp.organization_id
       WHERE it.plant_profile_id = $1
       ORDER BY it.recorded_at ASC
       LIMIT 12`,
      [ppId],
    );

    const intakeSeries = rawSeries.map((row) => {
      const energy = estimateFeedstockEnergyYield(row.slug, row.acceptedKg);
      return {
        orderNumber: row.orderNumber,
        supplierName: row.supplierName,
        categoryName: row.categoryName,
        recordedAt: row.recordedAt,
        acceptedKg: row.acceptedKg,
        estimatedBiogasM3: energy.estimatedBiogasM3,
        estimatedCbgKg: energy.estimatedCbgKg,
        estimatedEnergyKwh: energy.estimatedEnergyKwh,
        estimatedCylindersSaved: energy.estimatedCylindersSaved,
        estimatedFuelValueInr: energy.estimatedFuelValueInr,
      };
    });

    const totalWasteSpendInr = Number((stats?.totalWasteSpendInr ?? 0).toFixed(0));
    const energyTotals = intakeByCategory.reduce(
      (acc, cur) => ({
        totalAcceptedKg: Number((acc.totalAcceptedKg + cur.acceptedKg).toFixed(2)),
        estimatedBiogasM3: Number((acc.estimatedBiogasM3 + cur.estimatedBiogasM3).toFixed(1)),
        estimatedCbgKg: Number((acc.estimatedCbgKg + cur.estimatedCbgKg).toFixed(1)),
        estimatedEnergyKwh: Number((acc.estimatedEnergyKwh + cur.estimatedEnergyKwh).toFixed(1)),
        estimatedCylindersSaved: Number(
          (acc.estimatedCylindersSaved + cur.estimatedCylindersSaved).toFixed(1),
        ),
        estimatedFuelValueInr: Math.round(acc.estimatedFuelValueInr + cur.estimatedFuelValueInr),
      }),
      {
        totalAcceptedKg: 0,
        estimatedBiogasM3: 0,
        estimatedCbgKg: 0,
        estimatedEnergyKwh: 0,
        estimatedCylindersSaved: 0,
        estimatedFuelValueInr: 0,
      },
    );

    const energySummary = {
      ...energyTotals,
      totalWasteSpendInr,
      netMoneySavedInr: Math.max(0, Math.round(energyTotals.estimatedFuelValueInr - totalWasteSpendInr)),
    };

    return {
      ...stats,
      energySummary,
      intakeByCategory,
      intakeSeries,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('plant:manage')
  @Get('me/profile')
  async getMyProfile(@CurrentUser() user: AuthUserContext) {
    const ppId = await this.getPlantProfileId(user.organizationId);
    const profile = await queryOne(
      `SELECT pp.id, pp.organization_id AS "organizationId", pp.plant_name AS "plantName",
              pp.plant_type AS "plantType", pp.daily_capacity_kg::float AS "dailyCapacityKg",
              pp.service_radius_km::float AS "serviceRadiusKm", pp.address_line AS "addressLine",
              pp.locality, pp.city, pp.latitude, pp.longitude,
              pp.operational_hours AS "operationalHours",
              pp.weighbridge_available AS "weighbridgeAvailable",
              pp.supported_collection_methods AS "supportedCollectionMethods",
              pp.commercial_models_supported AS "commercialModelsSupported",
              pp.description, pp.is_accepting AS "isAccepting",
              o.verification_status AS "verificationStatus"
       FROM plant_profiles pp
       JOIN organizations o ON o.id = pp.organization_id
       WHERE pp.id = $1`,
      [ppId],
    );
    const acceptance = await queryMany(
      `SELECT pfa.id, pfa.category_id AS "categoryId", fc.name AS "categoryName",
              pfa.min_batch_kg::float AS "minBatchKg",
              pfa.max_contamination_pct::float AS "maxContaminationPct",
              pfa.segregation_required AS "segregationRequired", pfa.notes
       FROM plant_feedstock_acceptance pfa
       JOIN feedstock_categories fc ON fc.id = pfa.category_id
       WHERE pfa.plant_profile_id = $1`,
      [ppId],
    );
    return { profile, acceptance };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('plant:manage')
  @Put('me/profile')
  async updateMyProfile(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(plantProfileSchema)) body: z.infer<typeof plantProfileSchema>,
  ) {
    const ppId = await this.getPlantProfileId(user.organizationId);
    const updated = await queryOne(
      `UPDATE plant_profiles SET
         plant_name = $2, plant_type = $3, daily_capacity_kg = $4, service_radius_km = $5,
         address_line = $6, locality = $7, city = $8, latitude = $9, longitude = $10,
         operational_hours = $11, weighbridge_available = $12,
         supported_collection_methods = $13::jsonb,
         commercial_models_supported = $14::jsonb,
         description = $15, updated_at = NOW()
       WHERE id = $1
       RETURNING id, plant_name AS "plantName", service_radius_km::float AS "serviceRadiusKm"`,
      [
        ppId,
        body.plantName,
        body.plantType,
        body.dailyCapacityKg,
        body.serviceRadiusKm,
        body.addressLine,
        body.locality,
        body.city,
        body.latitude,
        body.longitude,
        body.operationalHours,
        body.weighbridgeAvailable,
        JSON.stringify(body.supportedCollectionMethods),
        JSON.stringify(body.commercialModelsSupported),
        body.description ?? null,
      ],
    );
    if (await isPostgisAvailable()) {
      await queryOne(
        `UPDATE plant_profiles SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
        [body.longitude, body.latitude, ppId],
      );
    }
    return updated;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('plant:manage')
  @Put('me/acceptance')
  async setAcceptance(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(acceptanceRulesSchema)) body: z.infer<typeof acceptanceRulesSchema>,
  ) {
    const ppId = await this.getPlantProfileId(user.organizationId);
    await withTransaction(async (client) => {
      await client.query(`DELETE FROM plant_feedstock_acceptance WHERE plant_profile_id = $1`, [
        ppId,
      ]);
      for (const r of body.rules) {
        await client.query(
          `INSERT INTO plant_feedstock_acceptance
            (plant_profile_id, category_id, min_batch_kg, max_contamination_pct, segregation_required, notes)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [ppId, r.categoryId, r.minBatchKg, r.maxContaminationPct, r.segregationRequired, r.notes ?? null],
        );
      }
    });
    return { updated: true, count: body.rules.length };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('plant:manage')
  @Get('me/requirements')
  async listRequirements(@CurrentUser() user: AuthUserContext) {
    const ppId = await this.getPlantProfileId(user.organizationId);
    return queryMany(
      `SELECT pr.id, pr.title, pr.min_quantity_kg::float AS "minQuantityKg",
              pr.max_quantity_kg::float AS "maxQuantityKg", pr.frequency,
              pr.commercial_model AS "commercialModel", pr.rate_per_kg_inr::float AS "ratePerKgInr",
              pr.collection_method AS "collectionMethod",
              pr.valid_from AS "validFrom", pr.valid_until AS "validUntil",
              pr.quality_specs AS "qualitySpecs",
              pr.max_contamination_pct::float AS "maxContaminationPct",
              pr.is_active AS "isActive",
              COALESCE(
                (SELECT json_agg(json_build_object('id', fc.id, 'name', fc.name))
                 FROM procurement_feedstocks pf
                 JOIN feedstock_categories fc ON fc.id = pf.category_id
                 WHERE pf.procurement_requirement_id = pr.id),
                '[]'::json
              ) AS categories
       FROM procurement_requirements pr
       WHERE pr.plant_profile_id = $1
       ORDER BY pr.created_at DESC`,
      [ppId],
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('plant:manage')
  @Post('me/requirements')
  async createRequirement(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(createProcurementRequirementSchema))
    body: z.infer<typeof createProcurementRequirementSchema>,
  ) {
    const ppId = await this.getPlantProfileId(user.organizationId);
    const created = await withTransaction(async (client) => {
      const res = await client.query<{ id: string }>(
        `INSERT INTO procurement_requirements
          (plant_profile_id, title, min_quantity_kg, max_quantity_kg, frequency, commercial_model, rate_per_kg_inr, collection_method, valid_from, valid_until, quality_specs, max_contamination_pct)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::date, $10::date, $11, $12)
         RETURNING id`,
        [
          ppId,
          body.title,
          body.minQuantityKg,
          body.maxQuantityKg,
          body.frequency,
          body.commercialModel,
          body.ratePerKgInr,
          body.collectionMethod,
          body.validFrom.slice(0, 10),
          body.validUntil.slice(0, 10),
          body.qualitySpecs,
          body.maxContaminationPct,
        ],
      );
      const reqId = res.rows[0].id;
      for (const catId of body.categoryIds) {
        await client.query(
          `INSERT INTO procurement_feedstocks (procurement_requirement_id, category_id) VALUES ($1, $2)`,
          [reqId, catId],
        );
      }
      return { id: reqId, title: body.title };
    });

    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'PROCUREMENT_REQUIREMENT_CREATED',
      entityType: 'PROCUREMENT_REQUIREMENT',
      entityId: created.id,
    });
    return created;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('plant:manage')
  @Patch('me/requirements/:id')
  async toggleRequirement(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body() body: { isActive: boolean },
  ) {
    const ppId = await this.getPlantProfileId(user.organizationId);
    const updated = await queryOne(
      `UPDATE procurement_requirements SET is_active = $3, updated_at = NOW()
       WHERE id = $1 AND plant_profile_id = $2 RETURNING id, is_active AS "isActive"`,
      [id, ppId, Boolean(body.isActive)],
    );
    if (!updated) throw new NotFoundException('Procurement requirement not found');
    return updated;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('plant:manage')
  @Get('me/inventory')
  async getInventory(@CurrentUser() user: AuthUserContext) {
    const ppId = await this.getPlantProfileId(user.organizationId);
    return queryMany(
      `SELECT it.id, fc.name AS "categoryName", it.quantity_delta_kg::float AS "quantityDeltaKg",
              it.entry_type AS "entryType", it.recorded_at AS "recordedAt",
              dr.weighbridge_slip_ref AS "weighbridgeSlipRef"
       FROM inventory_transactions it
       JOIN feedstock_categories fc ON fc.id = it.category_id
       JOIN delivery_records dr ON dr.id = it.delivery_record_id
       WHERE it.plant_profile_id = $1
       ORDER BY it.recorded_at DESC`,
      [ppId],
    );
  }
}
