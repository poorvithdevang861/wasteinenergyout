import '../common/env.js';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { isPostgisAvailable, pool, withTransaction } from './pool.js';
import { runMigrations } from './migrate.js';

const ROLES = [
  ['SUPPLIER_ADMIN', 'Organization owner/admin for a waste generator'],
  ['SUPPLIER_STAFF', 'Staff member managing waste profiles and listings'],
  ['PLANT_ADMIN', 'Organization owner/admin for a biogas/CBG plant'],
  ['PLANT_PROCUREMENT', 'Procurement manager publishing requirements and offers'],
  ['PLANT_OPERATOR', 'Plant weighbridge and quality inspection operator'],
  ['LOGISTICS_PARTNER', 'Third-party transport operator for assigned pickups'],
  ['FIELD_OPS', 'Internal operations representative for assisted onboarding and leads'],
  ['PLATFORM_ADMIN', 'Full platform administrator for verification, disputes, and governance'],
] as const;

const PERMISSIONS = [
  'org:read',
  'org:write',
  'supplier:manage',
  'plant:manage',
  'marketplace:discover',
  'offer:negotiate',
  'contract:confirm',
  'collection:schedule',
  'collection:pickup_confirm',
  'delivery:inspect',
  'finance:read',
  'finance:settle',
  'dispute:create',
  'dispute:resolve',
  'ops:leads',
  'ops:assisted_onboarding',
  'admin:verify',
  'admin:moderate',
  'admin:audit',
] as const;

const ROLE_PERMISSION_MAP: Record<string, readonly string[]> = {
  SUPPLIER_ADMIN: [
    'org:read',
    'org:write',
    'supplier:manage',
    'marketplace:discover',
    'offer:negotiate',
    'contract:confirm',
    'collection:schedule',
    'collection:pickup_confirm',
    'finance:read',
    'dispute:create',
  ],
  SUPPLIER_STAFF: [
    'org:read',
    'supplier:manage',
    'marketplace:discover',
    'offer:negotiate',
    'finance:read',
    'dispute:create',
  ],
  PLANT_ADMIN: [
    'org:read',
    'org:write',
    'plant:manage',
    'marketplace:discover',
    'offer:negotiate',
    'contract:confirm',
    'collection:schedule',
    'collection:pickup_confirm',
    'delivery:inspect',
    'finance:read',
    'finance:settle',
    'dispute:create',
  ],
  PLANT_PROCUREMENT: [
    'org:read',
    'plant:manage',
    'marketplace:discover',
    'offer:negotiate',
    'contract:confirm',
    'collection:schedule',
    'finance:read',
    'dispute:create',
  ],
  PLANT_OPERATOR: [
    'org:read',
    'collection:pickup_confirm',
    'delivery:inspect',
    'dispute:create',
  ],
  LOGISTICS_PARTNER: [
    'org:read',
    'org:write',
    'collection:pickup_confirm',
    'finance:read',
    'dispute:create',
  ],
  FIELD_OPS: [
    'org:read',
    'marketplace:discover',
    'ops:leads',
    'ops:assisted_onboarding',
  ],
  PLATFORM_ADMIN: [...PERMISSIONS],
};

