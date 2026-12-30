import { Platform } from 'react-native';
import { getBaseUrl } from '../config/api';

export const DEFAULT_PLATFORM_ATTRIBUTES = {
  qualityGrades: ['Grade A', 'Grade B', 'Grade C'],
  availabilityStatuses: ['Available', 'Harvest Ready', 'Seasonal', 'Out of Stock'],
  customAttributes: ['Organic Certified', 'Moisture Content (%)', 'Packaging Weight'],
};

/**
 * Baseline Seller Classifications matching Web Admin Portal (services/categoryStorage.js)
 */
export const DEFAULT_SELLER_CLASSIFICATIONS = [
  {
    id: 'CAT-SEL-01',
    name: 'Farmer & Agricultural Cultivators',
    code: 'Farmer',
    role: 'seller',
    subcategories: [
      'Paddy / Rice',
      'Banana',
      'Mango',
      'Tomato',
      'Onion',
      'Coconut',
      'Turmeric',
      'Millets',
      'Groundnut',
      'Sugarcane',
      'Spices',
      'Vegetables',
      'Flowers',
    ],
    status: 'Active',
  },
  {
    id: 'CAT-SEL-02',
    name: 'Agricultural Producer (FPO / Society)',
    code: 'Agricultural Producer',
    role: 'seller',
    subcategories: [
      'Farmer Producer Company (FPC)',
      'Registered Cooperative Society',
      'Joint Liability Group (JLG)',
      'Self Help Group (SHG)',
      'Farmer Cluster Collective',
    ],
    status: 'Active',
  },
  {
    id: 'CAT-SEL-03',
    name: 'Organic Producer',
    code: 'Organic Producer',
    role: 'seller',
    subcategories: [
      'Certified Organic Vegetables',
      'NPOP Spices',
      'Native Heritage Rice (Karuppu Kavuni, Mappillai Samba)',
      'Country Jaggery & Palm Sugar',
      'Natural Farming Produce (Uncertified)',
    ],
    status: 'Active',
  },
  {
    id: 'CAT-SEL-04',
    name: 'Raw-Material Provider',
    code: 'Raw-Material Provider',
    role: 'seller',
    subcategories: [
      'Oilseeds & Copra',
      'Raw Spices & Pepper',
      'Dry Chillies (Guntur/Sannam)',
      'Raw Cotton & Agro Fibres',
      'Sugarcane Stalks',
    ],
    status: 'Active',
  },
  {
    id: 'CAT-SEL-05',
    name: 'Ingredient Producer',
    code: 'Ingredient Producer',
    role: 'seller',
    subcategories: [
      'Wood / Cold Pressed Oils (Marachekku)',
      'Flours & Idli Mixes',
      'Spice Powders & Masalas',
      'Natural Tapioca Starch',
      'Herbal Extracts',
    ],
    status: 'Active',
  },
  {
    id: 'CAT-SEL-06',
    name: 'Manufacturer',
    code: 'Manufacturer',
    role: 'seller',
    subcategories: [
      'Food & Beverage',
      'Animal & Cattle Feed',
      'Agro-Textiles & Jute',
      'Bio-Energy & Briquettes',
      'Starch & Derivatives',
    ],
    status: 'Active',
  },
  {
    id: 'CAT-SEL-07',
    name: 'Value-Added Manufacturer',
    code: 'Value-Added Manufacturer',
    role: 'seller',
    subcategories: [
      'Millet Pasta & Noodles',
      'Traditional Pickles',
      'Banana & Tapioca Chips',
      'Fruit Jams & Concentrates',
      'Moringa & Herbal Health Mixes',
    ],
    status: 'Active',
  },
  {
    id: 'CAT-SEL-08',
    name: 'Other Agri Enterprises',
    code: 'Other',
    role: 'seller',
    subcategories: [
      'Agri Nursery & Saplings',
      'Bio-Fertilizers & Vermicompost',
      'Farm Equipment & Tools',
      'Beekeeping & Pure Honey',
    ],
    status: 'Active',
  },
];

