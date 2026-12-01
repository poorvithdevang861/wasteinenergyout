import { Body, Controller, Get, Inject, NotFoundException, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { adminReviewVerificationSchema } from '@biosetu/shared';
import {
  CurrentUser,
  JwtAuthGuard,
  RequirePermissions,
  type AuthUserContext,
} from '../../common/auth.guard.js';
import { AuditService } from '../../common/audit.service.js';
import { ZodValidationPipe } from '../../common/zod.pipe.js';
import { queryMany, queryOne, withTransaction } from '../../db/pool.js';

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('admin:verify')
  @Get('analytics/kpis')
  async getKpis() {
    const kpis = await queryOne(
      `SELECT
        (SELECT COUNT(*)::int FROM callback_requests) AS "callbackRequests",
        (SELECT COUNT(*)::int FROM leads) AS "totalLeads",
        (SELECT COUNT(*)::int FROM organizations WHERE org_type = 'SUPPLIER') AS "totalSuppliers",
        (SELECT COUNT(*)::int FROM organizations WHERE org_type = 'SUPPLIER' AND verification_status = 'VERIFIED') AS "verifiedSuppliers",
        (SELECT COUNT(*)::int FROM organizations WHERE org_type = 'PLANT' AND verification_status = 'VERIFIED') AS "verifiedPlants",
        (SELECT COUNT(*)::int FROM waste_listings WHERE status = 'ACTIVE') AS "activeListings",
        (SELECT COUNT(*)::int FROM procurement_requirements WHERE is_active = TRUE) AS "activeRequirements",
        (SELECT COUNT(*)::int FROM procurement_offers) AS "totalOffers",
        (SELECT COUNT(*)::int FROM supply_contracts) AS "totalContracts",
        (SELECT COUNT(*)::int FROM collection_orders) AS "scheduledCollections",
        (SELECT COUNT(*)::int FROM collection_orders WHERE status = 'INSPECTED') AS "completedCollections",
        (SELECT COALESCE(SUM(qi.accepted_kg), 0)::float FROM quality_inspections qi) AS "northStarAcceptedKg",
        (SELECT COUNT(*)::int FROM disputes WHERE status NOT IN ('RESOLVED', 'CLOSED')) AS "openDisputes"`,
    );

    const liquidityByCategory = await queryMany(
      `SELECT fc.name AS "categoryName",
              (SELECT COUNT(*)::int FROM waste_listings wl WHERE wl.category_id = fc.id AND wl.status = 'ACTIVE') AS "activeListings",
              (SELECT COUNT(DISTINCT pfa.plant_profile_id)::int FROM plant_feedstock_acceptance pfa WHERE pfa.category_id = fc.id) AS "acceptingPlants"
       FROM feedstock_categories fc
       WHERE fc.parent_id IS NULL
       ORDER BY fc.sort_order`,
    );

    return { kpis, liquidityByCategory };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('admin:verify')
  @Get('organizations')
  listOrganizations() {
    return queryMany(
      `SELECT o.id, o.name, o.org_type AS "orgType", o.city,
              o.verification_status AS "verificationStatus",
              o.is_suspended AS "isSuspended", o.created_at AS "createdAt",
              COALESCE(
                (SELECT json_agg(ob.badge) FROM organization_badges ob WHERE ob.organization_id = o.id AND ob.revoked_at IS NULL),
                '[]'::json
              ) AS badges,
              (SELECT COUNT(*)::int FROM verification_documents vd WHERE vd.organization_id = o.id) AS "documentCount"
       FROM organizations o
       ORDER BY o.created_at DESC`,
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('admin:verify')
  @Patch('verifications/:orgId')
  async reviewVerification(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(adminReviewVerificationSchema))
    body: z.infer<typeof adminReviewVerificationSchema>,
  ) {
    return withTransaction(async (client) => {
      const orgRes = await client.query<{ verification_status: string }>(
        `SELECT verification_status FROM organizations WHERE id = $1 FOR UPDATE`,
        [orgId],
      );
      if (!orgRes.rows[0]) throw new NotFoundException('Organization not found');
      const prevStatus = orgRes.rows[0].verification_status;

      await client.query(
        `UPDATE organizations SET verification_status = $2, updated_at = NOW() WHERE id = $1`,
        [orgId, body.status],
      );

      await client.query(
        `INSERT INTO verification_reviews (organization_id, reviewer_user_id, previous_status, new_status, review_notes)
         VALUES ($1, $2, $3, $4, $5)`,
        [orgId, user.userId, prevStatus, body.status, body.reviewNotes],
      );

      for (const badge of body.badgesGranted) {
        await client.query(
          `INSERT INTO organization_badges (organization_id, badge, explanation, verified_by_user_id)
           VALUES ($1, $2::badge_type, $3, $4)
           ON CONFLICT (organization_id, badge) DO UPDATE SET revoked_at = NULL, verified_at = NOW()`,
          [orgId, badge, body.reviewNotes, user.userId],
        );
      }

      if (body.status === 'VERIFIED') {
        await client.query(
          `UPDATE referrals SET verified_at = COALESCE(verified_at, NOW()) WHERE referred_org_id = $1`,
          [orgId],
        );
      }

      await client.query(
        `UPDATE verification_documents SET review_status = $2 WHERE organization_id = $1`,
        [orgId, body.status],
      );

      await this.audit.log(
        {
          actorUserId: user.userId,
          actorOrgId: user.organizationId,
          action: 'ORGANIZATION_VERIFICATION_REVIEWED',
          entityType: 'ORGANIZATION',
          entityId: orgId,
          metadata: { previousStatus: prevStatus, newStatus: body.status, badges: body.badgesGranted },
        },
        client,
      );

      return { organizationId: orgId, verificationStatus: body.status, badgesGranted: body.badgesGranted };
    });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('admin:moderate')
  @Post('organizations/:orgId/suspend')
  async toggleSuspend(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthUserContext,
    @Body() body: { isSuspended: boolean; reason?: string },
  ) {
    const updated = await queryOne(
      `UPDATE organizations SET is_suspended = $2, suspension_reason = $3, updated_at = NOW()
       WHERE id = $1 RETURNING id, name, is_suspended AS "isSuspended"`,
      [orgId, Boolean(body.isSuspended), body.reason ?? null],
    );
    if (!updated) throw new NotFoundException('Organization not found');
    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: body.isSuspended ? 'ORGANIZATION_SUSPENDED' : 'ORGANIZATION_UNSUSPENDED',
      entityType: 'ORGANIZATION',
      entityId: orgId,
      metadata: { reason: body.reason ?? null },
    });
    return updated;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('admin:moderate')
  @Get('listings')
  listAllListings() {
    return queryMany(
      `SELECT wl.id, wl.title, wl.quantity_kg::float AS "quantityKg", wl.status,
              wl.locality, wl.city, o.name AS "supplierName", fc.name AS "categoryName",
              wl.created_at AS "createdAt"
       FROM waste_listings wl
       JOIN supplier_profiles sp ON sp.id = wl.supplier_profile_id
       JOIN organizations o ON o.id = sp.organization_id
       JOIN feedstock_categories fc ON fc.id = wl.category_id
       ORDER BY wl.created_at DESC`,
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('admin:moderate')
  @Patch('listings/:id/moderate')
  async moderateListing(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body() body: { status: 'ACTIVE' | 'PAUSED' | 'CLOSED'; moderationNotes?: string },
  ) {
    const updated = await queryOne(
      `UPDATE waste_listings SET status = $2, moderation_notes = $3, updated_at = NOW()
       WHERE id = $1 RETURNING id, status`,
      [id, body.status, body.moderationNotes ?? null],
    );
    if (!updated) throw new NotFoundException('Listing not found');
    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'LISTING_MODERATED',
      entityType: 'WASTE_LISTING',
      entityId: id,
      metadata: body,
    });
    return updated;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('admin:audit')
  @Get('audit-logs')
  getAuditLogs() {
    return queryMany(
      `SELECT al.id, al.action, al.entity_type AS "entityType", al.entity_id AS "entityId",
              al.metadata, al.created_at AS "createdAt",
              u.full_name AS "actorName", o.name AS "actorOrgName"
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       LEFT JOIN organizations o ON o.id = al.actor_org_id
       ORDER BY al.created_at DESC LIMIT 100`,
    );
  }
}