const CATEGORIES = [
  {
    slug: 'food-waste',
    name: 'Food waste',
    description: 'Cooked and uncooked biodegradable kitchen organics from hospitality, catering, and institutional dining.',
    examples: 'Plate scrapings, spoiled cooked rice/curries, bakery rejects, kitchen prep trimmings',
    segregationGuidance: 'Separate from plastics, foil, wooden skewers, glass, and tissue paper at source.',
    contaminationRisks: 'Single-use sachets, cutlery, excessive cooking oil/grease traps, high salt/detergent wash.',
    sortOrder: 1,
    children: [
      {
        slug: 'cooked-kitchen-waste',
        name: 'Cooked kitchen waste',
        description: 'Daily dining hall and commercial kitchen food leftovers.',
        examples: 'Canteen surplus, hotel buffet leftovers, institutional mess organics',
        segregationGuidance: 'Drain excess free water and exclude metal/plastic packaging.',
        contaminationRisks: 'Plastic spoons, cling film, bones in high proportion.',
      },
      {
        slug: 'bakery-and-confectionery',
        name: 'Bakery & confectionery rejects',
        description: 'Stale bread, dough trimmings, and packaged-free flour-based rejects.',
        examples: 'Unsold bread loaves, biscuit dough waste, cake trimmings',
        segregationGuidance: 'De-package completely before storage in covered bins.',
        contaminationRisks: 'Plastic wrappers, parchment liners.',
      },
    ],
  },
  {
    slug: 'fruit-vegetable-waste',
    name: 'Fruit and vegetable waste',
    description: 'High-moisture produce trimmings, overripe stock, and mandi sorting rejects.',
    examples: 'Tomato/onion culls, leafy greens, banana stems, fruit peels, cold-storage rejects',
    segregationGuidance: 'Keep free of crates, gunny sacks, nylon ropes, and rubber bands.',
    contaminationRisks: 'Nylon netting, wooden crate splinters, soil/stones from yard sweeping.',
    sortOrder: 2,
    children: [
      {
        slug: 'mandi-produce-culls',
        name: 'Mandi & market produce culls',
        description: 'Unsold or bruised fruits and vegetables from wholesale mandis.',
        examples: 'APMC market yard greens, papaya/mango culls, cabbage outer leaves',
        segregationGuidance: 'Collect in dedicated wet-produce bins before floor sweeping.',
        contaminationRisks: 'Carry bags, jute twine, sand.',
      },
    ],
  },
  {
    slug: 'agricultural-feedstock',
    name: 'Agricultural organic waste',
    description: 'Crop residues, green fodder rejects, and pre-treated farm biomass suitable for anaerobic digestion.',
    examples: 'Chopped Napier grass, sugarcane trash/press mud, green maize stover, spoiled silage',
    segregationGuidance: 'Ensure pre-chopping or size limits match plant digester specifications.',
    contaminationRisks: 'Heavy mud/sand, woody stalks over plant size limit, bailing wire.',
    sortOrder: 3,
    children: [],
  },
  {
    slug: 'animal-related-feedstock',
    name: 'Dairy & farm organic waste',
    description: 'Dairy barn manure, poultry litter (where plant-permitted), and cattle shed slurry.',
    examples: 'Cow dung slurry, buffalo shed manure, dairy farm washings',
    segregationGuidance: 'Keep bedding stones, ropes, and veterinary sharps completely separate.',
    contaminationRisks: 'Sand bedding, antibiotic-treated batch mixing, stones.',
    sortOrder: 4,
    children: [],
  },
  {
    slug: 'food-processing-residues',
    name: 'Food processing waste',
    description: 'Consistent industrial organic byproducts from beverage, dairy, starch, and canning units.',
    examples: 'Fruit pulp pomace, whey/dairy sludge, spent brewery grain, potato peel slurry',
    segregationGuidance: 'Store in sealed food-grade totes or tankers to prevent acidification.',
    contaminationRisks: 'CIP chemical wash water, caustic cleaning residues, packaging film.',
    sortOrder: 5,
    children: [],
  },
  {
    slug: 'other-organic-feedstock',
    name: 'Other organic waste',
    description: 'Oilseed cake residues, floral market waste, and other verified biodegradable substrates.',
    examples: 'De-oiled cake fines, marigold/temple flower waste (de-wired), glycerin-free organics',
    segregationGuidance: 'Remove floral threads, plastic garlands, and inorganic offerings.',
    contaminationRisks: 'Synthetic threads, wire, incense foil.',
    sortOrder: 6,
    children: [],
  },
];