export const DEFAULT_BUYER_CLASSIFICATIONS = [
  {
    id: 'CAT-BUY-01',
    name: 'Individual Buyer / Consumer',
    code: 'Individual',
    role: 'buyer',
    subcategories: ['Fresh Household Vegetables', 'Organic Rice & Pulses', 'Cold Pressed Oils'],
    status: 'Active',
  },
  {
    id: 'CAT-BUY-02',
    name: 'Registered Business',
    code: 'Business',
    role: 'buyer',
    subcategories: ['Hotel & Catering Supply', 'Supermarket & Retail Procurement', 'B2B Institutional Trading'],
    status: 'Active',
  },
  {
    id: 'CAT-BUY-03',
    name: 'Manufacturer Buyer',
    code: 'Manufacturer',
    role: 'buyer',
    subcategories: ['Spice Extraction & Oil Milling', 'Food Processing Units', 'Animal Feed Production'],
    status: 'Active',
  },
  {
    id: 'CAT-BUY-04',
    name: 'Agricultural Produce Reseller',
    code: 'Reseller',
    role: 'buyer',
    subcategories: ['APMC & Mandi Commission Agents', 'District Wholesale Stockists', 'Direct Farm-Gate Aggregators'],
    status: 'Active',
  },
  {
    id: 'CAT-BUY-05',
    name: 'Distributor / Wholesaler',
    code: 'Distributor / Wholesaler',
    role: 'buyer',
    subcategories: ['Regional Grain Distribution', 'Cold-Chain Produce Supply', 'State-Wide Wholesale Hubs'],
    status: 'Active',
  },
  {
    id: 'CAT-BUY-06',
    name: 'Other Buyer Organizations',
    code: 'Other',
    role: 'buyer',
    subcategories: ['NGOs & Relief Kitchens', 'University & Research Institutions'],
    status: 'Active',
  },
];

export const LEGACY_SELLER_CODES = [
  'Farmer',
  'Agricultural Producer',
  'Organic Producer',
  'Raw-Material Provider',
  'Ingredient Producer',
  'Manufacturer',
  'Value-Added Manufacturer',
  'Other',
];

const SEEDED_PRODUCT_CATEGORY_IDS = new Set([
  'cat_grains',
  'cat_millets',
  'cat_pulses',
  'cat_flours',
  'cat_spices',
  'cat_vegetables',
  'cat_fruits',
  'cat_oils',
  'cat_dairy',
  'cat_organic',
]);

const KNOWN_DOC_MAP = {
  land_proof: [
    'Patta / Chitta Document',
    'Upload your official Patta / Chitta document for farm cultivation verification.',
    'LAND_PROOF',
    true,
  ],
  patta: [
    'Patta / Chitta Document',
    'Upload your official Patta / Chitta document for farm cultivation verification.',
    'LAND_PROOF',
    true,
  ],
  fpo_certificate: [
    'FPO / Cooperative Registration Certificate',
    'Certificate of Incorporation or Society Registration proof.',
    'FPO_CERTIFICATE',
    true,
  ],
  fpo: [
    'FPO / Cooperative Registration Certificate',
    'Certificate of Incorporation or Society Registration proof.',
    'FPO_CERTIFICATE',
    true,
  ],
  organic_certificate: [
    'Organic Certification Document (NPOP / PGS-India)',
    'Upload valid NPOP scope certificate from accredited organic certification agency.',
    'ORGANIC_CERTIFICATE',
    true,
  ],
  organic: [
    'Organic Certification Document (NPOP / PGS-India)',
    'Upload valid NPOP scope certificate from accredited organic certification agency.',
    'ORGANIC_CERTIFICATE',
    true,
  ],
  id_proof: [
    'Identity Proof (Aadhaar Card / Voter ID / PAN)',
    'Government identity proof of the account owner or registered business.',
    'ID_PROOF',
    true,
  ],
  identity: [
    'Identity Proof (Aadhaar Card / Voter ID / PAN)',
    'Government identity proof of the account owner or registered business.',
    'ID_PROOF',
    true,
  ],
  bank_passbook: [
    'Bank Account Passbook / Cancelled Cheque',
    'Required for direct farm-gate payments from buyers with 0% platform commission.',
    'BANK_PASSBOOK',
    true,
  ],
  bank: [
    'Bank Account Passbook / Cancelled Cheque',
    'Required for direct farm-gate payments from buyers with 0% platform commission.',
    'BANK_PASSBOOK',
    true,
  ],
  fssai_license: [
    'FSSAI Food Safety License Certificate',
    'Mandatory state or central FSSAI registration certificate for food products.',
    'FSSAI_LICENSE',
    true,
  ],
  fssai: [
    'FSSAI Food Safety License Certificate',
    'Mandatory state or central FSSAI registration certificate for food products.',
    'FSSAI_LICENSE',
    true,
  ],
  gst_certificate: [
    'GST Registration Certificate (Form REG-06)',
    'Upload valid GST registration certificate for your business.',
    'GST_CERTIFICATE',
    true,
  ],
  gst: [
    'GST Registration Certificate (Form REG-06)',
    'Upload valid GST registration certificate for your business.',
    'GST_CERTIFICATE',
    true,
  ],
};

