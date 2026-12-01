import { z } from 'zod';
import {
  COLLECTION_METHODS,
  COMMERCIAL_MODELS,
  DISPUTE_CATEGORIES,
  FREQUENCY_TYPES,
  LEAD_STATUSES,
  LISTING_COMMERCIAL_PREFS,
  SUPPLIER_BUSINESS_TYPES,
  SUPPLIER_MOTIVATIONS,
  VERIFICATION_BADGES,
  VERIFICATION_STATUSES,
} from './enums.js';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number with country code, e.g. +919876543210');

export const registerEmailSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: phoneSchema.optional(),
  password: z.string().min(8).max(100),
  orgType: z.enum(['SUPPLIER', 'PLANT', 'LOGISTICS']),
  organizationName: z.string().trim().min(2).max(160),
  businessType: z.enum(SUPPLIER_BUSINESS_TYPES).optional(),
  city: z.string().trim().min(2).max(80).default('Bangalore'),
  referralCode: z.string().trim().max(32).optional(),
});

export const otpRequestSchema = z.object({
  phone: phoneSchema,
  purpose: z.enum(['REGISTER', 'LOGIN']).default('LOGIN'),
});

export const otpVerifyRegisterSchema = z.object({
  phone: phoneSchema,
  code: z.string().trim().length(6),
  portal: z.enum(['SUPPLIER', 'PLANT', 'LOGISTICS', 'PLATFORM']).optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  orgType: z.enum(['SUPPLIER', 'PLANT', 'LOGISTICS']).optional(),
  organizationName: z.string().trim().min(2).max(160).optional(),
  businessType: z.enum(SUPPLIER_BUSINESS_TYPES).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  referralCode: z.string().trim().max(32).optional(),
});

export const loginEmailSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  portal: z.enum(['SUPPLIER', 'PLANT', 'LOGISTICS', 'PLATFORM']).optional(),
});

export const wasteGenerationProfileSchema = z.object({
  categoryId: z.string().uuid(),
  subcategory: z.string().trim().max(120).optional(),
  typicalQuantityKg: z.coerce.number().positive().max(1000000),
  frequency: z.enum(FREQUENCY_TYPES),
  city: z.string().trim().min(2).max(80),
  locality: z.string().trim().min(2).max(120),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  storageConditions: z.string().trim().min(2).max(240),
  segregationPractices: z.string().trim().min(2).max(240),
  knownContamination: z.string().trim().max(240).default('None declared'),
  collectionAvailability: z.string().trim().min(2).max(160),
});

export const createWasteListingSchema = z.object({
  title: z.string().trim().min(4).max(160),
  categoryId: z.string().uuid(),
  quantityKg: z.coerce.number().positive().max(1000000),
  frequency: z.enum(FREQUENCY_TYPES),
  availableFrom: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  availableUntil: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  sourceDescription: z.string().trim().min(5).max(600),
  storageConditions: z.string().trim().min(2).max(240),
  knownContamination: z.string().trim().max(240).default('None declared'),
  commercialPreference: z.enum(LISTING_COMMERCIAL_PREFS),
  expectedPricePerKgInr: z.coerce.number().min(0).max(1000).optional(),
  collectionPreference: z.enum(COLLECTION_METHODS),
  locality: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80).default('Bangalore'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  motivation: z.enum(SUPPLIER_MOTIVATIONS).default('RELIABLE_COLLECTION'),
});

export const plantProfileSchema = z.object({
  plantName: z.string().trim().min(2).max(160),
  plantType: z.enum(['BIOGAS', 'CBG', 'CO_DIGESTION']).default('CBG'),
  dailyCapacityKg: z.coerce.number().positive().max(5000000),
  serviceRadiusKm: z.coerce.number().min(1).max(250),
  addressLine: z.string().trim().min(4).max(240),
  locality: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80).default('Bangalore'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  operationalHours: z.string().trim().min(2).max(120),
  weighbridgeAvailable: z.boolean().default(true),
  supportedCollectionMethods: z.array(z.enum(COLLECTION_METHODS)).min(1),
  commercialModelsSupported: z.array(z.enum(COMMERCIAL_MODELS)).min(1),
  description: z.string().trim().max(800).optional(),
});

