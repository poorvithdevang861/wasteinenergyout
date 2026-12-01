import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { createDisputeSchema, DISPUTE_STATUSES } from '@biosetu/shared';
import {
  CurrentUser,
  JwtAuthGuard,
  RequirePermissions,
  type AuthUserContext,
} from '../../common/auth.guard.js';
import { AuditService } from '../../common/audit.service.js';
import { StorageService } from '../../common/storage.service.js';
import { ZodValidationPipe } from '../../common/zod.pipe.js';
import { queryMany, queryOne } from '../../db/pool.js';

const reviewSchema = z.object({
  contractId: z.string().uuid(),
  communicationScore: z.coerce.number().int().min(1).max(5),
  reliabilityScore: z.coerce.number().int().min(1).max(5),
  timelinessScore: z.coerce.number().int().min(1).max(5),
  collectionScore: z.coerce.number().int().min(1).max(5),
  qualityScore: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

const reportSchema = z.object({
  reportedOrgId: z.string().uuid(),
  reason: z.string().trim().min(10).max(800),
});

const updateDisputeSchema = z.object({
  status: z.enum(DISPUTE_STATUSES),
  resolutionNotes: z.string().trim().max(1000).optional(),
});

@ApiTags('trust')
@Controller()
export class TrustController {
  constructor(
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('verifications/me')
  async getMyVerification(@CurrentUser() user: AuthUserContext) {
    const org = await queryOne(
      `SELECT id, name, org_type AS "orgType", verification_status AS "verificationStatus"
       FROM organizations WHERE id = $1`,
      [user.organizationId],
    );
    const badges = await queryMany(
      `SELECT badge, explanation, verified_at AS "verifiedAt"
       FROM organization_badges WHERE organization_id = $1 AND revoked_at IS NULL`,
      [user.organizationId],
    );
    const documents = await queryMany(
      `SELECT id, document_type AS "documentType", document_number_masked AS "documentNumberMasked",
              original_filename AS "originalFilename", review_status AS "reviewStatus",
              created_at AS "createdAt"
       FROM verification_documents WHERE organization_id = $1 ORDER BY created_at DESC`,
      [user.organizationId],
    );
    const reviews = await queryMany(
      `SELECT previous_status AS "previousStatus", new_status AS "newStatus",
              review_notes AS "reviewNotes", created_at AS "createdAt"
       FROM verification_reviews WHERE organization_id = $1 ORDER BY created_at DESC`,
      [user.organizationId],
    );
    return { org, badges, documents, reviews };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('verifications/documents')
  @UseInterceptors(FileInterceptor('file'))
  async uploadVerificationDoc(
    @CurrentUser() user: AuthUserContext,
    @Body('documentType') documentType: string,
    @Body('documentNumberMasked') documentNumberMasked: string | undefined,
    @UploadedFile() file?: { originalname: string; mimetype: string; buffer: Buffer; size: number },
  ) {
    if (!file) throw new BadRequestException('Document file is required');
    const saved = this.storage.savePrivateFile('verification', file);
    const doc = await queryOne(
      `INSERT INTO verification_documents
        (organization_id, document_type, document_number_masked, storage_key, original_filename, mime_type, uploaded_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, document_type AS "documentType", original_filename AS "originalFilename", review_status AS "reviewStatus"`,
      [
        user.organizationId,
        documentType || 'BUSINESS_REGISTRATION',
        documentNumberMasked ?? null,
        saved.storageKey,
        saved.originalFilename,
        saved.mimeType,
        user.userId,
      ],
    );

    await queryOne(
      `UPDATE organizations SET verification_status = 'PENDING', updated_at = NOW()
       WHERE id = $1 AND verification_status = 'NOT_SUBMITTED'`,
      [user.organizationId],
    );

    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'VERIFICATION_DOCUMENT_UPLOADED',
      entityType: 'VERIFICATION_DOCUMENT',
      entityId: doc?.id,
    });
    return doc;
  }

  /** Private verification document download — strictly owner org or platform admin */
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('verifications/documents/:docId/download')
  async downloadVerificationDoc(
    @Param('docId') docId: string,
    @CurrentUser() user: AuthUserContext,
    @Res() res: Response,
  ) {
    const doc = await queryOne<{
      organization_id: string;
      storage_key: string;
      mime_type: string;
      original_filename: string;
    }>(`SELECT organization_id, storage_key, mime_type, original_filename FROM verification_documents WHERE id = $1`, [
      docId,
    ]);
    if (!doc) throw new NotFoundException('Verification document not found');
    if (doc.organization_id !== user.organizationId && user.roleKey !== 'PLATFORM_ADMIN') {
      throw new ForbiddenException('Private verification documents cannot be accessed by other organizations');
    }
    const buf = this.storage.readPrivateFile(doc.storage_key);
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('Content-Disposition', `inline; filename="${doc.original_filename}"`);
    res.send(buf);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('disputes')
  async listDisputes(@CurrentUser() user: AuthUserContext) {
    return queryMany(
      `SELECT d.id, d.dispute_number AS "disputeNumber", d.collection_order_id AS "collectionOrderId",
              co.order_number AS "orderNumber", d.category, d.description,
              d.evidence_notes AS "evidenceNotes", d.status,
              d.resolution_notes AS "resolutionNotes",
              r_org.name AS "raisedByOrgName", a_org.name AS "againstOrgName",
              d.created_at AS "createdAt", d.resolved_at AS "resolvedAt"
       FROM disputes d
       JOIN collection_orders co ON co.id = d.collection_order_id
       JOIN organizations r_org ON r_org.id = d.raised_by_org_id
       JOIN organizations a_org ON a_org.id = d.against_org_id
       WHERE ($1 = 'PLATFORM_ADMIN' OR d.raised_by_org_id = $2 OR d.against_org_id = $2)
       ORDER BY d.created_at DESC`,
      [user.roleKey, user.organizationId],
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('dispute:create')
  @Post('disputes')
  async createDispute(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(createDisputeSchema)) body: z.infer<typeof createDisputeSchema>,
  ) {
    const col = await queryOne<{
      id: string;
      contract_id: string;
      supplier_org_id: string;
      plant_org_id: string;
    }>(
      `SELECT co.id, co.contract_id, sp.organization_id AS supplier_org_id, pp.organization_id AS plant_org_id
       FROM collection_orders co
       JOIN supply_contracts sc ON sc.id = co.contract_id
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       WHERE co.id = $1`,
      [body.collectionOrderId],
    );
    if (!col) throw new NotFoundException('Collection order not found');
    if (col.supplier_org_id !== user.organizationId && col.plant_org_id !== user.organizationId) {
      throw new ForbiddenException('Only transaction participants can raise a dispute');
    }
    const againstOrgId =
      col.supplier_org_id === user.organizationId ? col.plant_org_id : col.supplier_org_id;

    const seq = await queryOne<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM disputes`);
    const disputeNumber = `DSP-${new Date().getFullYear()}-${String(Number(seq?.cnt ?? 0) + 1).padStart(4, '0')}`;

    const created = await queryOne<{ id: string; disputeNumber: string; status: string }>(
      `INSERT INTO disputes
        (dispute_number, collection_order_id, contract_id, raised_by_org_id, raised_by_user_id, against_org_id, category, description, evidence_notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, dispute_number AS "disputeNumber", status`,
      [
        disputeNumber,
        col.id,
        col.contract_id,
        user.organizationId,
        user.userId,
        againstOrgId,
        body.category,
        body.description,
        body.evidenceNotes ?? null,
      ],
    );

    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'DISPUTE_RAISED',
      entityType: 'DISPUTE',
      entityId: created?.id,
    });
    return created;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('dispute:resolve')
  @Patch('disputes/:id')
  async updateDispute(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(updateDisputeSchema)) body: z.infer<typeof updateDisputeSchema>,
  ) {
    const resolvedAt = ['RESOLVED', 'CLOSED'].includes(body.status) ? 'NOW()' : 'NULL';
    const updated = await queryOne(
      `UPDATE disputes
       SET status = $2::dispute_status,
           resolution_notes = COALESCE($3, resolution_notes),
           resolved_by_user_id = CASE WHEN $2::text IN ('RESOLVED', 'CLOSED') THEN $4::uuid ELSE resolved_by_user_id END,
           resolved_at = ${resolvedAt},
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, dispute_number AS "disputeNumber", status, resolution_notes AS "resolutionNotes"`,
      [id, body.status, body.resolutionNotes ?? null, user.userId],
    );
    if (!updated) throw new NotFoundException('Dispute not found');
    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'DISPUTE_UPDATED',
      entityType: 'DISPUTE',
      entityId: id,
      metadata: { status: body.status },
    });
    return updated;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('reviews')
  async createReview(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(reviewSchema)) body: z.infer<typeof reviewSchema>,
  ) {
    const completed = await queryOne<{
      contract_id: string;
      supplier_org_id: string;
      plant_org_id: string;
    }>(
      `SELECT sc.id AS contract_id, sp.organization_id AS supplier_org_id, pp.organization_id AS plant_org_id
       FROM supply_contracts sc
       JOIN supplier_profiles sp ON sp.id = sc.supplier_profile_id
       JOIN plant_profiles pp ON pp.id = sc.plant_profile_id
       JOIN collection_orders co ON co.contract_id = sc.id
       WHERE sc.id = $1 AND co.status = 'INSPECTED'
       LIMIT 1`,
      [body.contractId],
    );
    if (!completed) {
      throw new ConflictException('Ratings are only allowed after a completed inspected collection');
    }
    if (
      completed.supplier_org_id !== user.organizationId &&
      completed.plant_org_id !== user.organizationId
    ) {
      throw new ForbiddenException('Not a participant in this transaction');
    }
    const targetOrgId =
      completed.supplier_org_id === user.organizationId
        ? completed.plant_org_id
        : completed.supplier_org_id;

    return queryOne(
      `INSERT INTO reviews
        (contract_id, reviewer_org_id, target_org_id, communication_score, reliability_score, timeliness_score, collection_score, quality_score, comment)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (contract_id, reviewer_org_id) DO NOTHING
       RETURNING id, created_at AS "createdAt"`,
      [
        body.contractId,
        user.organizationId,
        targetOrgId,
        body.communicationScore,
        body.reliabilityScore,
        body.timelinessScore,
        body.collectionScore,
        body.qualityScore,
        body.comment ?? null,
      ],
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('reports')
  async reportOrg(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(reportSchema)) body: z.infer<typeof reportSchema>,
  ) {
    const created = await queryOne(
      `INSERT INTO reports (reporter_org_id, reporter_user_id, reported_org_id, reason)
       VALUES ($1, $2, $3, $4) RETURNING id, status`,
      [user.organizationId, user.userId, body.reportedOrgId, body.reason],
    );
    await this.audit.log({
      actorUserId: user.userId,
      actorOrgId: user.organizationId,
      action: 'ORGANIZATION_REPORTED',
      entityType: 'REPORT',
      entityId: created?.id,
    });
    return created;
  }
}