function inferFollowUpLabelFromQuestion(question, fieldKey = '') {
  const q = String(question || '').trim();
  const probe = `${q} ${String(fieldKey || '')}`.toLowerCase();

  if (/gstin|\bgst\s*(no|number|reg|id|\b)/.test(probe)) return 'GSTIN Number';
  if (/fssai|fassi|food\s*(safety|licen[cs]e)/.test(probe)) {
    return /cert/i.test(q) ? 'FSSAI Certificate Number' : 'FSSAI License Number';
  }
  if (/msme|udyam/.test(probe)) return 'MSME Number';
  if (/\bpan\b/.test(probe)) return 'PAN Number';
  if (/aadhaar|aadhar/.test(probe)) return 'Aadhaar Number';
  if (/npop|pgs|organic\s*(cert|licen[cs]e|reg|no\.?|number)/.test(probe)) {
    return 'Organic Certificate Number';
  }
  if (/\bcin\b|fpo\s*(reg|no\.?|number|cert)/.test(probe)) return 'Registration Number';
  if (/apeda|\biec\b|export\s*(licen[cs]e|reg|no\.?|number)/.test(probe)) {
    return 'Export License / Registration Number';
  }
  if (/\biso\b/.test(probe)) return 'ISO Certificate Number';
  if (/trade\s*licen[cs]e/.test(probe)) return 'Trade License Number';
  if (/certificat(e|ion)/.test(probe)) return 'Certificate Number';
  if (/licen[cs]e/.test(probe)) return 'License Number';
  if (/reg(istration|istered)?/.test(probe)) return 'Registration Number';
  if (/\b(no\.?|number|num|id|code|permit|tin|tan|scope)\b/i.test(q)) {
    return 'License / Registration Number';
  }
  return '';
}

function resolveComplianceFollowUp(rawField, normType, fieldKey) {
  const f = rawField || {};
  const followUpObj =
    f.followUp && typeof f.followUp === 'object' && !Array.isArray(f.followUp)
      ? f.followUp
      : null;

  const explicitKey = String(
    f.followUpKey ||
      f.follow_up_key ||
      f.followupKey ||
      f.numberKey ||
      f.subFieldKey ||
      followUpObj?.key ||
      ''
  ).trim();

  const explicitLabel = String(
    f.followUpLabel ||
      f.follow_up_label ||
      f.followupLabel ||
      f.followUpPlaceholder ||
      f.followUpPrompt ||
      f.followUpTitle ||
      f.numberLabel ||
      f.subFieldLabel ||
      followUpObj?.label ||
      (typeof f.followUp === 'string' ? f.followUp : '') ||
      ''
  ).trim();

  const hasFlag = Boolean(
    f.hasFollowUp ||
      f.requiresFollowUp ||
      f.requireFollowUp ||
      f.hasNumber ||
      f.requiresNumber ||
      f.requireNumber ||
      f.askNumber ||
      f.followUp === true ||
      followUpObj
  );

  let followUpLabel = explicitLabel;
  if (!followUpLabel && normType === 'Yes / No') {
    followUpLabel = inferFollowUpLabelFromQuestion(f.question || f.label, fieldKey);
    if (!followUpLabel && (explicitKey || hasFlag)) {
      followUpLabel = 'License / Registration Number';
    }
  }

  const followUpKey =
    explicitKey || (followUpLabel && fieldKey ? `${fieldKey}_number` : '');

  return { followUpKey, followUpLabel };
}

function sanitizeList(val) {
  if (Array.isArray(val)) return val.map((v) => String(v || '').trim()).filter(Boolean);
  if (typeof val === 'string') return val.split(',').map((v) => v.trim()).filter(Boolean);
  return [];
}

/**
 * Normalizes a category/classification item coming from Admin/backend endpoints or local defaults.
 */
