import { Body, Controller, Get, Headers, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { counterOfferSchema, createOfferSchema } from '@biosetu/shared';
import {
  CurrentUser,
  JwtAuthGuard,
  RequirePermissions,
  type AuthUserContext,
} from '../../common/auth.guard.js';
import { ZodValidationPipe } from '../../common/zod.pipe.js';
import { MarketplaceService } from './marketplace.service.js';

@ApiTags('marketplace')
@Controller()
export class MarketplaceController {
  constructor(@Inject(MarketplaceService) private readonly marketplace: MarketplaceService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('offer:negotiate')
  @Get('offers')
  listOffers(@CurrentUser() user: AuthUserContext) {
    return this.marketplace.listOffers(user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('offer:negotiate')
  @Post('offers')
  createOffer(
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(createOfferSchema)) body: z.infer<typeof createOfferSchema>,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.marketplace.createOffer(user, body, idempotencyKey);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('offer:negotiate')
  @Post('offers/:id/counter')
  counterOffer(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(counterOfferSchema)) body: z.infer<typeof counterOfferSchema>,
  ) {
    return this.marketplace.counterOffer(id, user, body);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('contract:confirm')
  @Post('offers/:id/accept')
  acceptOffer(@Param('id') id: string, @CurrentUser() user: AuthUserContext) {
    return this.marketplace.acceptOffer(id, user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('offer:negotiate')
  @Post('offers/:id/reject')
  rejectOffer(@Param('id') id: string, @CurrentUser() user: AuthUserContext) {
    return this.marketplace.rejectOrWithdrawOffer(id, user, 'REJECTED');
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('offer:negotiate')
  @Post('offers/:id/withdraw')
  withdrawOffer(@Param('id') id: string, @CurrentUser() user: AuthUserContext) {
    return this.marketplace.rejectOrWithdrawOffer(id, user, 'WITHDRAWN');
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('offer:negotiate')
  @Get('offers/:id/history')
  history(@Param('id') id: string, @CurrentUser() user: AuthUserContext) {
    return this.marketplace.getThreadHistory(id, user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('contracts')
  listContracts(@CurrentUser() user: AuthUserContext) {
    return this.marketplace.listContracts(user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('offer:negotiate')
  @Post('contracts/:id/repeat')
  repeatContract(@Param('id') id: string, @CurrentUser() user: AuthUserContext) {
    return this.marketplace.repeatContract(id, user);
  }
}
