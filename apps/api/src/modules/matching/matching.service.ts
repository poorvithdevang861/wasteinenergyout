import { Injectable, NotFoundException } from '@nestjs/common';
import { haversineDistanceKm } from '@biosetu/shared';
import { isPostgisAvailable, queryMany, queryOne } from '../../db/pool.js';

export interface PlantMatchResult {
  plantProfileId: string;
  organizationId: string;
  plantName: string;
  plantType: string;
  city: string;
  locality: string;
  verificationStatus: string;
  badges: Array<{ badge: string; explanation: string }>;
  distanceKm: number;
  serviceRadiusKm: number;
  score: number;
  reasons: string[];
  supportedCollectionMethods: string[];
  commercialModelsSupported: string[];
  lastUpdatedAt: string;
  matchingRequirements: Array<{
    id: string;
    title: string;
    commercialModel: string;
    ratePerKgInr: number;
    collectionMethod: string;
    minQuantityKg: number;
    maxQuantityKg: number;
  }>;
}

@Injectable()
export class MatchingService {
  /**
   * Deterministic supplier-to-plant matching (PRD Section 13).
   * No AI/ML — explicit eligibility rules and transparent weighted ranking.
   */
  async discoverPlantsForListing(
    listingId: string,
    filters?: {
      maxDistanceKm?: number;
      commercialModel?: string;
      locality?: string;
      lat?: number;
      lng?: number;
    },
  ): Promise<{ listing: Record<string, unknown>; matches: PlantMatchResult[]; noMatchFallback: boolean }> {
    const listing = await queryOne<{
      id: string;
      title: string;
      category_id: string;
      parent_category_id: string | null;
      category_name: string;
      quantity_kg: string;
      commercial_preference: string;
      collection_preference: string;
      available_from: string;
      available_until: string;
      latitude: number;
      longitude: number;
      status: string;
    }>(
      `SELECT wl.id, wl.title, wl.category_id, fc.parent_id AS parent_category_id,
              fc.name AS category_name, wl.quantity_kg, wl.commercial_preference,
              wl.collection_preference, wl.available_from, wl.available_until,
              wl.latitude, wl.longitude, wl.status
       FROM waste_listings wl
       JOIN feedstock_categories fc ON fc.id = wl.category_id
       WHERE wl.id = $1`,
      [listingId],
    );

    if (!listing) {
      throw new NotFoundException('Waste listing not found');
    }

    const categoryIds = [listing.category_id];
    if (listing.parent_category_id) categoryIds.push(listing.parent_category_id);

    const refLat =
      typeof filters?.lat === 'number' && Number.isFinite(filters.lat)
        ? filters.lat
        : listing.latitude;
    const refLng =
      typeof filters?.lng === 'number' && Number.isFinite(filters.lng)
        ? filters.lng
        : listing.longitude;
    const targetLocality = filters?.locality?.trim().toLowerCase() ?? '';

    const hasPostgis = await isPostgisAvailable();
    const candidates = await queryMany<{
      id: string;
      organization_id: string;
      plant_name: string;
      plant_type: string;
      locality: string;
      city: string;
      latitude: number;
      longitude: number;
      service_radius_km: string;
      verification_status: string;
      supported_collection_methods: string[];
      commercial_models_supported: string[];
      updated_at: string;
      min_batch_kg: string;
      distance_km: number | null;
    }>(
      hasPostgis
        ? `SELECT DISTINCT pp.id, pp.organization_id, pp.plant_name, pp.plant_type,
              pp.locality, pp.city, pp.latitude, pp.longitude, pp.service_radius_km,
              o.verification_status, pp.supported_collection_methods,
              pp.commercial_models_supported, pp.updated_at,
              pfa.min_batch_kg,
              ROUND((ST_Distance(pp.location, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography) / 1000.0)::numeric, 2)::float AS distance_km
           FROM plant_profiles pp
           JOIN organizations o ON o.id = pp.organization_id
           JOIN plant_feedstock_acceptance pfa ON pfa.plant_profile_id = pp.id
           WHERE o.verification_status = 'VERIFIED'
             AND o.is_suspended = FALSE
             AND pp.is_accepting = TRUE
             AND pfa.category_id = ANY($1::uuid[])`
        : `SELECT DISTINCT pp.id, pp.organization_id, pp.plant_name, pp.plant_type,
              pp.locality, pp.city, pp.latitude, pp.longitude, pp.service_radius_km,
              o.verification_status, pp.supported_collection_methods,
              pp.commercial_models_supported, pp.updated_at,
              pfa.min_batch_kg,
              NULL::float AS distance_km
           FROM plant_profiles pp
           JOIN organizations o ON o.id = pp.organization_id
           JOIN plant_feedstock_acceptance pfa ON pfa.plant_profile_id = pp.id
           WHERE o.verification_status = 'VERIFIED'
             AND o.is_suspended = FALSE
             AND pp.is_accepting = TRUE
             AND pfa.category_id = ANY($1::uuid[])`,
      hasPostgis ? [categoryIds, refLng, refLat] : [categoryIds],
    );

    const listingQty = Number(listing.quantity_kg);
    const matches: PlantMatchResult[] = [];

    for (const plant of candidates) {
      const distanceKm =
        plant.distance_km ?? haversineDistanceKm(refLat, refLng, plant.latitude, plant.longitude);
      const serviceRadiusKm = Number(plant.service_radius_km);
      const inSelectedLocality =
        targetLocality.length > 0 && plant.locality.toLowerCase().includes(targetLocality);

      if (!inSelectedLocality && distanceKm > serviceRadiusKm) continue;
      if (filters?.maxDistanceKm && distanceKm > filters.maxDistanceKm) continue;
      if (listingQty < Number(plant.min_batch_kg)) continue;

      const reqs = await queryMany<{
        id: string;
        title: string;
        commercial_model: string;
        rate_per_kg_inr: string;
        collection_method: string;
        min_quantity_kg: string;
        max_quantity_kg: string;
      }>(
        `SELECT DISTINCT pr.id, pr.title, pr.commercial_model, pr.rate_per_kg_inr,
                pr.collection_method, pr.min_quantity_kg, pr.max_quantity_kg
         FROM procurement_requirements pr
         JOIN procurement_feedstocks pf ON pf.procurement_requirement_id = pr.id
         WHERE pr.plant_profile_id = $1
           AND pr.is_active = TRUE
           AND pf.category_id = ANY($2::uuid[])
           AND pr.valid_until >= $3::date
           AND pr.valid_from <= $4::date`,
        [plant.id, categoryIds, listing.available_from, listing.available_until],
      );

      if (filters?.commercialModel && !reqs.some((r) => r.commercial_model === filters.commercialModel)) {
        if (!plant.commercial_models_supported.includes(filters.commercialModel)) continue;
      }

      const badges = await queryMany<{ badge: string; explanation: string }>(
        `SELECT badge, explanation FROM organization_badges
         WHERE organization_id = $1 AND revoked_at IS NULL`,
        [plant.organization_id],
      );

      // Deterministic scoring (0 - 100)
      let score = 35; // Category + verified eligibility baseline
      const reasons: string[] = [`Accepts ${listing.category_name}`];

      const distanceScore = Math.max(0, 25 * (1 - distanceKm / Math.max(serviceRadiusKm, 1)));
      score += distanceScore;
      reasons.push(`${distanceKm.toFixed(1)} km away (within ${serviceRadiusKm} km service radius)`);

      const matchingReqs = reqs.map((r) => ({
        id: r.id,
        title: r.title,
        commercialModel: r.commercial_model,
        ratePerKgInr: Number(r.rate_per_kg_inr),
        collectionMethod: r.collection_method,
        minQuantityKg: Number(r.min_quantity_kg),
        maxQuantityKg: Number(r.max_quantity_kg),
      }));

      if (matchingReqs.length > 0) {
        score += 15;
        reasons.push(`Active procurement requirement: ${matchingReqs[0].title}`);
      }

      if (
        listing.commercial_preference === 'OPEN_TO_NEGOTIATION' ||
        plant.commercial_models_supported.includes(listing.commercial_preference)
      ) {
        score += 10;
        const pricingLabel =
          listing.commercial_preference === 'PAID_SUPPLY'
            ? 'Paid per kg'
            : listing.commercial_preference === 'FREE_SUPPLY'
              ? 'Free pickup'
              : 'Open to discuss pricing';
        reasons.push(`Pricing terms aligned (${pricingLabel})`);
      }

      if (plant.supported_collection_methods.includes(listing.collection_preference)) {
        score += 10;
        const collectLabel =
          listing.collection_preference === 'PLANT_PICKUP'
            ? 'buyer pickup from your site'
            : listing.collection_preference === 'SUPPLIER_DELIVERY'
              ? 'drop-off at plant'
              : 'local transport';
        reasons.push(`Supports ${collectLabel}`);
      }

      score += Math.min(5, badges.length);
      reasons.push(`${badges.length}/5 verification checks completed`);

      const roundedScore = Number(score.toFixed(2));

      await queryOne(
        `INSERT INTO supplier_matches (listing_id, plant_profile_id, procurement_requirement_id, distance_km, score, reasons)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)
         ON CONFLICT (listing_id, plant_profile_id)
         DO UPDATE SET score = EXCLUDED.score, distance_km = EXCLUDED.distance_km, reasons = EXCLUDED.reasons, computed_at = NOW()`,
        [listingId, plant.id, matchingReqs[0]?.id ?? null, distanceKm, roundedScore, JSON.stringify(reasons)],
      );

      matches.push({
        plantProfileId: plant.id,
        organizationId: plant.organization_id,
        plantName: plant.plant_name,
        plantType: plant.plant_type,
        city: plant.city,
        locality: plant.locality,
        verificationStatus: plant.verification_status,
        badges,
        distanceKm,
        serviceRadiusKm,
        score: roundedScore,
        reasons,
        supportedCollectionMethods: plant.supported_collection_methods,
        commercialModelsSupported: plant.commercial_models_supported,
        lastUpdatedAt: plant.updated_at,
        matchingRequirements: matchingReqs,
      });
    }

    matches.sort((a, b) => {
      if (targetLocality) {
        const aLocal = a.locality.toLowerCase().includes(targetLocality) ? 1 : 0;
        const bLocal = b.locality.toLowerCase().includes(targetLocality) ? 1 : 0;
        if (bLocal !== aLocal) return bLocal - aLocal;
        return a.distanceKm - b.distanceKm;
      }
      return b.score - a.score || a.distanceKm - b.distanceKm;
    });

    return {
      listing: {
        id: listing.id,
        title: listing.title,
        categoryName: listing.category_name,
        quantityKg: listingQty,
      },
      matches,
      noMatchFallback: matches.length === 0,
    };
  }