export function normalizeClassificationItem(raw, defaultRole = 'seller') {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const clean = raw.trim();
    if (!clean) return null;
    return {
      id: clean,
      name: clean,
      code: clean,
      role: defaultRole,
      subcategories: [],
      requiredDocuments: [],
      complianceFields: [],
      productFields: [],
      status: 'Active',
    };
  }

  const label = String(raw.code || raw.name || raw.title || raw.label || '').trim();
  const displayName = String(raw.name || raw.title || raw.label || raw.code || '').trim();
  if (!label && !displayName) return null;

  const isInactive =
    raw.isActive === false ||
    String(raw.status || '').toLowerCase() === 'inactive' ||
    String(raw.status || '').toLowerCase() === 'disabled';

  const rawComplianceList =
    Array.isArray(raw.complianceFields) && raw.complianceFields.length > 0
      ? raw.complianceFields
      : Array.isArray(raw.onboardingSchema)
        ? raw.onboardingSchema
        : [];

  const complianceFields = rawComplianceList
    .filter((f) => f && String(f.question || f.label || '').trim())
    .map((f, idx) => {
      const tNorm = String(f.type || 'Text').trim().toLowerCase();
      const normType =
        tNorm === 'yesno' ||
        tNorm === 'yes / no' ||
        tNorm === 'yes/no' ||
        tNorm === 'yes_no' ||
        tNorm === 'boolean'
          ? 'Yes / No'
          : tNorm === 'select'
            ? 'Select'
            : 'Text';
      const fieldKey = f.key || f.id || `cmp_${idx}`;
      const { followUpKey, followUpLabel } = resolveComplianceFollowUp(
        f,
        normType,
        fieldKey
      );
      const explicitExact = Number(f.exactLength ?? f.maxLength);
      const explicitFollowUpExact = Number(f.followUpExactLength ?? f.followUpMaxLength);
      return {
        id: fieldKey,
        key: fieldKey,
        question: String(f.question || f.label || '').trim(),
        type: normType,
        required: Boolean(f.required),
        exactLength: Number.isFinite(explicitExact) && explicitExact > 0 ? Math.round(explicitExact) : null,
        followUpExactLength:
          Number.isFinite(explicitFollowUpExact) && explicitFollowUpExact > 0
            ? Math.round(explicitFollowUpExact)
            : null,
        followUpKey,
        followUpLabel,
        options: sanitizeList(f.options),
      };
    });

  const rawProductList =
    Array.isArray(raw.productFields) && raw.productFields.length > 0
      ? raw.productFields
      : Array.isArray(raw.formSchema)
        ? raw.formSchema
        : Array.isArray(raw.productSchema)
          ? raw.productSchema
          : [];

  const productFields = rawProductList
    .filter((f) => f && String(f.label || f.name || '').trim())
    .map((f, idx) => {
      const fKey = f.key || f.id || `prd_${idx}`;
      return {
        id: fKey,
        key: fKey,
        label: String(f.label || f.name || '').trim(),
        type: f.type || 'Text',
        required: Boolean(f.required),
        options: Array.isArray(f.options) ? f.options : sanitizeList(f.options),
      };
    });

  const formSchema = rawProductList
    .filter((f) => f && String(f.label || f.name || '').trim())
    .map((f, idx) => ({
      key: f.key || f.id || `prd_${idx}`,
      label: String(f.label || f.name || '').trim(),
      type: String(f.type || 'text').toLowerCase(),
      required: Boolean(f.required),
      options: Array.isArray(f.options) ? f.options : sanitizeList(f.options),
    }));

  const parsedMaxKg = Number(raw.maxKg ?? raw.max_kg);
  const maxKg = Number.isFinite(parsedMaxKg) && parsedMaxKg > 0 ? parsedMaxKg : null;
  const showOnBuyerHome =
    raw.showOnBuyerHome !== undefined
      ? Boolean(raw.showOnBuyerHome)
      : raw.show_on_buyer_home !== undefined
        ? Boolean(raw.show_on_buyer_home)
        : false;
  const imageUrl = String(raw.imageUrl || raw.image_url || '').trim();

  const sortOrderRaw = Number(raw.sortOrder ?? raw.sort_order);
  const sortOrder = Number.isFinite(sortOrderRaw) ? sortOrderRaw : 999;

  return {
    id: String(raw.id || label || displayName),
    name: displayName || label,
    code: label || displayName,
    role: String(raw.role || defaultRole).toLowerCase() === 'buyer' ? 'buyer' : 'seller',
    type: String(raw.type || raw.role || defaultRole).toUpperCase(),
    description: raw.description ? String(raw.description) : '',
    imageUrl,
    maxKg,
    showOnBuyerHome,
    sortOrder,
    subcategories: sanitizeList(raw.subcategories),
    requiredDocuments: Array.isArray(raw.requiredDocuments) ? raw.requiredDocuments : [],
    requiresBusinessName: raw.requiresBusinessName !== false && raw.requires_business_name !== false,
    complianceFields,
    productFields,
    formSchema,
    status: isInactive ? 'Inactive' : 'Active',
  };
}

function getBrowserAdminCategories() {
  // Disabled: PostgreSQL backend API is the single source of truth for categories.
  return null;
}

async function fetchJsonWithTimeout(url, headers = {}, timeoutMs = 4500) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller ? controller.signal : undefined,
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function extractCategoriesPayload(json, role = 'seller') {
  if (!json) return null;
  if (role === 'seller' && Array.isArray(json.sellerCategories)) return json.sellerCategories;
  if (role === 'buyer' && Array.isArray(json.buyerCategories)) return json.buyerCategories;
  if (role === 'seller' && Array.isArray(json.data?.sellerCategories)) {
    return json.data.sellerCategories;
  }
  if (role === 'buyer' && Array.isArray(json.data?.buyerCategories)) {
    return json.data.buyerCategories;
  }
  if (Array.isArray(json.classifications)) return json.classifications;
  if (Array.isArray(json.data?.classifications)) return json.data.classifications;
  if (Array.isArray(json.categories)) return json.categories;
  if (Array.isArray(json.data?.categories)) return json.data.categories;
  if (Array.isArray(json.data)) return json.data;
  if (Array.isArray(json)) return json;
  return null;
}

