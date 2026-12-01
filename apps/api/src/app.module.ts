import { Module } from '@nestjs/common';
import { AuditService } from './common/audit.service.js';
import { JwtAuthGuard } from './common/auth.guard.js';
import { StorageService } from './common/storage.service.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { AuthService } from './modules/auth/auth.service.js';
import { OrganizationsController } from './modules/organizations/organizations.controller.js';
import { FeedstockController } from './modules/feedstock/feedstock.controller.js';
import { SuppliersController } from './modules/suppliers/suppliers.controller.js';
import { PlantsController } from './modules/plants/plants.controller.js';
import { MatchingController } from './modules/matching/matching.controller.js';
import { MatchingService } from './modules/matching/matching.service.js';
import { MarketplaceController } from './modules/marketplace/marketplace.controller.js';
import { MarketplaceService } from './modules/marketplace/marketplace.service.js';
import { LogisticsController } from './modules/logistics/logistics.controller.js';
import { LogisticsService } from './modules/logistics/logistics.service.js';
import { TrustController } from './modules/trust/trust.controller.js';
import { AcquisitionController } from './modules/acquisition/acquisition.controller.js';
import { AdminController } from './modules/admin/admin.controller.js';

@Module({
  controllers: [
    AuthController,
    OrganizationsController,
    FeedstockController,
    SuppliersController,
    PlantsController,
    MatchingController,
    MarketplaceController,
    LogisticsController,
    TrustController,
    AcquisitionController,
    AdminController,
  ],
  providers: [
    AuditService,
    StorageService,
    JwtAuthGuard,
    AuthService,
    MatchingService,
    MarketplaceService,
    LogisticsService,
  ],
})
export class AppModule {}