export async function runSeed(): Promise<void> {
  await runMigrations();
  const hasPostgis = await isPostgisAvailable();

  await withTransaction(async (client) => {
    // 1. Seed Roles & Permissions
    const roleIds = new Map<string, string>();
    for (const [key, description] of ROLES) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO roles (key, description) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET description = EXCLUDED.description
         RETURNING id`,
        [key, description],
      );
      roleIds.set(key, res.rows[0].id);
    }

    const permIds = new Map<string, string>();
    for (const key of PERMISSIONS) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO permissions (key, description) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET description = EXCLUDED.description
         RETURNING id`,
        [key, `Permission ${key}`],
      );
      permIds.set(key, res.rows[0].id);
    }

    for (const [roleKey, perms] of Object.entries(ROLE_PERMISSION_MAP)) {
      const rId = roleIds.get(roleKey)!;
      for (const pKey of perms) {
        await client.query(
          `INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [rId, permIds.get(pKey)!],
        );
      }
    }

    // 2. Seed Feedstock Categories
    const catIds = new Map<string, string>();
    for (const cat of CATEGORIES) {
      const parentRes = await client.query<{ id: string }>(
        `INSERT INTO feedstock_categories
          (slug, name, description, examples, segregation_guidance, contamination_risks, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           examples = EXCLUDED.examples,
           segregation_guidance = EXCLUDED.segregation_guidance,
           contamination_risks = EXCLUDED.contamination_risks
         RETURNING id`,
        [
          cat.slug,
          cat.name,
          cat.description,
          cat.examples,
          cat.segregationGuidance,
          cat.contaminationRisks,
          cat.sortOrder,
        ],
      );
      const parentId = parentRes.rows[0].id;
      catIds.set(cat.slug, parentId);

      for (const child of cat.children) {
        const childRes = await client.query<{ id: string }>(
          `INSERT INTO feedstock_categories
            (parent_id, slug, name, description, examples, segregation_guidance, contamination_risks, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (slug) DO UPDATE SET
             parent_id = EXCLUDED.parent_id,
             name = EXCLUDED.name,
             description = EXCLUDED.description
           RETURNING id`,
          [
            parentId,
            child.slug,
            child.name,
            child.description,
            child.examples,
            child.segregationGuidance,
            child.contaminationRisks,
            cat.sortOrder,
          ],
        );
        catIds.set(child.slug, childRes.rows[0].id);
      }
    }

    const ensureAdditionalConsumers = async () => {
      const adminRow = await client.query<{ id: string }>(
        `SELECT id FROM users WHERE email = 'admin@wasteinenergyout.in' LIMIT 1`,
      );
      const verifierId = adminRow.rows[0]?.id;
      if (!verifierId) return;

      const passwordHash = await bcrypt.hash('WasteInEnergyOut@2026', 10);
      const extraConsumers = [
        {
          fullName: 'Karthik Reddy',
          email: 'ecity.plant@wasteinenergyout.in',
          phone: '+919845011003',
          orgName: 'Kaveri Green Energy Electronic City',
          city: 'Bangalore',
          locality: 'Electronic City Phase I',
          address: 'Plot 12, KIADB Electronic City Phase I, Bengaluru 560100',
          lat: 12.8452,
          lng: 77.6602,
          capacityKg: 14000,
          radiusKm: 60,
          plantType: 'CBG',
          hours: '06:30 - 20:00 IST (Daily)',
          refCode: 'PLANT-ECITY',
          reqTitle: 'Kitchen & Food Processing Waste Intake — Electronic City',
          rateInr: 1.6,
          categories: [
            { slug: 'food-waste', minBatch: 100, maxContam: 4, seg: 'Covered bins, zero plastic or metal' },
            { slug: 'fruit-vegetable-waste', minBatch: 150, maxContam: 5, seg: 'Sorted produce waste without crates' },
            { slug: 'food-processing-residues', minBatch: 200, maxContam: 3, seg: 'Sealed drums or IBC containers' },
          ],
        },
        {
          fullName: 'Meera Kulkarni',
          email: 'whitefield.plant@wasteinenergyout.in',
          phone: '+919845011004',
          orgName: 'Vayu Bio-CNG Whitefield',
          city: 'Bangalore',
          locality: 'Whitefield Industrial Area',
          address: 'Survey 84, EPIP Zone, Whitefield, Bengaluru 560066',
          lat: 12.9791,
          lng: 77.7176,
          capacityKg: 16000,
          radiusKm: 60,
          plantType: 'BIOGAS',
          hours: '06:00 - 21:00 IST (Mon-Sat)',
          refCode: 'PLANT-WFD',
          reqTitle: 'Commercial Kitchen & Campus Organics — Whitefield',
          rateInr: 1.75,
          categories: [
            { slug: 'food-waste', minBatch: 100, maxContam: 4, seg: 'Segregated wet kitchen waste in covered bins' },
            { slug: 'fruit-vegetable-waste', minBatch: 150, maxContam: 5, seg: 'Loose or drum-packed organic produce' },
            { slug: 'garden-landscape-waste', minBatch: 200, maxContam: 4, seg: 'Shredded green trimmings without stones' },
          ],
        },
        {
          fullName: 'Arjun Deshmukh',
          email: 'bommasandra.plant@wasteinenergyout.in',
          phone: '+919845011005',
          orgName: 'Sahyadri Waste-to-Fuel Bommasandra',
          city: 'Bangalore',
          locality: 'Bommasandra Industrial Area',
          address: 'Plot 104, Bommasandra Industrial Area, Bengaluru 560099',
          lat: 12.8152,
          lng: 77.6939,
          capacityKg: 12000,
          radiusKm: 60,
          plantType: 'BIOGAS',
          hours: '07:00 - 19:30 IST (Daily)',
          refCode: 'PLANT-BMN',
          reqTitle: 'Bulk Organic & Agro Waste — Bommasandra',
          rateInr: 1.5,
          categories: [
            { slug: 'food-waste', minBatch: 120, maxContam: 4, seg: 'Covered leak-proof bins, no packaging' },
            { slug: 'agricultural-feedstock', minBatch: 250, maxContam: 5, seg: 'Chopped crop residue without soil' },
            { slug: 'animal-related-feedstock', minBatch: 200, maxContam: 5, seg: 'Clean dairy/poultry organic slurry' },
          ],
        },
      ];

      for (const c of extraConsumers) {
        const exists = await client.query<{ id: string }>(
          `SELECT id FROM users WHERE email = $1 LIMIT 1`,
          [c.email],
        );
        if (exists.rowCount && exists.rowCount > 0) continue;

        const uRes = await client.query<{ id: string }>(
          `INSERT INTO users (full_name, email, phone, password_hash, phone_verified, email_verified)
           VALUES ($1, $2, $3, $4, TRUE, TRUE) RETURNING id`,
          [c.fullName, c.email, c.phone, passwordHash],
        );
        const uId = uRes.rows[0].id;

        const oRes = await client.query<{ id: string }>(
          `INSERT INTO organizations (name, org_type, city, address_line, verification_status, referral_code, created_by_user_id)
           VALUES ($1, 'PLANT', $2, $3, 'VERIFIED', $4, $5) RETURNING id`,
          [c.orgName, c.city, c.address, c.refCode, uId],
        );
        const oId = oRes.rows[0].id;

        await client.query(
          `INSERT INTO organization_members (organization_id, user_id, role_id) VALUES ($1, $2, $3)`,
          [oId, uId, roleIds.get('PLANT_ADMIN')],
        );

        for (const badge of ['CONTACT_VERIFIED', 'BUSINESS_VERIFIED', 'LOCATION_VERIFIED', 'DOCUMENTS_REVIEWED']) {
          await client.query(
            `INSERT INTO organization_badges (organization_id, badge, explanation, verified_by_user_id)
             VALUES ($1, $2::badge_type, $3, $4)`,
            [oId, badge, `${badge.replaceAll('_', ' ').toLowerCase()} confirmed during onboarding`, verifierId],
          );
        }

        const pRes = await client.query<{ id: string }>(
          `INSERT INTO plant_profiles
            (organization_id, plant_name, plant_type, daily_capacity_kg, service_radius_km, address_line, locality, city, latitude, longitude, operational_hours, weighbridge_available, supported_collection_methods, commercial_models_supported, description)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE, $12::jsonb, $13::jsonb, $14) RETURNING id`,
          [
            oId,
            c.orgName,
            c.plantType,
            c.capacityKg,
            c.radiusKm,
            c.address,
            c.locality,
            c.city,
            c.lat,
            c.lng,
            c.hours,
            JSON.stringify(['PLANT_PICKUP', 'SUPPLIER_DELIVERY', 'THIRD_PARTY_LOGISTICS']),
            JSON.stringify(['PAID_SUPPLY', 'FREE_SUPPLY', 'DISPOSAL_FEE']),
            `Commercial ${c.plantType} processing facility serving ${c.locality}, ${c.city}.`,
          ],
        );
        const pId = pRes.rows[0].id;

        if (hasPostgis) {
          await client.query(
            `UPDATE plant_profiles SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
            [c.lng, c.lat, pId],
          );
        }

        for (const cat of c.categories) {
          const catId = catIds.get(cat.slug);
          if (!catId) continue;
          await client.query(
            `INSERT INTO plant_feedstock_acceptance (plant_profile_id, category_id, min_batch_kg, max_contamination_pct, segregation_required)
             VALUES ($1, $2, $3, $4, $5)`,
            [pId, catId, cat.minBatch, cat.maxContam, cat.seg],
          );
        }

        const reqRes = await client.query<{ id: string }>(
          `INSERT INTO procurement_requirements
            (plant_profile_id, title, min_quantity_kg, max_quantity_kg, frequency, commercial_model, rate_per_kg_inr, collection_method, valid_from, valid_until, quality_specs, max_contamination_pct)
           VALUES ($1, $2, 100, 5000, 'DAILY', 'PAID_SUPPLY', $3, 'PLANT_PICKUP', CURRENT_DATE, CURRENT_DATE + INTERVAL '90 days', 'Segregated biodegradable organics, <4% inert plastics, no chemical contamination.', 4)
           RETURNING id`,
          [pId, c.reqTitle, c.rateInr],
        );
        const reqId = reqRes.rows[0].id;
        for (const cat of c.categories) {
          const catId = catIds.get(cat.slug);
          if (!catId) continue;
          await client.query(
            `INSERT INTO procurement_feedstocks (procurement_requirement_id, category_id) VALUES ($1, $2)`,
            [reqId, catId],
          );
        }
      }
    };

    // Check if pilot seed orgs already exist
    const existingSeed = await client.query(
      `SELECT id FROM users WHERE email = 'admin@wasteinenergyout.in'`,
    );
    if (existingSeed.rowCount && existingSeed.rowCount > 0) {
      await ensureAdditionalConsumers();
      return;
    }

    const demoPasswordHash = await bcrypt.hash('WasteInEnergyOut@2026', 10);

    // 3. Seed Users (Dev/Seed Demo Accounts)
    const createUser = async (fullName: string, email: string, phone: string) => {
      const res = await client.query<{ id: string }>(
        `INSERT INTO users (full_name, email, phone, password_hash, phone_verified, email_verified)
         VALUES ($1, $2, $3, $4, TRUE, TRUE) RETURNING id`,
        [fullName, email, phone, demoPasswordHash],
      );
      return res.rows[0].id;
    };

    const adminUserId = await createUser('Ananya Rao', 'admin@wasteinenergyout.in', '+918041001101');
    const fieldOpsUserId = await createUser('Rohan Gowda', 'ops@wasteinenergyout.in', '+918041001102');
    const plant1UserId = await createUser('Vikram Hegde', 'peenya.plant@wasteinenergyout.in', '+919845011001');
    const plant2UserId = await createUser('Sneha Nair', 'doddaballapur.plant@wasteinenergyout.in', '+919845011002');
    const supplier1UserId = await createUser('Mahesh Gowda', 'indiranagar.hotel@wasteinenergyout.in', '+919845022001');
    const supplier2UserId = await createUser('Priya Shetty', 'apmc.yeshwanthpur@wasteinenergyout.in', '+919845022002');
    const supplier3UserId = await createUser('Nitin Murthy', 'dairy.doddaballapur@wasteinenergyout.in', '+919845022003');

    // Platform org
    const platformOrgRes = await client.query<{ id: string }>(
      `INSERT INTO organizations (name, org_type, city, verification_status, referral_code, created_by_user_id)
       VALUES ('WasteInEnergyOut Bangalore Operations', 'PLATFORM', 'Bangalore', 'VERIFIED', 'WIEO-BLR', $1) RETURNING id`,
      [adminUserId],
    );
    const platformOrgId = platformOrgRes.rows[0].id;
    await client.query(
      `INSERT INTO organization_members (organization_id, user_id, role_id) VALUES ($1, $2, $3), ($1, $4, $5)`,
      [platformOrgId, adminUserId, roleIds.get('PLATFORM_ADMIN'), fieldOpsUserId, roleIds.get('FIELD_OPS')],
    );

    // 4. Seed Plants in Bangalore Corridor
    const createPlant = async (opts: {
      orgName: string;
      userId: string;
      city: string;
      locality: string;
      address: string;
      lat: number;
      lng: number;
      capacityKg: number;
      radiusKm: number;
      plantType: string;
      hours: string;
      badges: string[];
      categories: Array<{ slug: string; minBatch: number; maxContam: number; seg: string }>;
      reqTitle: string;
      reqModel: 'PAID_SUPPLY' | 'FREE_SUPPLY' | 'DISPOSAL_FEE';
      rateInr: number;
      collectionMethod: 'PLANT_PICKUP' | 'SUPPLIER_DELIVERY' | 'THIRD_PARTY_LOGISTICS';
      refCode: string;
    }) => {
      const orgRes = await client.query<{ id: string }>(
        `INSERT INTO organizations (name, org_type, city, address_line, verification_status, referral_code, created_by_user_id)
         VALUES ($1, 'PLANT', $2, $3, 'VERIFIED', $4, $5) RETURNING id`,
        [opts.orgName, opts.city, opts.address, opts.refCode, opts.userId],
      );
      const orgId = orgRes.rows[0].id;
      await client.query(
        `INSERT INTO organization_members (organization_id, user_id, role_id) VALUES ($1, $2, $3)`,
        [orgId, opts.userId, roleIds.get('PLANT_ADMIN')],
      );

      for (const badge of opts.badges) {
        await client.query(
          `INSERT INTO organization_badges (organization_id, badge, explanation, verified_by_user_id)
           VALUES ($1, $2::badge_type, $3, $4)`,
          [orgId, badge, `${badge.replaceAll('_', ' ').toLowerCase()} confirmed during Bangalore pilot onboarding`, adminUserId],
        );
      }

      const plantRes = await client.query<{ id: string }>(
        `INSERT INTO plant_profiles
          (organization_id, plant_name, plant_type, daily_capacity_kg, service_radius_km, address_line, locality, city, latitude, longitude, operational_hours, weighbridge_available, supported_collection_methods, commercial_models_supported, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE, $12::jsonb, $13::jsonb, $14) RETURNING id`,
        [
          orgId,
          opts.orgName,
          opts.plantType,
          opts.capacityKg,
          opts.radiusKm,
          opts.address,
          opts.locality,
          opts.city,
          opts.lat,
          opts.lng,
          opts.hours,
          JSON.stringify(['PLANT_PICKUP', 'SUPPLIER_DELIVERY', 'THIRD_PARTY_LOGISTICS']),
          JSON.stringify(['PAID_SUPPLY', 'FREE_SUPPLY', 'DISPOSAL_FEE']),
          `Commercial ${opts.plantType} processing facility serving the ${opts.locality}, ${opts.city} industrial corridor.`,
        ],
      );
      const plantId = plantRes.rows[0].id;

      if (hasPostgis) {
        await client.query(
          `UPDATE plant_profiles SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
          [opts.lng, opts.lat, plantId],
        );
      }

      for (const c of opts.categories) {
        await client.query(
          `INSERT INTO plant_feedstock_acceptance (plant_profile_id, category_id, min_batch_kg, max_contamination_pct, segregation_required)
           VALUES ($1, $2, $3, $4, $5)`,
          [plantId, catIds.get(c.slug), c.minBatch, c.maxContam, c.seg],
        );
      }

      const reqRes = await client.query<{ id: string }>(
        `INSERT INTO procurement_requirements
          (plant_profile_id, title, min_quantity_kg, max_quantity_kg, frequency, commercial_model, rate_per_kg_inr, collection_method, valid_from, valid_until, quality_specs, max_contamination_pct)
         VALUES ($1, $2, 150, 5000, 'DAILY', $3, $4, $5, CURRENT_DATE, CURRENT_DATE + INTERVAL '90 days', 'Segregated biodegradable organics, <3% inert plastics or stones, no chemical wash.', 3)
         RETURNING id`,
        [plantId, opts.reqTitle, opts.reqModel, opts.rateInr, opts.collectionMethod],
      );
      const reqId = reqRes.rows[0].id;
      for (const c of opts.categories) {
        await client.query(
          `INSERT INTO procurement_feedstocks (procurement_requirement_id, category_id) VALUES ($1, $2)`,
          [reqId, catIds.get(c.slug)],
        );
      }
      return { orgId, plantId, reqId };
    };

    const peenyaPlant = await createPlant({
      orgName: 'Cauvery CBG Peenya Unit',
      userId: plant1UserId,
      city: 'Bangalore',
      locality: 'Peenya Industrial Area',
      address: 'Plot 48, Peenya Industrial Area Phase II, Bengaluru 560058',
      lat: 13.0285,
      lng: 77.5197,
      capacityKg: 18000,
      radiusKm: 45,
      plantType: 'CBG',
      hours: '06:00 - 20:00 IST (Mon-Sat)',
      badges: [
        'CONTACT_VERIFIED',
        'BUSINESS_VERIFIED',
        'LOCATION_VERIFIED',
        'DOCUMENTS_REVIEWED',
        'REGULATORY_REVIEWED',
      ],
      categories: [
        { slug: 'food-waste', minBatch: 150, maxContam: 3, seg: 'Covered leak-proof bins, zero plastic sachets' },
        { slug: 'fruit-vegetable-waste', minBatch: 200, maxContam: 4, seg: 'Crate-free loose produce or lined drums' },
        { slug: 'food-processing-residues', minBatch: 300, maxContam: 2, seg: 'Pumpable pulp or sealed IBC totes' },
      ],
      reqTitle: 'Daily Segregated Kitchen & Produce Waste — Peenya',
      reqModel: 'PAID_SUPPLY',
      rateInr: 1.8,
      collectionMethod: 'PLANT_PICKUP',
      refCode: 'PLANT-PEENYA',
    });

    await createPlant({
      orgName: 'Nandi Bio-Energy Doddaballapur',
      userId: plant2UserId,
      city: 'Bangalore',
      locality: 'Doddaballapur Industrial Area',
      address: 'Plot 19, KIADB Industrial Area, Doddaballapur, Bengaluru Rural 561203',
      lat: 13.2927,
      lng: 77.5389,
      capacityKg: 10000,
      radiusKm: 45,
      plantType: 'BIOGAS',
      hours: '07:00 - 19:00 IST (Daily)',
      badges: ['CONTACT_VERIFIED', 'BUSINESS_VERIFIED', 'LOCATION_VERIFIED', 'DOCUMENTS_REVIEWED'],
      categories: [
        { slug: 'fruit-vegetable-waste', minBatch: 150, maxContam: 5, seg: 'No nylon sacks or wooden crate nails' },
        { slug: 'animal-related-feedstock', minBatch: 250, maxContam: 5, seg: 'Free from sand bedding and medical sharps' },
        { slug: 'agricultural-feedstock', minBatch: 300, maxContam: 4, seg: 'Chaffed under 50mm particle length' },
      ],
      reqTitle: 'APMC Produce & Dairy Slurry Intake — Doddaballapur',
      reqModel: 'FREE_SUPPLY',
      rateInr: 0,
      collectionMethod: 'PLANT_PICKUP',
      refCode: 'PLANT-NANDI',
    });

    // 5. Seed Suppliers in Bangalore
    const createSupplier = async (opts: {
      orgName: string;
      userId: string;
      businessType: string;
      motivation: string;
      city: string;
      locality: string;
      lat: number;
      lng: number;
      contactPerson: string;
      verified: boolean;
      catSlug: string;
      typicalKg: number;
      listingTitle: string;
      listingKg: number;
      pref: 'PAID_SUPPLY' | 'FREE_SUPPLY' | 'DISPOSAL_FEE' | 'OPEN_TO_NEGOTIATION';
      expectedPrice?: number;
      refCode: string;
    }) => {
      const orgRes = await client.query<{ id: string }>(
        `INSERT INTO organizations (name, org_type, city, address_line, verification_status, referral_code, created_by_user_id)
         VALUES ($1, 'SUPPLIER', $2, $3, $4, $5, $6) RETURNING id`,
        [
          opts.orgName,
          opts.city,
          `${opts.locality}, ${opts.city}`,
          opts.verified ? 'VERIFIED' : 'UNDER_REVIEW',
          opts.refCode,
          opts.userId,
        ],
      );
      const orgId = orgRes.rows[0].id;
      await client.query(
        `INSERT INTO organization_members (organization_id, user_id, role_id) VALUES ($1, $2, $3)`,
        [orgId, opts.userId, roleIds.get('SUPPLIER_ADMIN')],
      );

      if (opts.verified) {
        for (const badge of ['CONTACT_VERIFIED', 'BUSINESS_VERIFIED', 'LOCATION_VERIFIED']) {
          await client.query(
            `INSERT INTO organization_badges (organization_id, badge, explanation, verified_by_user_id)
             VALUES ($1, $2::badge_type, $3, $4)`,
            [orgId, badge, `Verified by Bangalore field ops`, adminUserId],
          );
        }
      }

      const supRes = await client.query<{ id: string }>(
        `INSERT INTO supplier_profiles
          (organization_id, business_type, primary_motivation, locality, city, latitude, longitude, contact_person)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [
          orgId,
          opts.businessType,
          opts.motivation,
          opts.locality,
          opts.city,
          opts.lat,
          opts.lng,
          opts.contactPerson,
        ],
      );
      const supplierProfileId = supRes.rows[0].id;

      await client.query(
        `INSERT INTO waste_generation_profiles
          (supplier_profile_id, category_id, subcategory, typical_quantity_kg, frequency, city, locality, latitude, longitude, storage_conditions, segregation_practices, known_contamination, collection_availability)
         VALUES ($1, $2, $3, $4, 'DAILY', $5, $6, $7, $8, 'Covered 120L HDPE bins in shaded loading bay', 'Two-bin kitchen source segregation', 'Occasional trace moisture <2%', '07:00 - 11:00 IST daily')`,
        [
          supplierProfileId,
          catIds.get(opts.catSlug),
          opts.catSlug,
          opts.typicalKg,
          opts.city,
          opts.locality,
          opts.lat,
          opts.lng,
        ],
      );

      const listRes = await client.query<{ id: string }>(
        `INSERT INTO waste_listings
          (supplier_profile_id, category_id, title, quantity_kg, remaining_quantity_kg, frequency, available_from, available_until, source_description, storage_conditions, known_contamination, commercial_preference, expected_price_per_kg_inr, collection_preference, motivation, locality, city, latitude, longitude)
         VALUES ($1, $2, $3, $4, $4, 'DAILY', CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days', $5, 'Covered 120L HDPE drums at rear service gate', 'No plastics; minor moisture from washing', $6, $7, 'PLANT_PICKUP', $8, $9, $10, $11, $12)
         RETURNING id`,
        [
          supplierProfileId,
          catIds.get(opts.catSlug),
          opts.listingTitle,
          opts.listingKg,
          `Consistent daily batch generated at ${opts.orgName} (${opts.locality}).`,
          opts.pref,
          opts.expectedPrice ?? null,
          opts.motivation,
          opts.locality,
          opts.city,
          opts.lat,
          opts.lng,
        ],
      );
      const listingId = listRes.rows[0].id;

      if (hasPostgis) {
        await client.query(
          `UPDATE supplier_profiles SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
          [opts.lng, opts.lat, supplierProfileId],
        );
        await client.query(
          `UPDATE waste_listings SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3`,
          [opts.lng, opts.lat, listingId],
        );
      }

      return { orgId, supplierProfileId, listingId };
    };

    const indiranagarHotel = await createSupplier({
      orgName: 'Garden City Courtyard Hotel',
      userId: supplier1UserId,
      businessType: 'HOTEL',
      motivation: 'RELIABLE_COLLECTION',
      city: 'Bangalore',
      locality: 'Indiranagar',
      lat: 12.9719,
      lng: 77.6412,
      contactPerson: 'Mahesh Gowda',
      verified: true,
      catSlug: 'food-waste',
      typicalKg: 350,
      listingTitle: 'Daily Segregated Hotel Kitchen Organics — Indiranagar',
      listingKg: 280,
      pref: 'PAID_SUPPLY',
      expectedPrice: 1.5,
      refCode: 'SUP-INDIRANAGAR',
    });

    await createSupplier({
      orgName: 'Yeshwanthpur APMC Produce Co-op',
      userId: supplier2UserId,
      businessType: 'FRUIT_VEG_MARKET',
      motivation: 'PROVIDE_FREE',
      city: 'Bangalore',
      locality: 'Yeshwanthpur APMC',
      lat: 13.0225,
      lng: 77.5504,
      contactPerson: 'Priya Shetty',
      verified: true,
      catSlug: 'fruit-vegetable-waste',
      typicalKg: 900,
      listingTitle: 'Leafy Trim & Overripe Produce Culls — Yeshwanthpur APMC',
      listingKg: 750,
      pref: 'FREE_SUPPLY',
      refCode: 'SUP-APMC',
    });

    await createSupplier({
      orgName: 'Nandini Valley Dairy Farm',
      userId: supplier3UserId,
      businessType: 'DAIRY',
      motivation: 'SELL_WASTE',
      city: 'Bangalore',
      locality: 'Doddaballapur',
      lat: 13.2927,
      lng: 77.5389,
      contactPerson: 'Nitin Murthy',
      verified: false,
      catSlug: 'animal-related-feedstock',
      typicalKg: 1200,
      listingTitle: 'Daily Cattle Shed Slurry & Fodder Rejects — Doddaballapur',
      listingKg: 1000,
      pref: 'OPEN_TO_NEGOTIATION',
      refCode: 'SUP-DAIRY',
    });

    // 6. Seed 1 completed supply chain transaction (Indiranagar Hotel -> Peenya CBG Plant)
    const offerRes = await client.query<{ id: string }>(
      `INSERT INTO procurement_offers
        (thread_id, listing_id, plant_profile_id, procurement_requirement_id, initiated_by_org_id, initiated_by_user_id, version, quantity_kg, frequency, commercial_model, price_per_kg_inr, collection_method, transport_fee_inr, transport_paid_by, contract_duration_days, quantity_tolerance_pct, quality_requirements, cancellation_conditions, status, expires_at, responded_by_user_id, responded_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 1, 1000, 'DAILY', 'PAID_SUPPLY', 1.80, 'PLANT_PICKUP', 450, 'PLANT', 30, 10, 'Segregated kitchen organics <3% contamination', '48 hours prior notice for schedule skip', 'ACCEPTED', NOW() + INTERVAL '7 days', $6, NOW() - INTERVAL '2 days')
       RETURNING id`,
      [
        indiranagarHotel.listingId,
        peenyaPlant.plantId,
        peenyaPlant.reqId,
        peenyaPlant.orgId,
        plant1UserId,
        supplier1UserId,
      ],
    );

    const contractRes = await client.query<{ id: string }>(
      `INSERT INTO supply_contracts
        (contract_number, offer_id, supplier_profile_id, plant_profile_id, listing_id, category_id, quantity_kg, frequency, commercial_model, price_per_kg_inr, collection_method, transport_fee_inr, transport_paid_by, contract_duration_days, quantity_tolerance_pct, quality_requirements, cancellation_conditions, status, confirmed_by_supplier_at, confirmed_by_plant_at)
       VALUES ('AGR-2026-0001', $1, $2, $3, $4, $5, 1000, 'DAILY', 'PAID_SUPPLY', 1.80, 'PLANT_PICKUP', 450, 'PLANT', 30, 10, 'Segregated kitchen organics <3% contamination', '48 hours prior notice for schedule skip', 'ACTIVE', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days')
       RETURNING id`,
      [
        offerRes.rows[0].id,
        indiranagarHotel.supplierProfileId,
        peenyaPlant.plantId,
        indiranagarHotel.listingId,
        catIds.get('food-waste'),
      ],
    );

    const colRes = await client.query<{ id: string }>(
      `INSERT INTO collection_orders
        (order_number, contract_id, scheduled_date, collection_method, assigned_party_name, vehicle_number, driver_phone, declared_kg, pickup_kg, pickup_confirmed_at, pickup_confirmed_by_user_id, status)
       VALUES ('COL-2026-0001', $1, NOW() - INTERVAL '1 day', 'PLANT_PICKUP', 'Cauvery CBG Fleet — Tempo KA-04-HG-4821', 'KA-04-HG-4821', '+919845099111', 1000, 990, NOW() - INTERVAL '22 hours', $2, 'INSPECTED')
       RETURNING id`,
      [contractRes.rows[0].id, supplier1UserId],
    );

    const delRes = await client.query<{ id: string }>(
      `INSERT INTO delivery_records
        (collection_order_id, declared_kg, pickup_kg, receiving_kg, delivered_at, received_by_user_id, weighbridge_slip_ref, notes)
       VALUES ($1, 1000, 990, 980, NOW() - INTERVAL '20 hours', $2, 'WB-PNY-88412', 'Weighed at Peenya gate 2')
       RETURNING id`,
      [colRes.rows[0].id, plant1UserId],
    );

    await client.query(
      `INSERT INTO quality_inspections
        (delivery_record_id, inspector_user_id, accepted_kg, rejected_kg, physical_discrepancy_kg, outcome, rejection_reason, moisture_notes, contamination_notes)
       VALUES ($1, $2, 900, 80, 20, 'PARTIALLY_ACCEPTED', '80 kg contained unsegregated foil liners from banquet trays', 'Normal moisture', 'Trace foil removed at receiving bay')`,
      [delRes.rows[0].id, plant1UserId],
    );

    await client.query(
      `INSERT INTO inventory_transactions
        (plant_profile_id, category_id, delivery_record_id, quantity_delta_kg, recorded_by_user_id)
       VALUES ($1, $2, $3, 900, $4)`,
      [peenyaPlant.plantId, catIds.get('food-waste'), delRes.rows[0].id, plant1UserId],
    );

    const finRes = await client.query<{ id: string }>(
      `INSERT INTO financial_transactions
        (transaction_number, contract_id, collection_order_id, supplier_org_id, plant_org_id, commercial_model, accepted_kg, rate_per_kg_inr, material_amount_inr, disposal_fee_amount_inr, transport_supplier_inr, transport_plant_inr, platform_fee_inr, net_supplier_amount_inr, payment_status)
       VALUES ('TXN-2026-0001', $1, $2, $3, $4, 'PAID_SUPPLY', 900, 1.80, 1620, 0, 0, 450, 0, 1620, 'SETTLED')
       RETURNING id`,
      [contractRes.rows[0].id, colRes.rows[0].id, indiranagarHotel.orgId, peenyaPlant.orgId],
    );

    await client.query(
      `INSERT INTO platform_fees (financial_transaction_id, fee_bps, amount_inr) VALUES ($1, 0, 0)`,
      [finRes.rows[0].id],
    );

    await client.query(
      `INSERT INTO payment_records (financial_transaction_id, paid_amount_inr, payment_reference, payment_method, recorded_by_user_id)
       VALUES ($1, 1620, 'UTR-HDFC-261201882', 'NEFT', $2)`,
      [finRes.rows[0].id, plant1UserId],
    );

    // 7. Seed sample Lead & Callback request for Field Ops queue
    const cbRes = await client.query<{ id: string }>(
      `INSERT INTO callback_requests (business_name, contact_person, phone, location, waste_category_slug, estimated_daily_kg, notes, status)
       VALUES ('KR Market Vegetable Wholesalers', 'Suresh Shetty', '+919845044556', 'KR Market, Bangalore', 'fruit-vegetable-waste', 450, 'Prefers morning pickup around 7 AM', 'NEW')
       RETURNING id`,
    );

    await client.query(
      `INSERT INTO leads (callback_request_id, lead_source, business_name, contact_person, phone, location, waste_category, estimated_quantity_kg, status, assigned_rep_user_id)
       VALUES ($1, 'CALLBACK_FORM', 'KR Market Vegetable Wholesalers', 'Suresh Shetty', '+919845044556', 'KR Market, Bangalore', 'fruit-vegetable-waste', 450, 'NEW', $2)`,
      [cbRes.rows[0].id, fieldOpsUserId],
    );

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, actor_org_id, action, entity_type, metadata)
       VALUES ($1, $2, 'SEED_COMPLETED', 'SYSTEM', '{"region":"Bangalore"}'::jsonb)`,
      [adminUserId, platformOrgId],
    );

    await ensureAdditionalConsumers();
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runSeed()
    .then(() => {
      console.log('Seed completed for Bangalore pilot.');
      return pool.end();
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