function getWebAdminBaseUrls() {
  const urls = [];
  const add = (val) => {
    const clean = String(val || '').trim().replace(/\/+$/, '');
    if (clean && !urls.includes(clean)) urls.push(clean);
  };

  if (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_WEB_URL) {
    add(process.env.EXPO_PUBLIC_WEB_URL);
  }

  const backendBase = getBaseUrl();
  if (backendBase) {
    // Derive companion Next.js Admin server (:3000) on the same LAN host as backend (:5000)
    const derivedWeb = backendBase.replace(/:(\d+)$/, ':3000');
    if (derivedWeb !== backendBase) add(derivedWeb);
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    add(window.location.origin);
  }

  add('http://localhost:3000');
  return urls;
}

export async function getCachedClassifications(role = 'seller') {
  const cleanRole = role === 'buyer' ? 'buyer' : 'seller';
  return (cleanRole === 'buyer' ? DEFAULT_BUYER_CLASSIFICATIONS : DEFAULT_SELLER_CLASSIFICATIONS).filter(
    (c) => c.status !== 'Inactive'
  );
}

async function saveCachedClassifications() {
  // Intentionally disabled: PostgreSQL backend API is the single source of truth.
  return;
}

export async function getCachedAttributes() {
  return DEFAULT_PLATFORM_ATTRIBUTES;
}

export async function fetchPlatformAttributes({ token } = {}) {
  const baseUrl = getBaseUrl();
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const json = await fetchJsonWithTimeout(`${baseUrl}/api/v1/attributes`, headers);
  const data = json?.data || json;
  if (json?.success && data) {
    const normalized = {
      qualityGrades: Array.isArray(data.qualityGrades)
        ? data.qualityGrades
        : DEFAULT_PLATFORM_ATTRIBUTES.qualityGrades,
      availabilityStatuses: Array.isArray(data.availabilityStatuses)
        ? data.availabilityStatuses
        : DEFAULT_PLATFORM_ATTRIBUTES.availabilityStatuses,
      customAttributes: Array.isArray(data.customAttributes)
        ? data.customAttributes
        : DEFAULT_PLATFORM_ATTRIBUTES.customAttributes,
    };
    return { success: true, ...normalized };
  }

  return { success: true, fromCache: true, ...DEFAULT_PLATFORM_ATTRIBUTES };
}

export async function fetchPlatformContent({ token } = {}) {
  const baseUrl = getBaseUrl();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const json = await fetchJsonWithTimeout(`${baseUrl}/api/v1/content`, headers);
  const list = Array.isArray(json?.data) ? json.data : Array.isArray(json?.announcements) ? json.announcements : [];
  return list.filter((a) => !a.status || String(a.status).toLowerCase() === 'active');
}

export async function fetchPlatformSettings({ token } = {}) {
  const baseUrl = getBaseUrl();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const json = await fetchJsonWithTimeout(`${baseUrl}/api/v1/settings`, headers);
  return json?.data || json?.settings || null;
}

/**
 * Fetches live Admin-managed classifications strictly from the shared Express PostgreSQL API
 * (/api/v1/categories, /api/v1/classifications) with Web proxy and AsyncStorage offline cache fallback.
 */
export async function fetchLiveClassifications({ role = 'seller', token } = {}) {
  const cleanRole = role === 'buyer' ? 'buyer' : 'seller';
  const fallbackList =
    cleanRole === 'buyer' ? DEFAULT_BUYER_CLASSIFICATIONS : DEFAULT_SELLER_CLASSIFICATIONS;

  const baseUrl = getBaseUrl();
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // 1. Primary: Shared Express + Supabase PostgreSQL endpoints
  const backendEndpoints =
    cleanRole === 'buyer'
      ? [`/api/v1/categories?role=buyer`, `/api/v1/classifications?role=buyer`]
      : [
          `/api/v1/categories?role=${cleanRole}`,
          `/api/v1/classifications?role=${cleanRole}`,
          `/api/v1/seller/products/categories`,
        ];

  for (const path of backendEndpoints) {
    const json = await fetchJsonWithTimeout(`${baseUrl}${path}`, headers);
    const rawList = extractCategoriesPayload(json, cleanRole);
    if (Array.isArray(rawList)) {
      const normalized = rawList
        .map((item) => normalizeClassificationItem(item, cleanRole))
        .filter((item) => item && item.role === cleanRole)
        .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

      if (normalized.length > 0) {
        await saveCachedClassifications(cleanRole, normalized);
        const activeCategories = normalized.filter((c) => c.status !== 'Inactive');
        return {
          success: true,
          source: 'backend-classifications',
          allCategories: normalized,
          activeCategories,
          activeNames: Array.from(new Set(activeCategories.map((c) => c.code || c.name))),
        };
      }
    }
  }

  // 2. Companion Web Admin Panel server store (/api/classifications) if reachable
  const webBases = getWebAdminBaseUrls();
  for (const webBase of webBases) {
    const json = await fetchJsonWithTimeout(
      `${webBase}/api/classifications?role=${cleanRole}`,
      headers
    );
    const rawList = extractCategoriesPayload(json, cleanRole);
    if (json?.success && Array.isArray(rawList) && rawList.length > 0) {
      const normalized = rawList
        .map((item) => normalizeClassificationItem(item, cleanRole))
        .filter((item) => item && item.role === cleanRole)
        .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

      await saveCachedClassifications(cleanRole, normalized);
      const activeCategories = normalized.filter((c) => c.status !== 'Inactive');
      return {
        success: true,
        source: 'admin-panel',
        allCategories: normalized,
        activeCategories,
        activeNames: Array.from(new Set(activeCategories.map((c) => c.code || c.name))),
      };
    }
  }

  // 3. Shared baseline fallback (only when backend is completely unreachable)
  const activeCategories = fallbackList.filter((c) => c.status !== 'Inactive');
  return {
    success: true,
    fromCache: true,
    source: 'default',
    allCategories: fallbackList,
    activeCategories,
    activeNames: Array.from(new Set(activeCategories.map((c) => c.code || c.name))),
  };
}