export const createProcurementRequirementSchema = z.object({
  title: z.string().trim().min(4).max(160),
  categoryIds: z.array(z.string().uuid()).min(1),
  minQuantityKg: z.coerce.number().positive(),
  maxQuantityKg: z.coerce.number().positive(),
  frequency: z.enum(FREQUENCY_TYPES),
  commercialModel: z.enum(COMMERCIAL_MODELS),
  ratePerKgInr: z.coerce.number().min(0).max(1000).default(0),
  collectionMethod: z.enum(COLLECTION_METHODS),
  validFrom: z.string(),
  validUntil: z.string(),
  qualitySpecs: z.string().trim().min(4).max(400),
  maxContaminationPct: z.coerce.number().min(0).max(50).default(5),
});

export const createOfferSchema = z.object({
  listingId: z.string().uuid(),
  plantId: z.string().uuid(),
  procurementRequirementId: z.string().uuid().optional(),
  quantityKg: z.coerce.number().positive().max(1000000),
  frequency: z.enum(FREQUENCY_TYPES),
  commercialModel: z.enum(COMMERCIAL_MODELS),
  pricePerKgInr: z.coerce.number().min(0).max(1000).default(0),
  collectionMethod: z.enum(COLLECTION_METHODS),
  transportFeeInr: z.coerce.number().min(0).max(500000).default(0),
  transportPaidBy: z.enum(['SUPPLIER', 'PLANT', 'SHARED']).default('PLANT'),
  contractDurationDays: z.coerce.number().int().min(1).max(730).default(30),
  quantityTolerancePct: z.coerce.number().min(0).max(50).default(10),
  qualityRequirements: z.string().trim().min(4).max(500),
  cancellationConditions: z.string().trim().min(4).max(400),
  validHours: z.coerce.number().int().min(1).max(720).default(72),
  notes: z.string().trim().max(500).optional(),
});

export const counterOfferSchema = createOfferSchema.omit({
  listingId: true,
  plantId: true,
  procurementRequirementId: true,
});

export const scheduleCollectionSchema = z.object({
  contractId: z.string().uuid(),
  scheduledDate: z.string(),
  declaredKg: z.coerce.number().positive(),
  collectionMethod: z.enum(COLLECTION_METHODS),
  assignedPartyName: z.string().trim().min(2).max(160),
  vehicleNumber: z.string().trim().max(40).optional(),
  driverPhone: z.string().trim().max(30).optional(),
  notes: z.string().trim().max(400).optional(),
});

export const recordInspectionSchema = z.object({
  receivingKg: z.coerce.number().min(0),
  acceptedKg: z.coerce.number().min(0),
  rejectedKg: z.coerce.number().min(0),
  rejectionReason: z.string().trim().max(400).optional(),
  moistureNotes: z.string().trim().max(240).optional(),
  contaminationNotes: z.string().trim().max(240).optional(),
});

export const createDisputeSchema = z.object({
  collectionOrderId: z.string().uuid(),
  category: z.enum(DISPUTE_CATEGORIES),
  description: z.string().trim().min(10).max(1200),
  evidenceNotes: z.string().trim().max(600).optional(),
});

export const callbackRequestSchema = z.object({
  businessName: z.string().trim().min(2).max(160),
  contactPerson: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  location: z.string().trim().min(2).max(160),
  wasteCategorySlug: z.string().trim().max(80).optional(),
  estimatedDailyKg: z.coerce.number().min(0).max(1000000).optional(),
  notes: z.string().trim().max(600).optional(),
});

export const adminReviewVerificationSchema = z.object({
  status: z.enum(VERIFICATION_STATUSES),
  badgesGranted: z.array(z.enum(VERIFICATION_BADGES)).default([]),
  reviewNotes: z.string().trim().min(3).max(800),
});

export const assistedOnboardingSchema = z.object({
  leadId: z.string().uuid().optional(),
  businessName: z.string().trim().min(2).max(160),
  contactPerson: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  email: z.string().trim().email().optional(),
  businessType: z.enum(SUPPLIER_BUSINESS_TYPES),
  city: z.string().trim().default('Bangalore'),
  locality: z.string().trim().min(2).max(120),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  consentRecorded: z.literal(true),
  categoryId: z.string().uuid(),
  typicalQuantityKg: z.coerce.number().positive(),
  frequency: z.enum(FREQUENCY_TYPES),
  publishInitialListing: z.boolean().default(true),
  commercialPreference: z.enum(LISTING_COMMERCIAL_PREFS).default('OPEN_TO_NEGOTIATION'),
  collectionPreference: z.enum(COLLECTION_METHODS).default('PLANT_PICKUP'),
});

export const updateLeadSchema = z.object({
  status: z.enum(LEAD_STATUSES),
  note: z.string().trim().max(500).optional(),
});
