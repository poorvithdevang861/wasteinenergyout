import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  CurrentUser,
  JwtAuthGuard,
  RequirePermissions,
  type AuthUserContext,
} from '../../common/auth.guard.js';
import { AuditService } from '../../common/audit.service.js';
import { ZodValidationPipe } from '../../common/zod.pipe.js';
import { queryMany, queryOne } from '../../db/pool.js';

const updateOrgSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  addressLine: z.string().trim().max(300).optional(),
  privacyShowPhone: z.boolean().optional(),
  privacyShowEmail: z.boolean().optional(),
});

@ApiTags('organizations')
@Controller('organizations')
export class OrganizationsController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async getProfile(@Param('id') id: string, @CurrentUser() user: AuthUserContext) {
    const org = await queryOne<{
      id: string;
      name: string;
      org_type: string;
      city: string;
      state: string;
      address_line: string | null;
      verification_status: string;
      privacy_show_phone: boolean;
      privacy_show_email: boolean;
      created_at: string;
    }>(
      `SELECT id, name, org_type, city, state, address_line, verification_status,
              privacy_show_phone, privacy_show_email, created_at
       FROM organizations WHERE id = $1`,
      [id],
    );
    if (!org) throw new NotFoundException('Organization not found');

    const badges = await queryMany(
      `SELECT badge, explanation, verified_at AS "verifiedAt"
       FROM organization_badges WHERE organization_id = $1 AND revoked_at IS NULL`,
      [id],
    );

    const ratingsSummary = await queryOne<{
      review_count: string;
      avg_overall: string | null;
    }>(
      `SELECT COUNT(*)::text AS review_count,
              ROUND(AVG((communication_score + reliability_score + timeliness_score + collection_score + quality_score) / 5.0), 2)::text AS avg_overall
       FROM reviews WHERE target_org_id = $1`,
      [id],
    );

    const isOwnOrAdmin =
      user.organizationId === id || user.roleKey === 'PLATFORM_ADMIN' || user.roleKey === 'FIELD_OPS';

    let contactInfo: { phone?: string | null; email?: string | null } = {};
    if (isOwnOrAdmin || org.privacy_show_phone || org.privacy_show_email) {
      const contact = await queryOne<{ phone: string | null; email: string | null }>(
        `SELECT u.phone, u.email
         FROM organization_members om
         JOIN users u ON u.id = om.user_id
         WHERE om.organization_id = $1 AND om.is_primary = TRUE LIMIT 1`,
        [id],
      );
      if (contact) {
        contactInfo = {
          phone: isOwnOrAdmin || org.privacy_show_phone ? contact.phone : null,
          email: isOwnOrAdmin || org.privacy_show_email ? contact.email : null,
        };
      }
    }

    const reviewCount = Number(ratingsSummary?.review_count ?? 0);

    return {
      id: org.id,
      name: org.name,
      orgType: org.org_type,
      city: org.city,
      state: org.state,
      addressLine: isOwnOrAdmin ? org.address_line : null,
      verificationStatus: org.verification_status,
      privacyShowPhone: org.privacy_show_phone,
      privacyShowEmail: org.privacy_show_email,
      badges,
      ratings: reviewCount >= 1 ? { count: reviewCount, average: Number(ratingsSummary?.avg_overall) } : null,
      contact: contactInfo,
      createdAt: org.created_at,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('org:write')
  @Patch(':id')
  async updateOrg(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(updateOrgSchema)) body: z.infer<typeof updateOrgSchema>,
  ) {
    if (user.organizationId !== id && user.roleKey !== 'PLATFORM_ADMIN') {
      throw new ForbiddenException('Cannot modify another organization');
    }

    const updated = await queryOne(
      `UPDATE organizations SET
         name = COALESCE($2, name),
         city = COALESCE($3, city),
         address_line = COALESCE($4, address_line),
         privacy_show_phone = COALESCE($5, privacy_show_phone),
         privacy_show_email = COALESCE($6, privacy_show_email),
         updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, city, address_line AS "addressLine", verification_status AS "verificationStatus",
                 privacy_show_phone AS "privacyShowPhone", privacy_show_email AS "privacyShowEmail"`,
      [
        id,
        body.name ?? null,
        body.city ?? null,
        body.addressLine ?? null,
        body.privacyShowPhone ?? null,
        body.privacyShowEmail ?? null,
      ],
    );
    if (!updated) throw new NotFoundException('Organization not found');

    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'ORGANIZATION_UPDATED',
      entityType: 'ORGANIZATION',
      entityId: id,
    });

    return updated;
  }
}
