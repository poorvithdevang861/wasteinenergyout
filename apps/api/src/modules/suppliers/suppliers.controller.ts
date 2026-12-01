import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import {
  createWasteListingSchema,
  SUPPLIER_BUSINESS_TYPES,
  SUPPLIER_MOTIVATIONS,
  wasteGenerationProfileSchema,
} from '@biosetu/shared';
import {
  CurrentUser,
  JwtAuthGuard,
  RequirePermissions,
  type AuthUserContext,
} from '../../common/auth.guard.js';
import { AuditService } from '../../common/audit.service.js';
import { StorageService } from '../../common/storage.service.js';
import { ZodValidationPipe } from '../../common/zod.pipe.js';
import { isPostgisAvailable, queryMany, queryOne } from '../../db/pool.js';

const updateSupplierProfileSchema = z.object({
  businessType: z.enum(SUPPLIER_BUSINESS_TYPES),
  primaryMotivation: z.enum(SUPPLIER_MOTIVATIONS),
  locality: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  contactPerson: z.string().trim().min(2).max(120),
});

@ApiTags('supplier')
@Controller('supplier')
export class SuppliersController {
  constructor(
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  private async getSupplierProfileId(orgId: string): Promise<string> {
    const sp = await queryOne<{ id: string }>(
      `SELECT id FROM supplier_profiles WHERE organization_id = $1`,
      [orgId],
    );
    if (!sp) throw new ForbiddenException('Supplier profile is only available to supplier organizations');
    return sp.id;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Get('overview')
  async getOverview(@CurrentUser() user: AuthUserContext) {
    const spId = await this.getSupplierProfileId(user.organizationId);
    const stats = await queryOne(
      `SELECT
        (SELECT COUNT(*)::int FROM waste_listings WHERE supplier_profile_id = $1 AND status = 'ACTIVE') AS "activeListings",
        (SELECT COALESCE(SUM(remaining_quantity_kg), 0)::float FROM waste_listings WHERE supplier_profile_id = $1 AND status = 'ACTIVE') AS "availableQuantityKg",
        (SELECT COUNT(*)::int FROM procurement_offers po JOIN waste_listings wl ON wl.id = po.listing_id WHERE wl.supplier_profile_id = $1 AND po.status IN ('PENDING', 'COUNTERED')) AS "openOffers",
        (SELECT COUNT(*)::int FROM supply_contracts WHERE supplier_profile_id = $1 AND status = 'ACTIVE') AS "activeAgreements",
        (SELECT COUNT(*)::int FROM collection_orders co JOIN supply_contracts sc ON sc.id = co.contract_id WHERE sc.supplier_profile_id = $1 AND co.status IN ('SCHEDULED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT')) AS "upcomingCollections",
        (SELECT COALESCE(SUM(qi.accepted_kg), 0)::float FROM quality_inspections qi JOIN delivery_records dr ON dr.id = qi.delivery_record_id JOIN collection_orders co ON co.id = dr.collection_order_id JOIN supply_contracts sc ON sc.id = co.contract_id WHERE sc.supplier_profile_id = $1) AS "recentlyAcceptedKg",
        (SELECT COALESCE(SUM(net_supplier_amount_inr), 0)::float FROM financial_transactions WHERE supplier_org_id = $2 AND payment_status IN ('PENDING', 'PARTIAL')) AS "pendingSettlementInr"`,
      [spId, user.organizationId],
    );

    const supplyPipeline = await queryOne(
      `SELECT
         COALESCE(SUM(dr.declared_kg), 0)::float AS "declaredKg",
         COALESCE(SUM(dr.pickup_kg), 0)::float AS "pickupKg",
         COALESCE(SUM(dr.receiving_kg), 0)::float AS "receivingKg",
         COALESCE(SUM(qi.accepted_kg), 0)::float AS "acceptedKg",
         COALESCE(SUM(qi.rejected_kg), 0)::float AS "rejectedKg",
         COALESCE(SUM(qi.physical_discrepancy_kg), 0)::float AS "physicalDiscrepancyKg"
       FROM quality_inspections qi
       JOIN delivery_records dr ON dr.id = qi.delivery_record_id
       JOIN collection_orders co ON co.id = dr.collection_order_id
       JOIN supply_contracts sc ON sc.id = co.contract_id
       WHERE sc.supplier_profile_id = $1`,
      [spId],
    );

    const suppliedByCategory = await queryMany(
      `SELECT fc.name AS "categoryName", fc.slug,
              COUNT(qi.id)::int AS "deliveriesCount",
              COALESCE(SUM(dr.declared_kg), 0)::float AS "declaredKg",
              COALESCE(SUM(qi.accepted_kg), 0)::float AS "acceptedKg",
              COALESCE(SUM(qi.rejected_kg), 0)::float AS "rejectedKg"
       FROM quality_inspections qi
       JOIN delivery_records dr ON dr.id = qi.delivery_record_id
       JOIN collection_orders co ON co.id = dr.collection_order_id
       JOIN supply_contracts sc ON sc.id = co.contract_id
       JOIN feedstock_categories fc ON fc.id = sc.category_id
       WHERE sc.supplier_profile_id = $1
       GROUP BY fc.name, fc.slug
       ORDER BY "acceptedKg" DESC`,
      [spId],
    );

    const supplySeries = await queryMany(
      `SELECT co.order_number AS "orderNumber",
              pp.plant_name AS "plantName",
              dr.delivered_at AS "deliveredAt",
              dr.declared_kg::float AS "declaredKg",
              qi.accepted_kg::float AS "acceptedKg",
              qi.rejected_kg::float AS "rejectedKg"
       FROM quality_inspections qi
       JOIN delivery_records dr ON dr.id = qi.delivery_record_id
       JOIN collection_orders co ON co.id = dr.collection_order_id
       JOIN supply_contracts sc ON sc.id = co.contract_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       WHERE sc.supplier_profile_id = $1
       ORDER BY dr.delivered_at ASC
       LIMIT 12`,
      [spId],
    );

    return {
      ...stats,
      supplyPipeline,
      suppliedByCategory,
      supplySeries,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Get('profile')
  async getProfile(@CurrentUser() user: AuthUserContext) {
    return queryOne(
      `SELECT sp.id, sp.organization_id AS "organizationId", sp.business_type AS "businessType",
              sp.primary_motivation AS "primaryMotivation", sp.locality, sp.city,
              sp.latitude, sp.longitude, sp.contact_person AS "contactPerson",
              sp.assisted_by_ops AS "assistedByOps", o.name AS "organizationName",
              o.verification_status AS "verificationStatus"
       FROM supplier_profiles sp
       JOIN organizations o ON o.id = sp.organization_id
       WHERE sp.organization_id = $1`,
      [user.organizationId],
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Put('profile')
  async updateProfile(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(updateSupplierProfileSchema))
    body: z.infer<typeof updateSupplierProfileSchema>,
  ) {
    const spId = await this.getSupplierProfileId(user.organizationId);
    const updated = await queryOne(
      `UPDATE supplier_profiles SET
         business_type = $2,
         primary_motivation = $3,
         locality = $4,
         city = $5,
         latitude = $6,
         longitude = $7,
         contact_person = $8,
         updated_at = NOW()
       WHERE id = $1
       RETURNING id, business_type AS "businessType", primary_motivation AS "primaryMotivation",
                 locality, city, latitude, longitude, contact_person AS "contactPerson"`,
      [
        spId,
        body.businessType,
        body.primaryMotivation,
        body.locality,
        body.city,
        body.latitude,
        body.longitude,
        body.contactPerson,
      ],
    );

    if (await isPostgisAvailable()) {
      await queryOne(
        `UPDATE supplier_profiles SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
        [body.longitude, body.latitude, spId],
      );
    }

    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'SUPPLIER_PROFILE_UPDATED',
      entityType: 'SUPPLIER_PROFILE',
      entityId: spId,
    });
    return updated;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Get('waste-profiles')
  async listWasteProfiles(@CurrentUser() user: AuthUserContext) {
    const spId = await this.getSupplierProfileId(user.organizationId);
    return queryMany(
      `SELECT wgp.id, wgp.category_id AS "categoryId", fc.name AS "categoryName",
              wgp.subcategory, wgp.typical_quantity_kg::float AS "typicalQuantityKg",
              wgp.quantity_unit AS "quantityUnit", wgp.frequency,
              wgp.city, wgp.locality, wgp.latitude, wgp.longitude,
              wgp.storage_conditions AS "storageConditions",
              wgp.segregation_practices AS "segregationPractices",
              wgp.known_contamination AS "knownContamination",
              wgp.collection_availability AS "collectionAvailability",
              wgp.created_at AS "createdAt"
       FROM waste_generation_profiles wgp
       JOIN feedstock_categories fc ON fc.id = wgp.category_id
       WHERE wgp.supplier_profile_id = $1
       ORDER BY wgp.created_at DESC`,
      [spId],
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Post('waste-profiles')
  async createWasteProfile(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(wasteGenerationProfileSchema))
    body: z.infer<typeof wasteGenerationProfileSchema>,
  ) {
    const spId = await this.getSupplierProfileId(user.organizationId);
    const created = await queryOne(
      `INSERT INTO waste_generation_profiles
        (supplier_profile_id, category_id, subcategory, typical_quantity_kg, frequency, city, locality, latitude, longitude, storage_conditions, segregation_practices, known_contamination, collection_availability)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id, category_id AS "categoryId", typical_quantity_kg::float AS "typicalQuantityKg", frequency, city, locality`,
      [
        spId,
        body.categoryId,
        body.subcategory ?? null,
        body.typicalQuantityKg,
        body.frequency,
        body.city,
        body.locality,
        body.latitude,
        body.longitude,
        body.storageConditions,
        body.segregationPractices,
        body.knownContamination,
        body.collectionAvailability,
      ],
    );
    return created;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Get('listings')
  async listListings(@CurrentUser() user: AuthUserContext) {
    const spId = await this.getSupplierProfileId(user.organizationId);
    return queryMany(
      `SELECT wl.id, wl.title, wl.category_id AS "categoryId", fc.name AS "categoryName",
              wl.quantity_kg::float AS "quantityKg",
              wl.remaining_quantity_kg::float AS "remainingQuantityKg",
              wl.frequency, wl.available_from AS "availableFrom", wl.available_until AS "availableUntil",
              wl.source_description AS "sourceDescription",
              wl.storage_conditions AS "storageConditions",
              wl.known_contamination AS "knownContamination",
              wl.commercial_preference AS "commercialPreference",
              wl.expected_price_per_kg_inr::float AS "expectedPricePerKgInr",
              wl.collection_preference AS "collectionPreference",
              wl.motivation, wl.locality, wl.city, wl.latitude, wl.longitude, wl.status,
              wl.created_at AS "createdAt",
              COALESCE(
                (SELECT json_agg(json_build_object('id', li.id, 'filename', li.original_filename))
                 FROM listing_images li WHERE li.listing_id = wl.id),
                '[]'::json
              ) AS images
       FROM waste_listings wl
       JOIN feedstock_categories fc ON fc.id = wl.category_id
       WHERE wl.supplier_profile_id = $1 AND wl.status <> 'DELETED'
       ORDER BY wl.created_at DESC`,
      [spId],
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Post('listings')
  async createListing(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(createWasteListingSchema))
    body: z.infer<typeof createWasteListingSchema>,
  ) {
    const spId = await this.getSupplierProfileId(user.organizationId);
    const created = await queryOne<{ id: string }>(
      `INSERT INTO waste_listings
        (supplier_profile_id, category_id, title, quantity_kg, remaining_quantity_kg, frequency, available_from, available_until, source_description, storage_conditions, known_contamination, commercial_preference, expected_price_per_kg_inr, collection_preference, motivation, locality, city, latitude, longitude)
       VALUES ($1, $2, $3, $4, $4, $5, $6::date, $7::date, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
       RETURNING id, title, quantity_kg::float AS "quantityKg", status`,
      [
        spId,
        body.categoryId,
        body.title,
        body.quantityKg,
        body.frequency,
        body.availableFrom.slice(0, 10),
        body.availableUntil.slice(0, 10),
        body.sourceDescription,
        body.storageConditions,
        body.knownContamination,
        body.commercialPreference,
        body.expectedPricePerKgInr ?? null,
        body.collectionPreference,
        body.motivation,
        body.locality,
        body.city,
        body.latitude,
        body.longitude,
      ],
    );

    if (created && (await isPostgisAvailable())) {
      await queryOne(
        `UPDATE waste_listings SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
        [body.longitude, body.latitude, created.id],
      );
    }

    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'WASTE_LISTING_CREATED',
      entityType: 'WASTE_LISTING',
      entityId: created?.id,
    });

    return created;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Patch('listings/:id')
  async updateListingStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body()
    body: {
      status?: 'ACTIVE' | 'PAUSED' | 'CLOSED';
      title?: string;
      categoryId?: string;
      quantityKg?: number;
      frequency?: string;
      commercialPreference?: string;
      expectedPricePerKgInr?: number | null;
      collectionPreference?: string;
      knownContamination?: string;
    },
  ) {
    const spId = await this.getSupplierProfileId(user.organizationId);
    const updated = await queryOne(
      `UPDATE waste_listings SET
         status = COALESCE($3, status),
         title = COALESCE($4, title),
         category_id = COALESCE($5, category_id),
         quantity_kg = COALESCE($6, quantity_kg),
         remaining_quantity_kg = COALESCE($6, remaining_quantity_kg),
         frequency = COALESCE($7, frequency),
         commercial_preference = COALESCE($8, commercial_preference),
         expected_price_per_kg_inr = COALESCE($9, expected_price_per_kg_inr),
         collection_preference = COALESCE($10, collection_preference),
         known_contamination = COALESCE($11, known_contamination),
         updated_at = NOW()
       WHERE id = $1 AND supplier_profile_id = $2
       RETURNING id, status, title, category_id AS "categoryId", quantity_kg::float AS "quantityKg",
                 frequency, commercial_preference AS "commercialPreference",
                 expected_price_per_kg_inr::float AS "expectedPricePerKgInr",
                 collection_preference AS "collectionPreference",
                 known_contamination AS "knownContamination"`,
      [
        id,
        spId,
        body.status ?? null,
        body.title ?? null,
        body.categoryId ?? null,
        body.quantityKg ?? null,
        body.frequency ?? null,
        body.commercialPreference ?? null,
        body.expectedPricePerKgInr ?? null,
        body.collectionPreference ?? null,
        body.knownContamination ?? null,
      ],
    );
    if (!updated) throw new NotFoundException('Listing not found');
    return updated;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Delete('listings/:id')
  async archiveListing(@Param('id') id: string, @CurrentUser() user: AuthUserContext) {
    const spId = await this.getSupplierProfileId(user.organizationId);
    const linkedContract = await queryOne<{ id: string }>(
      `SELECT id FROM supply_contracts WHERE listing_id = $1 LIMIT 1`,
      [id],
    );
    if (linkedContract) {
      const archived = await queryOne(
        `UPDATE waste_listings SET status = 'DELETED', updated_at = NOW()
         WHERE id = $1 AND supplier_profile_id = $2 RETURNING id, status`,
        [id, spId],
      );
      if (!archived) throw new NotFoundException('Listing not found');
      return { ...archived, deleted: true };
    }
    const deleted = await queryOne<{ id: string }>(
      `DELETE FROM waste_listings
       WHERE id = $1 AND supplier_profile_id = $2
       RETURNING id`,
      [id, spId],
    );
    if (!deleted) throw new NotFoundException('Listing not found');
    return { id: deleted.id, deleted: true };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Post('listings/:id/images')
  @UseInterceptors(FileInterceptor('file'))
  async uploadListingImage(
    @Param('id') listingId: string,
    @CurrentUser() user: AuthUserContext,
    @UploadedFile() file?: { originalname: string; mimetype: string; buffer: Buffer; size: number },
  ) {
    if (!file) throw new BadRequestException('Image file is required');
    const spId = await this.getSupplierProfileId(user.organizationId);
    const listing = await queryOne<{ id: string }>(
      `SELECT id FROM waste_listings WHERE id = $1 AND supplier_profile_id = $2`,
      [listingId, spId],
    );
    if (!listing) throw new NotFoundException('Listing not found');

    const stored = this.storage.savePrivateFile('listings', file);
    return queryOne(
      `INSERT INTO listing_images (listing_id, storage_key, original_filename, mime_type, size_bytes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, original_filename AS "originalFilename", mime_type AS "mimeType"`,
      [listingId, stored.storageKey, stored.originalFilename, stored.mimeType, stored.sizeBytes],
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('listing-images/:imageId')
  async getListingImage(@Param('imageId') imageId: string, @Res() res: Response) {
    const img = await queryOne<{ storage_key: string; mime_type: string }>(
      `SELECT storage_key, mime_type FROM listing_images WHERE id = $1`,
      [imageId],
    );
    if (!img) throw new NotFoundException('Image not found');
    const buf = this.storage.readPrivateFile(img.storage_key);
    res.setHeader('Content-Type', img.mime_type);
    res.send(buf);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('supplier:manage')
  @Get('referrals')
  async getReferrals(@CurrentUser() user: AuthUserContext) {
    const org = await queryOne<{ referral_code: string }>(
      `SELECT referral_code FROM organizations WHERE id = $1`,
      [user.organizationId],
    );
    const items = await queryMany(
      `SELECT r.id, o.name AS "referredOrgName", o.city,
              o.verification_status AS "verificationStatus",
              r.registered_at AS "registeredAt", r.verified_at AS "verifiedAt",
              r.first_completed_at AS "firstCompletedAt"
       FROM referrals r
       JOIN organizations o ON o.id = r.referred_org_id
       WHERE r.referrer_org_id = $1
       ORDER BY r.registered_at DESC`,
      [user.organizationId],
    );
    return {
      referralCode: org?.referral_code ?? '',
      referrals: items,
    };
  }
}
