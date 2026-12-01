import { Controller, Get, Inject, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  JwtAuthGuard,
  RequirePermissions,
  type AuthUserContext,
} from '../../common/auth.guard.js';
import { MatchingService } from './matching.service.js';

@ApiTags('matching')
@Controller('discover')
export class MatchingController {
  constructor(@Inject(MatchingService) private readonly matching: MatchingService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('marketplace:discover')
  @Get('plants/:listingId')
  discoverPlants(
    @Param('listingId') listingId: string,
    @Query('maxDistanceKm') maxDistanceKm?: string,
    @Query('commercialModel') commercialModel?: string,
  ) {
    return this.matching.discoverPlantsForListing(listingId, {
      maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : undefined,
      commercialModel: commercialModel || undefined,
    });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @RequirePermissions('marketplace:discover')
  @Get('suppliers')
  discoverSuppliers(
    @CurrentUser() user: AuthUserContext,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.matching.discoverSuppliersForPlant(user.organizationId, categoryId);
  }
}
