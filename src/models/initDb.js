import { queryClient } from '../config/db.js';

export const initAllTables = async () => {
  try {
    console.log('[DATABASE] Running schema migration in Supabase...');

    await queryClient.unsafe(`
      CREATE TABLE IF NOT EXISTS public.users (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        mobile VARCHAR(15) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        is_verified BOOLEAN NOT NULL DEFAULT FALSE,
        role VARCHAR(30) NOT NULL DEFAULT 'unassigned',
        sub_type VARCHAR(50),
        application_id VARCHAR(64),
        seller_onboarded BOOLEAN NOT NULL DEFAULT FALSE,
        buyer_onboarded BOOLEAN NOT NULL DEFAULT FALSE,
        seller_paid BOOLEAN NOT NULL DEFAULT FALSE,
        buyer_paid BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      -- Ensure new columns are added and duplicate/unused columns are removed if users table already exists
      ALTER TABLE public.users 
      ADD COLUMN IF NOT EXISTS seller_onboarded BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS buyer_onboarded BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS seller_paid BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS buyer_paid BOOLEAN NOT NULL DEFAULT FALSE,
      DROP COLUMN IF EXISTS username,
      DROP COLUMN IF EXISTS onboarded;

      CREATE TABLE IF NOT EXISTS public.documents (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        document_type VARCHAR(50) NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        file_url TEXT NOT NULL,
        storage_path TEXT NOT NULL,
        file_size NUMERIC NOT NULL,
        mime_type VARCHAR(50) NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'UPLOADED',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS public.payments (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        order_id VARCHAR(100) UNIQUE,
        transaction_id VARCHAR(100) UNIQUE,
        amount NUMERIC(10, 2) NOT NULL DEFAULT 365.00,
        amount_paise INTEGER,
        currency VARCHAR(10) NOT NULL DEFAULT 'INR',
        role VARCHAR(30) NOT NULL DEFAULT 'SELLER',
        payment_method VARCHAR(50) NOT NULL DEFAULT 'UPI',
        plan VARCHAR(100) NOT NULL,
        plan_id VARCHAR(50) DEFAULT 'SELLER_ANNUAL',
        signature TEXT,
        status VARCHAR(30) NOT NULL DEFAULT 'CREATED',
        paid_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS public.buyer_profiles (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
        buyer_type VARCHAR(50) NOT NULL,
        business_name VARCHAR(150),
        state VARCHAR(100),
        district VARCHAR(100),
        pin_code VARCHAR(20),
        address TEXT,
        aadhaar_number VARCHAR(20),
        category_details JSONB NOT NULL DEFAULT '{}',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      -- Ensure new clean columns are added if buyer_profiles already existed
      ALTER TABLE public.buyer_profiles
      ADD COLUMN IF NOT EXISTS business_name VARCHAR(150),
      ADD COLUMN IF NOT EXISTS state VARCHAR(100),
      ADD COLUMN IF NOT EXISTS aadhaar_number VARCHAR(20),
      ADD COLUMN IF NOT EXISTS category_details JSONB NOT NULL DEFAULT '{}';

      -- Preserve any legacy buyer columns into category_details, then drop redundant columns
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'buyer_profiles' AND column_name = 'gstin') THEN
          UPDATE public.buyer_profiles
          SET category_details = jsonb_strip_nulls(
            COALESCE(category_details, '{}'::jsonb) || jsonb_build_object(
              'isGst', CASE WHEN COALESCE(is_gst, FALSE) THEN TRUE ELSE NULL END,
              'gstin', CASE WHEN NULLIF(TRIM(gstin), '') IS NOT NULL AND (category_details->>'gstin') IS NULL THEN TRIM(gstin) ELSE NULL END,
              'fssaiNumber', CASE WHEN NULLIF(TRIM(fssai_number), '') IS NOT NULL AND (category_details->>'fssaiNumber') IS NULL THEN TRIM(fssai_number) ELSE NULL END
            )
          )
          WHERE COALESCE(is_gst, FALSE) = TRUE
             OR NULLIF(TRIM(gstin), '') IS NOT NULL
             OR NULLIF(TRIM(fssai_number), '') IS NOT NULL;
        END IF;

        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'buyer_profiles' AND column_name = 'target_commodities') THEN
          UPDATE public.buyer_profiles
          SET category_details = jsonb_strip_nulls(
            COALESCE(category_details, '{}'::jsonb) || jsonb_build_object(
              'targetCommodities', CASE WHEN NULLIF(TRIM(target_commodities), '') IS NOT NULL AND (category_details->>'targetCommodities') IS NULL THEN TRIM(target_commodities) ELSE NULL END,
              'procurementVolume', CASE WHEN NULLIF(TRIM(procurement_volume), '') IS NOT NULL AND (category_details->>'procurementVolume') IS NULL THEN TRIM(procurement_volume) ELSE NULL END
            )
          )
          WHERE NULLIF(TRIM(target_commodities), '') IS NOT NULL
             OR NULLIF(TRIM(procurement_volume), '') IS NOT NULL;
        END IF;

        ALTER TABLE public.buyer_profiles
        DROP COLUMN IF EXISTS city,
        DROP COLUMN IF EXISTS is_gst,
        DROP COLUMN IF EXISTS gstin,
        DROP COLUMN IF EXISTS fssai_number,
        DROP COLUMN IF EXISTS target_commodities,
        DROP COLUMN IF EXISTS procurement_volume;
      END $$;

      -- Auto-backfill existing legacy buyer rows
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'buyer_profiles' AND column_name = 'company_name') THEN
          UPDATE public.buyer_profiles
          SET business_name = COALESCE(business_name, company_name, shop_name, 'Buyer Enterprise')
          WHERE business_name IS NULL;

          -- Clean up obsolete columns from buyer_profiles
          ALTER TABLE public.buyer_profiles
          DROP COLUMN IF EXISTS commodities,
          DROP COLUMN IF EXISTS volume,
          DROP COLUMN IF EXISTS frequency,
          DROP COLUMN IF EXISTS payment_method,
          DROP COLUMN IF EXISTS payment_terms,
          DROP COLUMN IF EXISTS constitution,
          DROP COLUMN IF EXISTS designation,
          DROP COLUMN IF EXISTS company_name,
          DROP COLUMN IF EXISTS activity,
          DROP COLUMN IF EXISTS raw_materials,
          DROP COLUMN IF EXISTS capacity,
          DROP COLUMN IF EXISTS shop_name,
          DROP COLUMN IF EXISTS reseller_type;
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS public.seller_profiles (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
        seller_type VARCHAR(120)[] NOT NULL DEFAULT '{}',
        business_name VARCHAR(150) NOT NULL,

        -- Common Location
        state VARCHAR(100),
        district VARCHAR(100),
        pin_code VARCHAR(20),
        farm_address TEXT,
        aadhaar_number VARCHAR(20),

        -- Dynamic Full-Fidelity Category Attributes (includes compliance answers)
        category_details JSONB NOT NULL DEFAULT '{}',

        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      ALTER TABLE public.documents
        ADD COLUMN IF NOT EXISTS seller_profile_id VARCHAR(64) REFERENCES public.seller_profiles(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_documents_seller_profile_id ON public.documents(seller_profile_id);
      UPDATE public.documents d
      SET seller_profile_id = sp.id
      FROM public.seller_profiles sp
      WHERE d.user_id = sp.user_id
        AND d.seller_profile_id IS NULL;

      -- Ensure clean core columns and category_details exist
      ALTER TABLE public.seller_profiles
        ADD COLUMN IF NOT EXISTS business_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS state VARCHAR(100),
        ADD COLUMN IF NOT EXISTS district VARCHAR(100),
        ADD COLUMN IF NOT EXISTS pin_code VARCHAR(20),
        ADD COLUMN IF NOT EXISTS farm_address TEXT,
        ADD COLUMN IF NOT EXISTS aadhaar_number VARCHAR(20),
        ADD COLUMN IF NOT EXISTS category_details JSONB NOT NULL DEFAULT '{}';

      -- Preserve any legacy seller gstin / fssai_number into category_details, then drop redundant columns
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'seller_profiles' AND column_name = 'gstin') THEN
          UPDATE public.seller_profiles
          SET category_details = jsonb_strip_nulls(
            COALESCE(category_details, '{}'::jsonb) ||
            jsonb_build_object(
              'gstin', CASE WHEN NULLIF(TRIM(gstin), '') IS NOT NULL AND (category_details->>'gstin') IS NULL THEN TRIM(gstin) ELSE NULL END,
              'fssaiNumber', CASE WHEN NULLIF(TRIM(fssai_number), '') IS NOT NULL AND (category_details->>'fssaiNumber') IS NULL THEN TRIM(fssai_number) ELSE NULL END
            )
          )
          WHERE NULLIF(TRIM(gstin), '') IS NOT NULL OR NULLIF(TRIM(fssai_number), '') IS NOT NULL;
        END IF;
      END $$;

      -- Backfill aadhaar_number & state columns from category_details if needed, then strip duplicates from JSONB
      UPDATE public.seller_profiles
      SET
        aadhaar_number = COALESCE(NULLIF(TRIM(aadhaar_number), ''), NULLIF(TRIM(category_details->>'aadhaarNumber'), '')),
        state = COALESCE(NULLIF(TRIM(state), ''), NULLIF(TRIM(category_details->>'state'), '')),
        category_details = COALESCE(category_details, '{}'::jsonb) - 'aadhaarNumber' - 'state'
      WHERE category_details ? 'aadhaarNumber' OR category_details ? 'state';

      ALTER TABLE public.seller_profiles
        DROP COLUMN IF EXISTS is_gst,
        DROP COLUMN IF EXISTS gstin,
        DROP COLUMN IF EXISTS fssai_number,
        DROP COLUMN IF EXISTS village;

      -- Auto-backfill existing sparse columns into category_details and drop unwanted columns
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'seller_profiles' AND column_name = 'farmer_farm_name') THEN
          UPDATE public.seller_profiles
          SET category_details = jsonb_strip_nulls(
            COALESCE(category_details, '{}'::jsonb) ||
            jsonb_build_object(
              'farmerFarmName', farmer_farm_name,
              'fpoName', fpo_name,
              'fpoStructure', fpo_structure,
              'fpoIsRegistered', fpo_is_registered,
              'fpoRegNumber', fpo_reg_number,
              'organicFarmName', organic_farm_name,
              'organicCertStatus', organic_cert_status,
              'organicHasLicense', organic_has_license,
              'organicScopeNumber', organic_scope_number,
              'rawProviderName', raw_provider_name,
              'ingProducerName', ing_producer_name,
              'ingHasFssai', ing_has_fssai,
              'ingFssaiNumber', ing_fssai_number,
              'mfgSellerName', mfg_seller_name,
              'mfgHasFssai', mfg_has_fssai,
              'mfgFssaiNumber', mfg_fssai_number,
              'mfgIsGst', mfg_is_gst,
              'mfgGstin', mfg_gstin,
              'vaBrandName', va_brand_name,
              'vaHasFssai', va_has_fssai,
              'vaFssaiNumber', va_fssai_number,
              'otherSellerName', other_seller_name,
              'otherActivity', other_activity,
              'otherIsGst', other_is_gst,
              'otherGstin', other_gstin
            )
          )
          WHERE category_details = '{}'::jsonb OR category_details IS NULL;

          ALTER TABLE public.seller_profiles
            DROP COLUMN IF EXISTS farmer_farm_name,
            DROP COLUMN IF EXISTS fpo_name,
            DROP COLUMN IF EXISTS fpo_structure,
            DROP COLUMN IF EXISTS fpo_is_registered,
            DROP COLUMN IF EXISTS fpo_reg_number,
            DROP COLUMN IF EXISTS organic_farm_name,
            DROP COLUMN IF EXISTS organic_cert_status,
            DROP COLUMN IF EXISTS organic_has_license,
            DROP COLUMN IF EXISTS organic_scope_number,
            DROP COLUMN IF EXISTS raw_provider_name,
            DROP COLUMN IF EXISTS ing_producer_name,
            DROP COLUMN IF EXISTS ing_has_fssai,
            DROP COLUMN IF EXISTS ing_fssai_number,
            DROP COLUMN IF EXISTS mfg_seller_name,
            DROP COLUMN IF EXISTS mfg_has_fssai,
            DROP COLUMN IF EXISTS mfg_fssai_number,
            DROP COLUMN IF EXISTS mfg_is_gst,
            DROP COLUMN IF EXISTS mfg_gstin,
            DROP COLUMN IF EXISTS va_brand_name,
            DROP COLUMN IF EXISTS va_has_fssai,
            DROP COLUMN IF EXISTS va_fssai_number,
            DROP COLUMN IF EXISTS other_seller_name,
            DROP COLUMN IF EXISTS other_activity,
            DROP COLUMN IF EXISTS other_is_gst,
            DROP COLUMN IF EXISTS other_gstin,
            DROP COLUMN IF EXISTS primary_products,
            DROP COLUMN IF EXISTS capacity;
        END IF;
      END $$;

      -- edit start here
      -- Drop old role-checking trigger before altering seller_type column
      DROP TRIGGER IF EXISTS trg_seller_profiles_check_categories ON public.seller_profiles;
      -- edit done here

      -- Support multi-category array column in seller_profiles and wider payment plans
      ALTER TABLE public.seller_profiles 
        ALTER COLUMN seller_type TYPE VARCHAR(120)[] 
        USING CASE 
          WHEN seller_type IS NULL THEN '{}'::VARCHAR(120)[]
          WHEN seller_type::text LIKE '{%}' THEN seller_type::VARCHAR(120)[]
          ELSE string_to_array(seller_type::text, ', ')::VARCHAR(120)[]
        END;
      ALTER TABLE public.seller_profiles 
        ALTER COLUMN seller_type SET DEFAULT '{}'::VARCHAR(120)[];
      ALTER TABLE public.applications ALTER COLUMN sub_type TYPE VARCHAR(255);
      ALTER TABLE public.buyer_profiles ALTER COLUMN buyer_type TYPE VARCHAR(255);
      ALTER TABLE public.payments ALTER COLUMN plan TYPE VARCHAR(255);

      -- Fast Indexing for Real-Time Search & Retrieval
      CREATE INDEX IF NOT EXISTS idx_seller_profiles_user_id ON public.seller_profiles(user_id);
      CREATE INDEX IF NOT EXISTS idx_seller_profiles_district ON public.seller_profiles(district);
      CREATE INDEX IF NOT EXISTS idx_seller_profiles_seller_type ON public.seller_profiles USING gin (seller_type);
      CREATE INDEX IF NOT EXISTS idx_seller_profiles_business_name ON public.seller_profiles(business_name);
      CREATE INDEX IF NOT EXISTS idx_seller_profiles_category_details ON public.seller_profiles USING gin (category_details);

      -- Ensure profile_payload exists on applications
      ALTER TABLE public.applications
      ADD COLUMN IF NOT EXISTS profile_payload JSONB DEFAULT '{}';

      CREATE TABLE IF NOT EXISTS public.applications (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        role VARCHAR(30) NOT NULL,
        sub_type VARCHAR(255) NOT NULL,
        profile_payload JSONB DEFAULT '{}',
        documents JSONB,
        overall_status VARCHAR(30) NOT NULL DEFAULT 'PENDING_REVIEW',
        admin_comments TEXT,
        submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      -- Auto-backfill existing legacy rows
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'seller_profiles' AND column_name = 'farm_name') THEN
          UPDATE public.seller_profiles
          SET business_name = COALESCE(business_name, farm_name, 'Farm Enterprise')
          WHERE business_name IS NULL;

          UPDATE public.seller_profiles
          SET category_details = jsonb_build_object(
            'farmName', farm_name,
            'landSize', land_size,
            'crops', crops,
            'farmingMethod', farming_method
          )
          WHERE (category_details IS NULL OR category_details = '{}'::jsonb) AND farm_name IS NOT NULL;

          -- Clean up legacy clutter columns
          ALTER TABLE public.seller_profiles
          DROP COLUMN IF EXISTS farm_name,
          DROP COLUMN IF EXISTS land_size,
          DROP COLUMN IF EXISTS category,
          DROP COLUMN IF EXISTS crops,
          DROP COLUMN IF EXISTS available_qty,
          DROP COLUMN IF EXISTS harvest_months,
          DROP COLUMN IF EXISTS price_expectation,
          DROP COLUMN IF EXISTS farming_method,
          DROP COLUMN IF EXISTS fpo_name,
          DROP COLUMN IF EXISTS fpo_structure,
          DROP COLUMN IF EXISTS reg_number,
          DROP COLUMN IF EXISTS member_count,
          DROP COLUMN IF EXISTS combined_acreage,
          DROP COLUMN IF EXISTS cert_status,
          DROP COLUMN IF EXISTS cert_agency,
          DROP COLUMN IF EXISTS scope_number,
          DROP COLUMN IF EXISTS brand_name,
          DROP COLUMN IF EXISTS monthly_capacity;
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS public.product_categories (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        description TEXT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS public.products (
        id VARCHAR(64) PRIMARY KEY,
        seller_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL,
        product_type VARCHAR(100),
        variety VARCHAR(100),
        quality_grade VARCHAR(50),
        size VARCHAR(100),
        description TEXT NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
        origin_location JSONB NOT NULL DEFAULT '{}',
        moq JSONB NOT NULL DEFAULT '{}',
        processing JSONB NOT NULL DEFAULT '{}',
        specifications JSONB NOT NULL DEFAULT '[]',
        other_attributes JSONB NOT NULL DEFAULT '[]',
        images JSONB NOT NULL DEFAULT '[]',
        certifications JSONB NOT NULL DEFAULT '[]',
        admin_comments TEXT,
        reviewed_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      ALTER TABLE public.products
      ADD COLUMN IF NOT EXISTS admin_comments TEXT,
      ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP WITH TIME ZONE;

      -- Seed default categories if none exist
      INSERT INTO public.product_categories (id, name, description)
      VALUES 
        ('cat_grains', 'Grains & Cereals', 'Paddy, rice, wheat, corn, millets and other whole grain staples.'),
        ('cat_millets', 'Millets & Superfoods', 'Ragi, thinai, kuthiraivali, samai, varagu and pearl millet.'),
        ('cat_pulses', 'Pulses & Legumes', 'Toor dal, urad dal, moong dal, chana, green gram, cowpea.'),
        ('cat_flours', 'Flours & Mixes', 'Millet flour, rice flour, atta, maida, custom health mixes.'),
        ('cat_spices', 'Spices & Condiments', 'Turmeric, black pepper, cardamom, cloves, red chilli, coriander seeds.'),
        ('cat_vegetables', 'Fresh Vegetables', 'Daily farm fresh country vegetables, greens, roots and tubers.'),
        ('cat_fruits', 'Fresh Fruits', 'Bananas, mangoes, papayas, guavas, pomegranates, citrus fruits.'),
        ('cat_oils', 'Cold-Pressed Oils', 'Traditional wood-pressed gingelly, coconut, groundnut and mustard oils.'),
        ('cat_dairy', 'Dairy & Livestock Produce', 'Country cow milk, pure ghee, paneer, butter, organic honey.'),
        ('cat_organic', 'Certified Organic Produce', 'NPOP/PGS-India certified organic grains, fruits and processed goods.')
      ON CONFLICT (name) DO NOTHING;

      -- Membership Plans Table & Seeding
      CREATE TABLE IF NOT EXISTS public.membership_plans (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        role VARCHAR(30) NOT NULL DEFAULT 'SELLER',
        price_in_paise INTEGER NOT NULL,
        currency VARCHAR(10) NOT NULL DEFAULT 'INR',
        duration_days INTEGER NOT NULL DEFAULT 365,
        description TEXT,
        features JSONB NOT NULL DEFAULT '[]',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      INSERT INTO public.membership_plans (
        id, name, role, price_in_paise, currency, duration_days, description, features, is_active
      ) VALUES 
        (
          'SELLER_ANNUAL',
          'Verified Seller Annual Membership',
          'SELLER',
          36500,
          'INR',
          365,
          'Full 1-year verified access to list agricultural produce on Ulavan Santhai.',
          '["Verified Farmer / Merchant badge", "Unlimited produce listings", "Direct buyer inquiries access", "Priority market visibility"]'::jsonb,
          TRUE
        ),
        (
          'BUYER_ANNUAL',
          'Buyer Verified Access Plan',
          'BUYER',
          36500,
          'INR',
          365,
          'Annual verified access for agricultural produce buyers, wholesalers, and procurement enterprises.',
          '["Verified Buyer / Procurement Badge", "Direct access to farmer produce listings", "Direct contact with verified farmers", "Create procurement requests and RFQs", "Priority seller response support"]'::jsonb,
          TRUE
        ),
        (
          'BUYER_TOPUP_10',
          'Additional 10 Seller Access Pack',
          'BUYER',
          1000,
          'INR',
          365,
          'Unlock access to 10 additional verified Sellers on Ulavan Santhai.',
          '["+10 unique Seller enquiry slots", "No extra expiry penalty"]'::jsonb,
          TRUE
        )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        role = EXCLUDED.role,
        price_in_paise = EXCLUDED.price_in_paise,
        currency = EXCLUDED.currency,
        duration_days = EXCLUDED.duration_days,
        description = EXCLUDED.description,
        features = EXCLUDED.features,
        is_active = EXCLUDED.is_active,
        updated_at = NOW();

      -- Ensure metadata column exists on payments for category breakdown snapshots
      ALTER TABLE public.payments
      ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

      -- Admin Users Table (Isolated from marketplace users; no name/title columns)
      CREATE TABLE IF NOT EXISTS public.admin_users (
        id VARCHAR(64) PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'Administrator',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_admin_users_email ON public.admin_users(email);

      CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
      CREATE INDEX IF NOT EXISTS idx_users_mobile ON public.users(mobile);
      CREATE INDEX IF NOT EXISTS idx_buyer_profiles_district ON public.buyer_profiles(district);
      CREATE INDEX IF NOT EXISTS idx_buyer_profiles_type ON public.buyer_profiles(buyer_type);
      CREATE INDEX IF NOT EXISTS idx_buyer_profiles_bname ON public.buyer_profiles(business_name);
      CREATE INDEX IF NOT EXISTS idx_seller_profiles_district ON public.seller_profiles(district);
      CREATE INDEX IF NOT EXISTS idx_seller_profiles_seller_type ON public.seller_profiles USING gin (seller_type);
      CREATE INDEX IF NOT EXISTS idx_seller_profiles_bname ON public.seller_profiles(business_name);
      CREATE INDEX IF NOT EXISTS idx_products_seller_id ON public.products(seller_id);
      CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
      CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
      CREATE INDEX IF NOT EXISTS idx_products_name ON public.products(name);

      -- Removed legacy seller_categories triggers & functions (replaced by product_categories)
      DROP TRIGGER IF EXISTS trg_seller_profiles_check_categories ON public.seller_profiles;
      -- edit start here 
            -- 1. Upgrade product_categories into the single master table for Onboarding, Add Product & Admin
      ALTER TABLE public.product_categories
        ADD COLUMN IF NOT EXISTS plan_id VARCHAR(50) NOT NULL DEFAULT 'SELLER_ANNUAL',
        ADD COLUMN IF NOT EXISTS subcategories JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS required_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS form_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS onboarding_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL;

      ALTER TABLE public.product_categories DROP COLUMN IF EXISTS code;

      -- 2. Seed/Update the 5 core BRD categories with default subcategories, docs, and dynamic form fields
      INSERT INTO public.product_categories (
        id, name, description, plan_id, subcategories, required_documents, form_schema, sort_order, is_active
      ) VALUES
        (
          'cat_agricultural_products',
          'Agricultural Products',
          'Primary agricultural produce obtained directly from farming and cultivation.',
          'SELLER_ANNUAL',
          '["Paddy / Rice", "Banana", "Mango", "Tomato", "Onion", "Coconut", "Turmeric", "Millets", "Groundnut", "Vegetables", "Fruits"]'::jsonb,
          '[{"type":"ID_PROOF","required":true},{"type":"LAND_PROOF","required":true}]'::jsonb,
          '[
            {"key":"variety","label":"Variety / Cultivar","type":"text","required":true},
            {"key":"qualityGrade","label":"Quality Grade","type":"select","options":["Grade A","Grade B","Grade C"],"required":true},
            {"key":"size","label":"Size / Weight Range","type":"text","required":false}
          ]'::jsonb,
          1,
          TRUE
        ),
        (
          'cat_organic_products',
          'Organic Products',
          'Certified organic agricultural and food products.',
          'SELLER_ANNUAL',
          '["Certified Organic Vegetables", "NPOP Spices", "Native Heritage Rice", "Country Jaggery & Palm Sugar"]'::jsonb,
          '[{"type":"ID_PROOF","required":true},{"type":"ORGANIC_CERTIFICATE","required":true}]'::jsonb,
          '[
            {"key":"variety","label":"Variety","type":"text","required":true},
            {"key":"qualityGrade","label":"Quality Grade","type":"select","options":["Grade A","Grade B","Grade C"],"required":true},
            {"key":"size","label":"Size","type":"text","required":false},
            {"key":"processingDetails","label":"Processing Details","type":"textarea","required":false}
          ]'::jsonb,
          2,
          TRUE
        ),
        (
          'cat_raw_materials',
          'Agricultural Raw Materials',
          'Agricultural products sourced as inputs for processing or manufacturing.',
          'SELLER_ANNUAL',
          '["Oilseeds & Copra", "Raw Spices & Pepper", "Dry Chillies", "Raw Cotton & Agro Fibres", "Sugarcane Stalks"]'::jsonb,
          '[{"type":"ID_PROOF","required":true},{"type":"GST_CERTIFICATE","required":true}]'::jsonb,
          '[
            {"key":"variety","label":"Variety","type":"text","required":false},
            {"key":"qualityGrade","label":"Quality Grade","type":"select","options":["Grade A","Grade B","Grade C"],"required":true},
            {"key":"size","label":"Size / Mesh","type":"text","required":false},
            {"key":"moisturePercent","label":"Moisture %","type":"number","required":false}
          ]'::jsonb,
          3,
          TRUE
        ),
        (
          'cat_derived_ingredients',
          'Agriculture-Derived Ingredients',
          'Flours, starches, natural colours, spices, and ingredients derived from agri produce.',
          'SELLER_ANNUAL',
          '["Cold Pressed Oils", "Flours & Mixes", "Spice Powders & Masalas", "Natural Tapioca Starch", "Herbal Extracts"]'::jsonb,
          '[{"type":"ID_PROOF","required":true},{"type":"FSSAI_LICENSE","required":true}]'::jsonb,
          '[
            {"key":"qualityGrade","label":"Quality Grade","type":"select","options":["Food Grade","Export Grade","Industrial Grade"],"required":true},
            {"key":"processingDetails","label":"Processing Method","type":"textarea","required":true},
            {"key":"processingLocation","label":"Processing Location","type":"text","required":false}
          ]'::jsonb,
          4,
          TRUE
        ),
        (
          'cat_value_added',
          'Value-Added Products',
          'Finished, processed, or packaged food and value-added agricultural products.',
          'SELLER_ANNUAL',
          '["Millet Pasta & Noodles", "Traditional Pickles", "Banana & Tapioca Chips", "Fruit Jams & Concentrates", "Herbal Health Mixes"]'::jsonb,
          '[{"type":"ID_PROOF","required":true},{"type":"FSSAI_LICENSE","required":true}]'::jsonb,
          '[
            {"key":"processingDetails","label":"Processing Details","type":"textarea","required":true},
            {"key":"manufacturingDetails","label":"Manufacturing Details","type":"textarea","required":true},
            {"key":"manufacturingLocation","label":"Manufacturing Location","type":"text","required":false},
            {"key":"shelfLife","label":"Shelf Life (Months)","type":"number","required":false}
          ]'::jsonb,
          5,
          TRUE
        )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        plan_id = EXCLUDED.plan_id,
        subcategories = EXCLUDED.subcategories,
        form_schema = EXCLUDED.form_schema,
        sort_order = EXCLUDED.sort_order,
        updated_at = NOW();

      -- Ensure every Seller category has mandatory ID_PROOF JSON stored in required_documents
      UPDATE public.product_categories
      SET required_documents = '[{"type":"ID_PROOF","required":true}]'::jsonb
      WHERE required_documents IS NULL
         OR jsonb_typeof(required_documents) <> 'array'
         OR jsonb_array_length(required_documents) = 0;

      -- Seed default onboarding_schema (compliance questions only, no product fields) for core categories
      UPDATE public.product_categories SET onboarding_schema = '[
        {"key":"hasLandProof","label":"Do you have Land / Patta Proof?","type":"yesno","required":true}
      ]'::jsonb WHERE id = 'cat_agricultural_products' AND onboarding_schema = '[]'::jsonb;

      UPDATE public.product_categories SET onboarding_schema = '[
        {"key":"organicCertStatus","label":"Organic Certification Status","type":"select","options":["Certified Organic (NPOP)","PGS-India Certified","In Conversion"],"required":true},
        {"key":"hasOrganicLicense","label":"Do you have Organic License Number?","type":"yesno","required":false,"followUpKey":"organicScopeNumber","followUpLabel":"Organic Scope / Certificate Number"}
      ]'::jsonb WHERE id = 'cat_organic_products' AND onboarding_schema = '[]'::jsonb;

      UPDATE public.product_categories SET onboarding_schema = '[
        {"key":"isGstRegistered","label":"Are you GST Registered?","type":"yesno","required":true,"followUpKey":"gstin","followUpLabel":"GSTIN Number"}
      ]'::jsonb WHERE id = 'cat_raw_materials' AND onboarding_schema = '[]'::jsonb;

      UPDATE public.product_categories SET onboarding_schema = '[
        {"key":"hasFssai","label":"Do you have FSSAI Food License?","type":"yesno","required":true,"followUpKey":"fssaiNumber","followUpLabel":"FSSAI License Number"},
        {"key":"isGstRegistered","label":"Are you GST Registered?","type":"yesno","required":false,"followUpKey":"gstin","followUpLabel":"GSTIN Number"}
      ]'::jsonb WHERE id IN ('cat_derived_ingredients', 'cat_value_added') AND onboarding_schema = '[]'::jsonb;

      -- 3. Create seller_category_access to track paid/unlocked categories per user
      CREATE TABLE IF NOT EXISTS public.seller_category_access (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        category_id VARCHAR(64) NOT NULL REFERENCES public.product_categories(id) ON DELETE RESTRICT,
        payment_id VARCHAR(64),
        status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
        unlocked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        expires_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        UNIQUE (user_id, category_id)
      );

      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'seller_category_access' AND column_name = 'seller_id'
        ) AND NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'seller_category_access' AND column_name = 'user_id'
        ) THEN
          ALTER TABLE public.seller_category_access RENAME COLUMN seller_id TO user_id;
        END IF;
      END $$;

      DROP INDEX IF EXISTS idx_seller_cat_access_seller;
      CREATE INDEX IF NOT EXISTS idx_seller_cat_access_user ON public.seller_category_access(user_id);
      CREATE INDEX IF NOT EXISTS idx_seller_cat_access_category ON public.seller_category_access(category_id);

      -- 4. Link products to product_categories.id, add subcategory and dynamic_fields JSONB storage
      ALTER TABLE public.products
        ADD COLUMN IF NOT EXISTS category_id VARCHAR(64) REFERENCES public.product_categories(id) ON DELETE RESTRICT,
        ADD COLUMN IF NOT EXISTS subcategory VARCHAR(100),
        ADD COLUMN IF NOT EXISTS dynamic_fields JSONB NOT NULL DEFAULT '{}'::jsonb;

      -- Backfill category_id for any legacy products created before category_id existed
      UPDATE public.products p
      SET category_id = pc.id
      FROM public.product_categories pc
      WHERE p.category_id IS NULL
        AND LOWER(TRIM(p.category)) = LOWER(TRIM(pc.name));

      CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
      CREATE INDEX IF NOT EXISTS idx_products_subcategory ON public.products(subcategory);
      CREATE INDEX IF NOT EXISTS idx_products_dynamic_fields ON public.products USING gin (dynamic_fields);

      -- 5. Production Alignment: Missing timestamps, Foreign Keys & Query Indexes
      ALTER TABLE public.documents
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL;

      CREATE INDEX IF NOT EXISTS idx_documents_user_id ON public.documents(user_id);
      CREATE INDEX IF NOT EXISTS idx_documents_type ON public.documents(document_type);
      CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
      CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
      CREATE INDEX IF NOT EXISTS idx_seller_cat_access_seller_status ON public.seller_category_access(user_id, status);

      -- Enforce Foreign Key: product_categories.plan_id -> membership_plans.id
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'fk_product_categories_plan'
        ) THEN
          ALTER TABLE public.product_categories
            ADD CONSTRAINT fk_product_categories_plan FOREIGN KEY (plan_id)
            REFERENCES public.membership_plans(id)
            ON UPDATE CASCADE
            ON DELETE RESTRICT;
        END IF;
      END $$;

      -- Nullify any orphaned payment_id before enforcing FK: seller_category_access.payment_id -> payments.id
      UPDATE public.seller_category_access
      SET payment_id = NULL
      WHERE payment_id IS NOT NULL
        AND payment_id NOT IN (SELECT id FROM public.payments);

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'fk_seller_cat_access_payment'
        ) THEN
          ALTER TABLE public.seller_category_access
            ADD CONSTRAINT fk_seller_cat_access_payment FOREIGN KEY (payment_id)
            REFERENCES public.payments(id)
            ON DELETE SET NULL;
        END IF;
      END $$;

      -- 6. Drop obsolete seller_categories table, legacy triggers/functions, and dead user columns
      DROP TRIGGER IF EXISTS trg_seller_profiles_check_categories ON public.seller_profiles;
      DROP TABLE IF EXISTS public.seller_categories CASCADE;
      DROP FUNCTION IF EXISTS check_seller_type_category_fk() CASCADE;
      DROP FUNCTION IF EXISTS prevent_seller_category_delete() CASCADE;

      ALTER TABLE public.users
        DROP COLUMN IF EXISTS sub_type,
        DROP COLUMN IF EXISTS application_id;

      -- Drop legacy product columns now handled dynamically via products.dynamic_fields
      ALTER TABLE public.products
        DROP COLUMN IF EXISTS variety,
        DROP COLUMN IF EXISTS quality_grade,
        DROP COLUMN IF EXISTS size,
        DROP COLUMN IF EXISTS other_attributes;
      -- edit end here 

      -- 7. Buyer Access Slots, Saved Products & Two-Way Enquiries Schema
      ALTER TABLE public.buyer_profiles
        ADD COLUMN IF NOT EXISTS seller_slots_limit INTEGER NOT NULL DEFAULT 10,
        ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMP WITH TIME ZONE;

      CREATE TABLE IF NOT EXISTS public.buyer_seller_access (
        id VARCHAR(64) PRIMARY KEY,
        buyer_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        seller_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        payment_id VARCHAR(64),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        UNIQUE (buyer_id, seller_id)
      );
      CREATE INDEX IF NOT EXISTS idx_buyer_seller_access_buyer ON public.buyer_seller_access(buyer_id);

      CREATE TABLE IF NOT EXISTS public.buyer_saved_products (
        id VARCHAR(64) PRIMARY KEY,
        buyer_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        product_id VARCHAR(64) NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        UNIQUE (buyer_id, product_id)
      );
      CREATE INDEX IF NOT EXISTS idx_buyer_saved_buyer ON public.buyer_saved_products(buyer_id);

      CREATE TABLE IF NOT EXISTS public.enquiries (
        id VARCHAR(64) PRIMARY KEY,
        buyer_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        seller_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        product_id VARCHAR(64) REFERENCES public.products(id) ON DELETE SET NULL,
        product_title VARCHAR(255) NOT NULL,
        product_category VARCHAR(100) NOT NULL,
        requested_quantity VARCHAR(100),
        unit VARCHAR(30) DEFAULT 'kg',
        delivery_location VARCHAR(255),
        message TEXT NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'SENT',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_enquiries_buyer ON public.enquiries(buyer_id);
      CREATE INDEX IF NOT EXISTS idx_enquiries_seller ON public.enquiries(seller_id);

      CREATE TABLE IF NOT EXISTS public.enquiry_messages (
        id VARCHAR(64) PRIMARY KEY,
        enquiry_id VARCHAR(64) NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
        sender_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        sender_role VARCHAR(20) NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_enquiry_messages_enquiry ON public.enquiry_messages(enquiry_id);

      -- 8. Dynamic Buyer Classifications Table (BRD 5.6)
      CREATE TABLE IF NOT EXISTS public.buyer_categories (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        description TEXT,
        plan_id VARCHAR(50) NOT NULL DEFAULT 'BUYER_ANNUAL',
        subcategories JSONB NOT NULL DEFAULT '[]'::jsonb,
        required_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
        onboarding_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
        requires_business_name BOOLEAN NOT NULL DEFAULT TRUE,
        max_kg INTEGER,
        quantity_limits JSONB NOT NULL DEFAULT '{}'::jsonb,
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
      );

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'buyer_categories'
            AND column_name = 'requires_business_name'
        ) THEN
          ALTER TABLE public.buyer_categories
            ADD COLUMN requires_business_name BOOLEAN NOT NULL DEFAULT TRUE;

          UPDATE public.buyer_categories
          SET requires_business_name = FALSE
          WHERE id = 'cat_buyer_individual';
        END IF;
      END $$;

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'fk_buyer_categories_plan'
        ) THEN
          ALTER TABLE public.buyer_categories
            ADD CONSTRAINT fk_buyer_categories_plan FOREIGN KEY (plan_id)
            REFERENCES public.membership_plans(id)
            ON UPDATE CASCADE
            ON DELETE RESTRICT;
        END IF;
      END $$;

      ALTER TABLE public.buyer_categories DROP COLUMN IF EXISTS code;

      INSERT INTO public.buyer_categories (
        id, name, description, plan_id, subcategories, required_documents, onboarding_schema, requires_business_name, sort_order, is_active
      ) VALUES
        (
          'cat_buyer_individual',
          'Individual Buyer / Consumer',
          'Direct household and personal consumers buying fresh farm produce.',
          'BUYER_ANNUAL',
          '["Fresh Vegetables", "Fruits", "Rice & Cereals", "Millets & Pulses", "Spices & Condiments", "Coconut & Oilseeds", "Dairy Products", "Organic Produce"]'::jsonb,
          '[{"type":"ID_PROOF","required":true}]'::jsonb,
          '[]'::jsonb,
          FALSE,
          1,
          TRUE
        ),
        (
          'cat_buyer_business',
          'Business / Mandi Trader',
          'Commercial wholesalers, traders, and distribution networks.',
          'BUYER_ANNUAL',
          '["Mandi Wholesale Commission Agent", "Commercial Grain Merchant", "Vegetable & Fruit Wholesaler", "Commodity Exporter", "Food Distribution Network"]'::jsonb,
          '[{"type":"ID_PROOF","required":true}]'::jsonb,
          '[]'::jsonb,
          TRUE,
          2,
          TRUE
        ),
        (
          'cat_buyer_manufacturer',
          'Industrial Manufacturer',
          'Food, textile, starch, cattle feed, and bio-product manufacturers sourcing agri raw materials.',
          'BUYER_ANNUAL',
          '["Food & Beverage", "Textiles & Cotton", "Animal & Cattle Feed", "Herbal & Ayurvedic Extracts", "Starch & Derivatives", "Bio-Energy"]'::jsonb,
          '[{"type":"ID_PROOF","required":true}]'::jsonb,
          '[{"key":"manufacturing_category","label":"Manufacturing Category","type":"select","required":false,"options":["Food & Beverage","Textiles & Cotton","Animal & Cattle Feed","Herbal & Ayurvedic Extracts","Starch & Derivatives","Bio-Energy"]}]'::jsonb,
          TRUE,
          3,
          TRUE
        ),
        (
          'cat_buyer_food_processor',
          'Food Processor & Commercial Kitchen',
          'Food processing units, rice/oil mills, hotels, and catering operations.',
          'BUYER_ANNUAL',
          '["Hotels, Restaurants & Catering (HoReCa)", "Cloud Kitchen", "Rice & Oil Milling Units", "Pickle & Food Processing Unit"]'::jsonb,
          '[{"type":"ID_PROOF","required":true}]'::jsonb,
          '[{"key":"fssai_license_number","label":"FSSAI License Number","type":"text","required":false}]'::jsonb,
          TRUE,
          4,
          TRUE
        ),
        (
          'cat_buyer_bakery',
          'Bakery or Food Business',
          'Commercial bakeries, confectionery, and specialty food makers.',
          'BUYER_ANNUAL',
          '["Commercial Bakery", "Millet & Organic Snacks", "Confectionery & Sweets", "Ready-to-Eat Food Makers"]'::jsonb,
          '[{"type":"ID_PROOF","required":true}]'::jsonb,
          '[{"key":"fssai_license_number","label":"FSSAI License Number","type":"text","required":false}]'::jsonb,
          TRUE,
          5,
          TRUE
        ),
        (
          'cat_buyer_reseller',
          'Reseller / Grocery Shop',
          'Supermarkets, retail fruit & vegetable outlets, and local grocery merchants.',
          'BUYER_ANNUAL',
          '["Retail Grocery / Supermarket", "Vegetable & Fruit Retail Outlet", "Organic Specialty Store", "Online Direct Reseller", "Neighborhood Kirana Store"]'::jsonb,
          '[{"type":"ID_PROOF","required":true}]'::jsonb,
          '[{"key":"reseller_type","label":"Reseller Type","type":"select","required":false,"options":["Mandi Wholesale Commission Agent","Retail Grocery / Supermarket","Vegetable Vendor Group","Mobile Delivery Van"]}]'::jsonb,
          TRUE,
          6,
          TRUE
        ),
        (
          'cat_buyer_other',
          'Other Institutional Buyers',
          'Hostels, educational trusts, corporate canteens, NGOs, and government buyers.',
          'BUYER_ANNUAL',
          '["School & College Hostels", "Corporate Mess & Canteens", "Hospital & Healthcare Mess", "Government Procurement Agencies"]'::jsonb,
          '[{"type":"ID_PROOF","required":true}]'::jsonb,
          '[{"key":"applicant_category_sector","label":"Applicant Category / Sector","type":"text","required":false},{"key":"purpose_of_agricultural_purchase","label":"Purpose of Agricultural Purchase","type":"text","required":false}]'::jsonb,
          TRUE,
          7,
          TRUE
        )
      ON CONFLICT (id) DO NOTHING;

      -- Ensure every Buyer category has mandatory ID_PROOF JSON stored in required_documents
      UPDATE public.buyer_categories
      SET required_documents = '[{"type":"ID_PROOF","required":true}]'::jsonb
      WHERE required_documents IS NULL
         OR jsonb_typeof(required_documents) <> 'array'
         OR jsonb_array_length(required_documents) = 0;

      -- One-time seed of baseline buyer onboarding_schema if all built-in rows are still empty
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM public.buyer_categories
          WHERE id IN (
            'cat_buyer_business',
            'cat_buyer_manufacturer',
            'cat_buyer_food_processor',
            'cat_buyer_bakery',
            'cat_buyer_reseller',
            'cat_buyer_other'
          )
          AND jsonb_array_length(onboarding_schema) > 0
        ) THEN
          UPDATE public.buyer_categories SET onboarding_schema = '[{"key":"business_enterprise_name","label":"Business / Enterprise Name","type":"text","required":true}]'::jsonb WHERE id = 'cat_buyer_business';
          UPDATE public.buyer_categories SET onboarding_schema = '[{"key":"legal_company_name","label":"Legal Company Name","type":"text","required":true},{"key":"manufacturing_category","label":"Manufacturing Category","type":"select","required":false,"options":["Food & Beverage","Textiles & Cotton","Animal & Cattle Feed","Herbal & Ayurvedic Extracts","Starch & Derivatives","Bio-Energy"]}]'::jsonb WHERE id = 'cat_buyer_manufacturer';
          UPDATE public.buyer_categories SET onboarding_schema = '[{"key":"processing_unit_business_name","label":"Processing Unit / Business Name","type":"text","required":true},{"key":"fssai_license_number","label":"FSSAI License Number","type":"text","required":false}]'::jsonb WHERE id = 'cat_buyer_food_processor';
          UPDATE public.buyer_categories SET onboarding_schema = '[{"key":"bakery_food_business_name","label":"Bakery / Food Business Name","type":"text","required":true},{"key":"fssai_license_number","label":"FSSAI License Number","type":"text","required":false}]'::jsonb WHERE id = 'cat_buyer_bakery';
          UPDATE public.buyer_categories SET onboarding_schema = '[{"key":"shop_mandi_stall_name","label":"Shop / Mandi Stall Name","type":"text","required":true},{"key":"reseller_type","label":"Reseller Type","type":"select","required":false,"options":["Mandi Wholesale Commission Agent","Retail Grocery / Supermarket","Vegetable Vendor Group","Mobile Delivery Van"]}]'::jsonb WHERE id = 'cat_buyer_reseller';
          UPDATE public.buyer_categories SET onboarding_schema = '[{"key":"organization_applicant_name","label":"Organization / Applicant Name","type":"text","required":true},{"key":"applicant_category_sector","label":"Applicant Category / Sector","type":"text","required":false},{"key":"purpose_of_agricultural_purchase","label":"Purpose of Agricultural Purchase","type":"text","required":false}]'::jsonb WHERE id = 'cat_buyer_other';
        END IF;
      END $$;

      ALTER TABLE public.buyer_profiles
        ADD COLUMN IF NOT EXISTS buyer_category_id VARCHAR(64) REFERENCES public.buyer_categories(id) ON DELETE RESTRICT;

      UPDATE public.buyer_profiles bp
      SET buyer_category_id = bc.id
      FROM public.buyer_categories bc
      WHERE bp.buyer_category_id IS NULL
        AND LOWER(TRIM(bp.buyer_type)) = LOWER(TRIM(bc.name));

      CREATE INDEX IF NOT EXISTS idx_buyer_profiles_category_id ON public.buyer_profiles(buyer_category_id);

      CREATE TABLE IF NOT EXISTS public.category_requests (
        id varchar(64) PRIMARY KEY,
        user_id varchar(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        seller_profile_id varchar(64) REFERENCES public.seller_profiles(id) ON DELETE SET NULL,
        application_id varchar(64) REFERENCES public.applications(id) ON DELETE SET NULL,
        requested_name varchar(150) NOT NULL,
        description text,
        business_context jsonb NOT NULL DEFAULT '{}'::jsonb,
        status varchar(30) NOT NULL DEFAULT 'PENDING',
        resolved_category_id varchar(64) REFERENCES public.product_categories(id) ON DELETE SET NULL,
        resolved_category_name varchar(150),
        resolved_subcategory_name varchar(150),
        admin_notes text,
        resolved_by varchar(64),
        resolved_at timestamp,
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_category_requests_user_id ON public.category_requests(user_id);
      CREATE INDEX IF NOT EXISTS idx_category_requests_status ON public.category_requests(status);

      CREATE TABLE IF NOT EXISTS public.hero_banners (
        id VARCHAR(80) PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        cta_text VARCHAR(100) NOT NULL DEFAULT 'Explore Now',
        cta_category VARCHAR(120) NOT NULL DEFAULT '',
        text_color VARCHAR(30) NOT NULL DEFAULT '#FFFFFF',
        bg_image_url TEXT NOT NULL DEFAULT '',
        side_media_url TEXT NOT NULL DEFAULT '',
        side_media_type VARCHAR(20) NOT NULL DEFAULT 'image',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS public.buyer_quantity_access (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        buyer_name VARCHAR(200),
        buyer_email VARCHAR(200),
        from_category VARCHAR(120),
        from_max_kg INTEGER,
        to_category VARCHAR(120),
        requested_kg NUMERIC,
        product_id VARCHAR(120),
        product_title VARCHAR(255),
        source VARCHAR(64),
        quantity_details JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE public.buyer_quantity_access
        ADD COLUMN IF NOT EXISTS quantity_details JSONB NOT NULL DEFAULT '{}'::jsonb;

      ALTER TABLE public.buyer_categories
        ADD COLUMN IF NOT EXISTS max_kg INTEGER,
        ADD COLUMN IF NOT EXISTS quantity_limits JSONB NOT NULL DEFAULT '{}'::jsonb;

      CREATE TABLE IF NOT EXISTS public.product_views (
        id VARCHAR(64) PRIMARY KEY,
        product_id VARCHAR(64) NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
        viewer_key VARCHAR(128) NOT NULL,
        user_id VARCHAR(64) REFERENCES public.users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_product_views_product_viewer
        ON public.product_views(product_id, viewer_key);

      DROP TABLE IF EXISTS public.pending_registrations CASCADE;
    `);

    console.log('[DATABASE] Migration completed successfully in Supabase.');
    return { ok: true, message: 'All tables initialized and updated' };
  } catch (error) {
    console.error('[DATABASE ERROR] Failed to initialize tables:', error.message);
    throw error;
  }
};

if (process.argv[1]?.endsWith('initDb.js')) {
  initAllTables()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
