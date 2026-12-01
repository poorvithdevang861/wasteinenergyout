export const ORG_TYPES = ['SUPPLIER', 'PLANT', 'LOGISTICS', 'PLATFORM'] as const;
export type OrgType = (typeof ORG_TYPES)[number];

export const SUPPLIER_BUSINESS_TYPES = [
  'RESTAURANT',
  'HOTEL',
  'COMMERCIAL_KITCHEN',
  'FRUIT_VEG_MARKET',
  'FOOD_PROCESSING',
  'GROCERY_DISTRIBUTION',
  'AGRICULTURAL',
  'DAIRY',
  'HOUSING_INSTITUTIONAL',
  'OTHER_ORGANIC',
] as const;
export type SupplierBusinessType = (typeof SUPPLIER_BUSINESS_TYPES)[number];

export const SUPPLIER_MOTIVATIONS = [
  'SELL_WASTE',
  'PROVIDE_FREE',
  'PAY_DISPOSAL_FEE',
  'RELIABLE_COLLECTION',
] as const;
export type SupplierMotivation = (typeof SUPPLIER_MOTIVATIONS)[number];

export const VERIFICATION_STATUSES = [
  'NOT_SUBMITTED',
  'PENDING',
  'UNDER_REVIEW',
  'VERIFIED',
  'REJECTED',
  'SUSPENDED',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const VERIFICATION_BADGES = [
  'CONTACT_VERIFIED',
  'BUSINESS_VERIFIED',
  'LOCATION_VERIFIED',
  'DOCUMENTS_REVIEWED',
  'REGULATORY_REVIEWED',
] as const;
export type VerificationBadge = (typeof VERIFICATION_BADGES)[number];

export const COMMERCIAL_MODELS = ['PAID_SUPPLY', 'FREE_SUPPLY', 'DISPOSAL_FEE'] as const;
export type CommercialModel = (typeof COMMERCIAL_MODELS)[number];

export const LISTING_COMMERCIAL_PREFS = [
  'PAID_SUPPLY',
  'FREE_SUPPLY',
  'DISPOSAL_FEE',
  'OPEN_TO_NEGOTIATION',
] as const;
export type ListingCommercialPref = (typeof LISTING_COMMERCIAL_PREFS)[number];

export const COLLECTION_METHODS = [
  'PLANT_PICKUP',
  'SUPPLIER_DELIVERY',
  'THIRD_PARTY_LOGISTICS',
] as const;
export type CollectionMethod = (typeof COLLECTION_METHODS)[number];

export const FREQUENCY_TYPES = ['ONE_TIME', 'DAILY', 'TWICE_WEEKLY', 'WEEKLY', 'MONTHLY'] as const;
export type FrequencyType = (typeof FREQUENCY_TYPES)[number];

export const OFFER_STATUSES = [
  'PENDING',
  'COUNTERED',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
  'EXPIRED',
] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const CONTRACT_STATUSES = ['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const COLLECTION_STATUSES = [
  'SCHEDULED',
  'ASSIGNED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'INSPECTED',
  'CANCELLED',
] as const;
export type CollectionStatus = (typeof COLLECTION_STATUSES)[number];

export const INSPECTION_OUTCOMES = [
  'ACCEPTED',
  'PARTIALLY_ACCEPTED',
  'REJECTED',
] as const;
export type InspectionOutcome = (typeof INSPECTION_OUTCOMES)[number];

export const PAYMENT_STATUSES = ['PENDING', 'PARTIAL', 'SETTLED', 'WAIVED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const DISPUTE_CATEGORIES = [
  'QUANTITY_DISCREPANCY',
  'QUALITY_REJECTION',
  'MISSED_COLLECTION',
  'PAYMENT_SETTLEMENT',
  'INCORRECT_LISTING',
  'TRANSPORTATION_ISSUE',
  'CONTRACT_DISAGREEMENT',
] as const;
export type DisputeCategory = (typeof DISPUTE_CATEGORIES)[number];

export const DISPUTE_STATUSES = [
  'OPEN',
  'UNDER_REVIEW',
  'WAITING_FOR_RESPONSE',
  'RESOLVED',
  'CLOSED',
] as const;
export type DisputeStatus = (typeof DISPUTE_STATUSES)[number];

export const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'QUALIFIED',
  'ONBOARDING',
  'CONVERTED',
  'NOT_INTERESTED',
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const ROLE_KEYS = [
  'SUPPLIER_ADMIN',
  'SUPPLIER_STAFF',
  'PLANT_ADMIN',
  'PLANT_PROCUREMENT',
  'PLANT_OPERATOR',
  'LOGISTICS_PARTNER',
  'FIELD_OPS',
  'PLATFORM_ADMIN',
] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];