/**
 * Finds a category metadata object by code, name, or id.
 */
export function findClassificationObject(key, categories = DEFAULT_SELLER_CLASSIFICATIONS) {
  const norm = String(key || '').trim().toLowerCase();
  if (!norm) return null;
  return (
    categories.find((c) => String(c.id || '').trim().toLowerCase() === norm) ||
    categories.find((c) => String(c.name || '').trim().toLowerCase() === norm) ||
    categories.find((c) => String(c.code || '').trim().toLowerCase() === norm) ||
    null
  );
}

/**
 * Extracts dynamic compliance questions attached by Admin to any selected categories.
 */
export function getSelectedComplianceQuestions(
  selectedTypes = [],
  categories = DEFAULT_SELLER_CLASSIFICATIONS
) {
  const seen = new Set();
  const questions = [];

  for (const typeKey of selectedTypes) {
    const cat = findClassificationObject(typeKey, categories);
    if (!cat || !Array.isArray(cat.complianceFields)) continue;
    for (const field of cat.complianceFields) {
      const qKey = String(field.question || '').trim().toLowerCase();
      if (!qKey || seen.has(qKey)) continue;
      seen.add(qKey);
      const { followUpKey, followUpLabel } = resolveComplianceFollowUp(
        field,
        field.type,
        field.key || field.id
      );
      questions.push({
        ...field,
        followUpKey,
        followUpLabel,
        categoryName: cat.code || cat.name,
        answerKey: `admin_${String(field.id || qKey).replace(/[^a-z0-9_]/gi, '_')}`,
      });
    }
  }

  return questions;
}

function mapAdminDocEntry(docEntry) {
  if (!docEntry) return null;
  if (Array.isArray(docEntry)) return docEntry;

  const rawTitle =
    typeof docEntry === 'string'
      ? docEntry.trim()
      : String(docEntry.title || docEntry.name || docEntry.label || '').trim();
  const rawCode =
    typeof docEntry === 'object'
      ? String(docEntry.type || docEntry.documentType || docEntry.code || '').trim().toUpperCase()
      : '';
  if (!rawTitle && !rawCode) return null;

  const probe = (rawCode || rawTitle).toLowerCase();
  for (const [hint, meta] of Object.entries(KNOWN_DOC_MAP)) {
    if (probe.includes(hint.replace('_', ' ')) || probe === hint) {
      const isRawCodeTitle =
        !rawTitle ||
        rawTitle.toUpperCase() === meta[2] ||
        rawTitle.toLowerCase() === hint ||
        /^[A-Z0-9_]+$/.test(rawTitle);
      return [
        isRawCodeTitle ? meta[0] : rawTitle,
        (typeof docEntry === 'object' && docEntry.description) || meta[1],
        meta[2],
        typeof docEntry === 'object' && docEntry.required !== undefined ? Boolean(docEntry.required) : meta[3],
      ];
    }
  }

  const normalizedCode =
    rawCode ||
    rawTitle
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) ||
    'CUSTOM_DOCUMENT';

  const readableTitle =
    rawTitle ||
    normalizedCode
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

  return [
    readableTitle,
    (typeof docEntry === 'object' && docEntry.description) ||
      `Upload valid ${readableTitle} for verification.`,
    normalizedCode,
    typeof docEntry === 'object' && docEntry.required !== undefined ? Boolean(docEntry.required) : true,
  ];
}

