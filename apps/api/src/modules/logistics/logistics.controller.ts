import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { recordInspectionSchema, scheduleCollectionSchema } from '@biosetu/shared';
import {
  CurrentUser,
  JwtAuthGuard,
  RequirePermissions,
  type AuthUserContext,
} from '../../common/auth.guard.js';
import { ZodValidationPipe } from '../../common/zod.pipe.js';
import { LogisticsService } from './logistics.service.js';

const pickupConfirmSchema = z.object({ pickupKg: z.coerce.number().positive() });
const inspectBodySchema = recordInspectionSchema.extend({
  weighbridgeSlipRef: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(400).optional(),
});
const paymentSchema = z.object({
  paidAmountInr: z.coerce.number().positive(),
  paymentReference: z.string().trim().min(3).max(120),
  paymentMethod: z.string().trim().min(2).max(48),
  notes: z.string().trim().max(400).optional(),
});

@ApiTags('logistics-finance')
@Controller()
export class LogisticsController {
  constructor(@Inject(LogisticsService) private readonly logistics: LogisticsService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('collections')
  listCollections(@CurrentUser() user: AuthUserContext) {
    return this.logistics.listCollections(user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('collection:schedule')
  @Post('collections')
  schedule(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(scheduleCollectionSchema))
    body: z.infer<typeof scheduleCollectionSchema>,
  ) {
    return this.logistics.scheduleCollection(user, body);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('collection:pickup_confirm')
  @Post('collections/:id/pickup-confirm')
  confirmPickup(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(pickupConfirmSchema)) body: z.infer<typeof pickupConfirmSchema>,
  ) {
    return this.logistics.confirmPickup(id, user, body.pickupKg);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('delivery:inspect')
  @Post('collections/:id/inspect')
  inspectDelivery(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(inspectBodySchema)) body: z.infer<typeof inspectBodySchema>,
  ) {
    return this.logistics.recordDeliveryAndInspect(id, user, body);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('collections/:id/attachments')
  @UseInterceptors(FileInterceptor('file'))
  uploadAttachment(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body('attachmentType') attachmentType: string,
    @UploadedFile() file?: { originalname: string; mimetype: string; buffer: Buffer; size: number },
  ) {
    if (!file) throw new BadRequestException('Attachment file is required');
    return this.logistics.addAttachment(id, user, attachmentType || 'WEIGHBRIDGE_SLIP', file);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('finance:read')
  @Get('transactions')
  listTransactions(@CurrentUser() user: AuthUserContext) {
    return this.logistics.listFinancialTransactions(user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('finance:settle')
  @Post('transactions/:id/payments')
  recordPayment(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(paymentSchema)) body: z.infer<typeof paymentSchema>,
  ) {
    return this.logistics.recordPayment(id, user, body);
  }
}
