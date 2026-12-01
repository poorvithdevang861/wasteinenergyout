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
    @Query('locality') locality?: string,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
  ) {
    return this.matching.discoverPlantsForListing(listingId, {
      maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : undefined,
      commercialModel: commercialModel || undefined,
      locality: locality || undefined,
      lat: lat ? Number(lat) : undefined,
      lng: lng ? Number(lng) : undefined,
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