/**
 * Resolves deduplicated required verification documents across all selected Seller Classifications,
 * matching Web onboarding rules plus any Admin-configured requiredDocuments & compliance triggers.
 */
export function resolveSellerVerificationDocuments({
  sellerTypes = [],
  categories = DEFAULT_SELLER_CLASSIFICATIONS,
  answers = {},
  sellerData = {},
  isOtherStage2Flow = false,
} = {}) {
  const isOtherToken = (value) => {
    const raw = String(value || '').trim().toLowerCase();
    if (raw === 'other') return true;
    const cat = findClassificationObject(value, categories);
    return (
      String(cat?.code || '').trim().toLowerCase() === 'other' ||
      String(cat?.name || '').trim().toLowerCase() === 'other'
    );
  };

  // When no seller category is selected yet, or only "Other" is selected,
  // do NOT require any documents or show the Documents step until Admin configures them.
  if (!Array.isArray(sellerTypes) || sellerTypes.length === 0) {
    return [];
  }
  const isOnlyOtherSeller = sellerTypes.every((t) => isOtherToken(t));
  if (isOnlyOtherSeller) {
    return [];
  }

  const docsMap = new Map();
  const addDoc = (docTuple) => {
    if (!docTuple) return;
    const key = docTuple[2] || docTuple[0];
    if (!docsMap.has(key)) {
      docsMap.set(key, docTuple);
    }
  };

  // Match web `app/onboarding/page.js`: when a category defines `requiredDocuments`
  // from Admin/PostgreSQL, render ONLY those exact documents (no extra fallback ID/Bank docs).
  const legacyTypes = [];
  for (const typeKey of sellerTypes) {
    if (isOtherToken(typeKey)) continue;
    const cat = findClassificationObject(typeKey, categories);
    if (cat && Array.isArray(cat.requiredDocuments)) {
      for (const rawDoc of cat.requiredDocuments) {
        addDoc(mapAdminDocEntry(rawDoc));
      }
    } else {
      legacyTypes.push(typeKey);
    }
  }

  // Fallback only for offline/legacy categories that do not define `requiredDocuments`
  if (legacyTypes.length > 0) {
    const hasLegacyRole = (target) => {
      const tNorm = target.toLowerCase();
      return legacyTypes.some((s) => {
        const cat = findClassificationObject(s, categories);
        return (
          s.toLowerCase() === tNorm ||
          (cat?.code && cat.code.toLowerCase() === tNorm) ||
          (cat?.name && cat.name.toLowerCase() === tNorm)
        );
      });
    };

    if (hasLegacyRole('Farmer')) addDoc(KNOWN_DOC_MAP.land_proof);
    if (hasLegacyRole('Organic Producer')) addDoc(KNOWN_DOC_MAP.organic_certificate);
    if (hasLegacyRole('Agricultural Producer')) addDoc(KNOWN_DOC_MAP.fpo_certificate);

    const hasFssaiAnswer =
      answers.ingHasFssai === 'Yes' ||
      sellerData.ingHasFssai === 'Yes' ||
      Object.entries(answers).some(
        ([k, v]) => k.startsWith('admin_') && v === 'Yes' && k.toLowerCase().includes('fssai')
      );
    if (
      hasLegacyRole('Manufacturer') ||
      hasLegacyRole('Value-Added Manufacturer') ||
      (hasLegacyRole('Ingredient Producer') && hasFssaiAnswer)
    ) {
      addDoc(KNOWN_DOC_MAP.fssai_license);
    }

    const hasGstAnswer =
      answers.fpoIsGst === 'Yes' ||
      sellerData.fpoIsGst === 'Yes' ||
      Object.entries(answers).some(
        ([k, v]) => k.startsWith('admin_') && v === 'Yes' && k.toLowerCase().includes('gst')
      );
    if (hasLegacyRole('Raw-Material Provider') || hasLegacyRole('Ingredient Producer') || hasLegacyRole('Manufacturer') || (hasLegacyRole('Agricultural Producer') && hasGstAnswer)) {
      addDoc(KNOWN_DOC_MAP.gst_certificate);
    }
  }

  // Fallback ID_PROOF only when an offline/legacy category has NO Admin requiredDocuments schema
  // (never force ID_PROOF when Admin explicitly configured requiredDocuments, including []).
  if (legacyTypes.length > 0 && !isOnlyOtherSeller && !isOtherStage2Flow && !docsMap.has('ID_PROOF')) {
    addDoc(KNOWN_DOC_MAP.id_proof);
  }

  return Array.from(docsMap.values());
}

