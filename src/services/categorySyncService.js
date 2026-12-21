import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBaseUrl } from '../config/api';

const ATTR_CACHE_KEY = '@ulavan_platform_attributes_v1';
const CAT_CACHE_PREFIX = '@ulavan_categories_v1_';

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
      return {
        id: fieldKey,
        key: fieldKey,
        question: String(f.question || f.label || '').trim(),
        type: normType,
        required: Boolean(f.required),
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

function getBrowserAdminCategories(role = 'seller') {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const key =
      role === 'buyer' ? 'ulavan_admin_buyer_categories' : 'ulavan_admin_seller_categories';
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.map((item) => normalizeClassificationItem(item, role)).filter(Boolean);
  } catch {
    return null;
  }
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
  try {
    const raw = await AsyncStorage.getItem(`${CAT_CACHE_PREFIX}${cleanRole}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((c) => c && c.status !== 'Inactive');
      }
    }
  } catch {
    // ignore storage read failure
  }
  return (cleanRole === 'buyer' ? DEFAULT_BUYER_CLASSIFICATIONS : DEFAULT_SELLER_CLASSIFICATIONS).filter(
    (c) => c.status !== 'Inactive'
  );
}

async function saveCachedClassifications(role, list) {
  try {
    const cleanRole = role === 'buyer' ? 'buyer' : 'seller';
    if (Array.isArray(list) && list.length > 0) {
      await AsyncStorage.setItem(`${CAT_CACHE_PREFIX}${cleanRole}`, JSON.stringify(list));
    }
  } catch {
    // ignore storage write failure
  }
}

export async function getCachedAttributes() {
  try {
    const raw = await AsyncStorage.getItem(ATTR_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          qualityGrades: Array.isArray(parsed.qualityGrades)
            ? parsed.qualityGrades
            : DEFAULT_PLATFORM_ATTRIBUTES.qualityGrades,
          availabilityStatuses: Array.isArray(parsed.availabilityStatuses)
            ? parsed.availabilityStatuses
            : DEFAULT_PLATFORM_ATTRIBUTES.availabilityStatuses,
          customAttributes: Array.isArray(parsed.customAttributes)
            ? parsed.customAttributes
            : DEFAULT_PLATFORM_ATTRIBUTES.customAttributes,
        };
      }
    }
  } catch {
    // ignore
  }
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
    try {
      await AsyncStorage.setItem(ATTR_CACHE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore
    }
    return { success: true, ...normalized };
  }

  const cached = await getCachedAttributes();
  return { success: true, fromCache: true, ...cached };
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

  // 3. On Expo Web, read directly from Admin localStorage in browser
  const browserCats = getBrowserAdminCategories(cleanRole);
  if (browserCats && browserCats.length > 0) {
    const activeCategories = browserCats.filter((c) => c.status !== 'Inactive');
    return {
      success: true,
      source: 'admin-panel',
      allCategories: browserCats,
      activeCategories,
      activeNames: Array.from(new Set(activeCategories.map((c) => c.code || c.name))),
    };
  }

  // 4. AsyncStorage offline cache fallback before baseline defaults
  try {
    const raw = await AsyncStorage.getItem(`${CAT_CACHE_PREFIX}${cleanRole}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const activeCategories = parsed.filter((c) => c && c.status !== 'Inactive');
        return {
          success: true,
          fromCache: true,
          source: 'async-storage-cache',
          allCategories: parsed,
          activeCategories,
          activeNames: Array.from(new Set(activeCategories.map((c) => c.code || c.name))),
        };
      }
    }
  } catch {
    // ignore cache failure
  }

  // 5. Shared baseline fallback (when offline & uncached)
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
} = {}) {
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

    if (hasLegacyRole('Other')) {
      addDoc([
        'PAN Card / Government Identity Proof',
        'Upload valid Business or Proprietor PAN Card proof.',
        'ID_PROOF',
        true,
      ]);
    }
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
      answers.otherIsGst === 'Yes' ||
      answers.fpoIsGst === 'Yes' ||
      sellerData.otherIsGst === 'Yes' ||
      sellerData.fpoIsGst === 'Yes' ||
      Object.entries(answers).some(
        ([k, v]) => k.startsWith('admin_') && v === 'Yes' && k.toLowerCase().includes('gst')
      );
    if (hasLegacyRole('Raw-Material Provider') || hasLegacyRole('Ingredient Producer') || hasLegacyRole('Manufacturer') || hasLegacyRole('Other') || (hasLegacyRole('Agricultural Producer') && hasGstAnswer)) {
      addDoc(KNOWN_DOC_MAP.gst_certificate);
    }
  }

  // Match web `app/onboarding/page.js` line 1144: ID_PROOF is always mandatory for Sellers
  const hasOtherSellerRole = sellerTypes.some((s) => {
    const cat = findClassificationObject(s, categories);
    return (
      String(s || '').trim().toLowerCase() === 'other' ||
      String(cat?.code || '').trim().toLowerCase() === 'other' ||
      String(cat?.name || '').trim().toLowerCase() === 'other'
    );
  });
  if (!docsMap.has('ID_PROOF')) {
    addDoc(
      hasOtherSellerRole
        ? [
            'PAN Card / Government Identity Proof',
            'Upload valid Business or Proprietor PAN Card proof.',
            'ID_PROOF',
            true,
          ]
        : KNOWN_DOC_MAP.id_proof
    );
  }

  return Array.from(docsMap.values());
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
    if (tuple[2] === 'GST_CERTIFICATE') continue;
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