  /** Plant-side discovery of active verified or onboarding supplier listings */
  async discoverSuppliersForPlant(plantOrgId: string, categoryId?: string) {
    const plant = await queryOne<{
      id: string;
      latitude: number;
      longitude: number;
      service_radius_km: string;
    }>(
      `SELECT id, latitude, longitude, service_radius_km FROM plant_profiles WHERE organization_id = $1`,
      [plantOrgId],
    );
    if (!plant) throw new NotFoundException('Plant profile not found');

    const listings = await queryMany<{
      id: string;
      title: string;
      category_id: string;
      category_name: string;
      quantity_kg: string;
      frequency: string;
      commercial_preference: string;
      collection_preference: string;
      locality: string;
      city: string;
      latitude: number;
      longitude: number;
      supplier_name: string;
      supplier_org_id: string;
      verification_status: string;
    }>(
      `SELECT wl.id, wl.title, wl.category_id, fc.name AS category_name,
              wl.quantity_kg, wl.frequency, wl.commercial_preference,
              wl.collection_preference, wl.locality, wl.city, wl.latitude, wl.longitude,
              o.name AS supplier_name, o.id AS supplier_org_id, o.verification_status
       FROM waste_listings wl
       JOIN supplier_profiles sp ON sp.id = wl.supplier_profile_id
       JOIN organizations o ON o.id = sp.organization_id
       JOIN feedstock_categories fc ON fc.id = wl.category_id
       WHERE wl.status = 'ACTIVE' AND o.is_suspended = FALSE
         AND ($1::uuid IS NULL OR wl.category_id = $1)`,
      [categoryId ?? null],
    );

    const maxRadius = Number(plant.service_radius_km);
    return listings
      .map((l) => ({
        listingId: l.id,
        title: l.title,
        categoryId: l.category_id,
        categoryName: l.category_name,
        quantityKg: Number(l.quantity_kg),
        frequency: l.frequency,
        commercialPreference: l.commercial_preference,
        collectionPreference: l.collection_preference,
        locality: l.locality,
        city: l.city,
        supplierName: l.supplier_name,
        supplierOrgId: l.supplier_org_id,
        verificationStatus: l.verification_status,
        distanceKm: haversineDistanceKm(plant.latitude, plant.longitude, l.latitude, l.longitude),
      }))
      .filter((l) => l.distanceKm <= maxRadius * 1.5)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }
}