const READABLE_DOC_LABELS = {
  ID_PROOF: 'ID Proof (Aadhaar / Govt ID)',
  LAND_PROOF: 'Land Proof (Patta / Chitta)',
  ORGANIC_CERTIFICATE: 'Organic Certificate (NPOP / PGS-India)',
  FPO_CERTIFICATE: 'FPO / Cooperative Registration Certificate',
  GST_CERTIFICATE: 'GST Registration Certificate (Form REG-06)',
  FSSAI_LICENSE: 'FSSAI Food Safety License',
  BANK_PASSBOOK: 'Bank Passbook / Cancelled Cheque',
  TRADE_LICENSE: 'Trade License',
};

export function formatDocumentTypeLabel(docCodeOrItem) {
  if (!docCodeOrItem) return 'Required Document';
  if (typeof docCodeOrItem === 'object') {
    const explicit = String(
      docCodeOrItem.title || docCodeOrItem.label || docCodeOrItem.name || ''
    ).trim();
    if (explicit && !/^[A-Z0-9_]+$/.test(explicit)) return explicit;
    const rawCode = String(
      docCodeOrItem.type || docCodeOrItem.documentType || docCodeOrItem.code || explicit
    )
      .trim()
      .toUpperCase();
    if (READABLE_DOC_LABELS[rawCode]) return READABLE_DOC_LABELS[rawCode];
    return rawCode
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase()) || 'Required Document';
  }
  const str = String(docCodeOrItem).trim();
  const upper = str.toUpperCase();
  if (READABLE_DOC_LABELS[upper]) return READABLE_DOC_LABELS[upper];
  if (/^[A-Z0-9_]+$/.test(str)) {
    return str
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return str;
}

/**
 * Shared client-side exact-length & format rule resolver matching backend seller.controller.js
 */
export function resolveComplianceFieldRule(field, isFollowUp = false) {
  const f = field || {};
  const label = isFollowUp
    ? String(f.followUpLabel || f.question || f.label || '')
    : String(f.question || f.label || '');
  const key = isFollowUp ? String(f.followUpKey || '') : String(f.key || f.id || '');
  const combined = `${label} ${key}`.toLowerCase();

  const explicit = Number(
    isFollowUp
      ? f.followUpExactLength ?? f.exactLength ?? f.maxLength
      : f.exactLength ?? f.maxLength
  );
  const isGst = /\bgst(in)?\b/.test(combined) || combined.includes('gstin');
  const isFssai = combined.includes('fssai');
  const isPan = /\bpan\b/.test(combined) || combined.includes('pan_number');
  const isAadhaar = combined.includes('aadhaar') || combined.includes('aadhar');
  const isPin = /\bpin(\s*code)?\b/.test(combined) || combined.includes('pincode');
  const isPhone = combined.includes('mobile') || combined.includes('phone');

  let exactLength = Number.isFinite(explicit) && explicit > 0 ? Math.round(explicit) : null;
  if (!exactLength) {
    if (isGst) exactLength = 15;
    else if (isFssai) exactLength = 14;
    else if (isPan) exactLength = 10;
    else if (isAadhaar) exactLength = 12;
    else if (isPin) exactLength = 6;
    else if (isPhone) exactLength = 10;
  }

  const fType = String(f.type || '').toLowerCase();
  const mode =
    fType === 'number' || isFssai || isAadhaar || isPin || isPhone
      ? 'digits'
      : isGst || isPan
        ? 'alnum_upper'
        : 'text';

  return {
    exactLength,
    mode,
    unitLabel: mode === 'digits' ? 'digits' : 'characters',
    keyboardType: mode === 'digits' ? 'number-pad' : 'default',
  };
}

export function sanitizeComplianceValue(rawValue, rule) {
  let val = String(rawValue ?? '');
  if (rule?.mode === 'digits') {
    val = val.replace(/\D/g, '');
  } else if (rule?.mode === 'alnum_upper') {
    val = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  if (rule?.exactLength && val.length > rule.exactLength) {
    val = val.slice(0, rule.exactLength);
  }
  return val;
}

/**
 * Resolves deduplicated verification documents for the selected Buyer Classification,
 * matching Web onboarding rules (Admin `requiredDocuments`, never requiring GST_CERTIFICATE).
 */
export function resolveBuyerVerificationDocuments({
  buyerType = '',
  categories = DEFAULT_BUYER_CLASSIFICATIONS,
} = {}) {
  const cat = findClassificationObject(buyerType, categories);
  if (!cat || !Array.isArray(cat.requiredDocuments)) {
    return [];
  }

  const docsMap = new Map();
  for (const rawDoc of cat.requiredDocuments) {
    const tuple = mapAdminDocEntry(rawDoc);
    if (!tuple) continue;
    const key = tuple[2] || tuple[0];
    if (!docsMap.has(key)) {
      docsMap.set(key, tuple);
    } else {
      const prev = docsMap.get(key);
      if (tuple[3] && !prev[3]) {
        docsMap.set(key, [prev[0], prev[1], prev[2], true]);
      }
    }
  }
  return Array.from(docsMap.values());
}

