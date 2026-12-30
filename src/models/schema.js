import {
  pgTable,
  varchar,
  text,
  boolean,
  timestamp,
  numeric,
  jsonb,
  integer,
  customType,
} from 'drizzle-orm/pg-core';

/**
 * Custom Drizzle type for PostgreSQL varchar array: varchar(120)[]
 */
export const varcharArray = customType({
  dataType() {
    return 'varchar(120)[]';
  },
});

/**
 * 1. Users Table
 * Tracks authentication, verification, and independent dual-role onboarding status (Seller & Buyer).
 */
export const users = pgTable('users', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  mobile: varchar('mobile', { length: 15 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  isVerified: boolean('is_verified').default(false).notNull(),
  role: varchar('role', { length: 30 }).default('USER').notNull(),

  // Independent Dual-Role Onboarding & Payment Flags
  sellerOnboarded: boolean('seller_onboarded').default(false).notNull(),
  buyerOnboarded: boolean('buyer_onboarded').default(false).notNull(),
  sellerPaid: boolean('seller_paid').default(false).notNull(),
  buyerPaid: boolean('buyer_paid').default(false).notNull(),

  // Mobile OTP Verification Flag
  phoneVerified: boolean('phone_verified').default(false).notNull(),

  // Real-time online presence timestamp (online if within last 60s)
  lastSeenAt: timestamp('last_seen_at'),

  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 2. Documents Table
 * Metadata for documents stored in Supabase Storage public bucket 'user_documents'.
 */
export const documents = pgTable('documents', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 }).references(() => users.id).notNull(),
  sellerProfileId: varchar('seller_profile_id', { length: 64 }).references(() => sellerProfiles.id, { onDelete: 'set null' }),
  documentType: varchar('document_type', { length: 50 }).notNull(),
  fileName: varchar('file_name', { length: 255 }).notNull(),
  fileUrl: text('file_url').notNull(),
  storagePath: text('storage_path').notNull(),
  fileSize: numeric('file_size').notNull(),
  mimeType: varchar('mime_type', { length: 50 }).notNull(),
  status: varchar('status', { length: 30 }).default('UPLOADED').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 3. Buyer Profiles Table (Clean Unified Schema)
 * Supports all 7 dynamic buyer classifications with common queryable columns
 * and full category attributes in 'category_details' (JSONB).
 */
export const buyerProfiles = pgTable('buyer_profiles', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 }).references(() => users.id).unique().notNull(),
  buyerCategoryId: varchar('buyer_category_id', { length: 64 }).references(() => buyerCategories.id, { onDelete: 'restrict' }),
  buyerType: varchar('buyer_type', { length: 255 }).notNull(),

  // Unified Identity & Brand
  businessName: varchar('business_name', { length: 150 }),

  // Geographic Location
  state: varchar('state', { length: 100 }),
  district: varchar('district', { length: 100 }).notNull(),
  pinCode: varchar('pin_code', { length: 20 }),
  address: text('address'),

  // Compliance
  aadhaarNumber: varchar('aadhaar_number', { length: 20 }),

  // Dynamic Full-Fidelity Category Attributes
  categoryDetails: jsonb('category_details').default({}).notNull(),

  // Buyer Access Entitlements (BRD 10.3 & 10.4)
  sellerSlotsLimit: integer('seller_slots_limit').default(10).notNull(),
  planExpiresAt: timestamp('plan_expires_at'),

  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 4. Seller Profiles Table (Clean Unified Schema)
 * Supports all 8 seller classifications with common queryable columns
 * and full category attributes in 'category_details' (JSONB).
 */
export const sellerProfiles = pgTable('seller_profiles', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).unique().notNull(),

  // Stores array of authoritative reference IDs from seller_categories (e.g. ['CAT-SEL-01', 'CAT-SEL-02'])
  sellerType: varcharArray('seller_type').notNull(),

  // Unified Identity & Brand
  businessName: varchar('business_name', { length: 150 }),

  // Common Operating Location
  state: varchar('state', { length: 100 }),
  district: varchar('district', { length: 100 }),
  pinCode: varchar('pin_code', { length: 20 }),
  farmAddress: text('farm_address'),

  // Compliance & Identity
  aadhaarNumber: varchar('aadhaar_number', { length: 20 }),

  // Dynamic Full-Fidelity Category Attributes
  categoryDetails: jsonb('category_details').default({}).notNull(),

  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 5. Applications Table
 * Records submitted onboarding applications with full profile audit snapshot.
 */
export const applications = pgTable('applications', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 }).references(() => users.id).notNull(),
  role: varchar('role', { length: 30 }).notNull(),
  subType: varchar('sub_type', { length: 255 }).notNull(),
  profilePayload: jsonb('profile_payload').default({}),
  documents: jsonb('documents'),
  overallStatus: varchar('overall_status', { length: 30 }).default('PENDING_REVIEW').notNull(),
  adminComments: text('admin_comments'),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 6. Payments Table
 * Records onboarding payments and membership fees.
 */
export const payments = pgTable('payments', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 }).references(() => users.id).notNull(),
  orderId: varchar('order_id', { length: 100 }).unique(),
  transactionId: varchar('transaction_id', { length: 100 }).unique(),
  amount: numeric('amount', { precision: 10, scale: 2 }).default('365.00').notNull(),
  amountPaise: integer('amount_paise'),
  currency: varchar('currency', { length: 10 }).default('INR').notNull(),
  role: varchar('role', { length: 30 }).default('SELLER').notNull(),
  paymentMethod: varchar('payment_method', { length: 50 }).default('UPI').notNull(),
  plan: varchar('plan', { length: 255 }).notNull(),
  planId: varchar('plan_id', { length: 50 }).default('SELLER_ANNUAL'),
  metadata: jsonb('metadata').default({}),
  signature: text('signature'),
  status: varchar('status', { length: 30 }).default('CREATED').notNull(),
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 7. OTP Verifications Table
 * Tracks email verification OTPs, SHA-256 hashes, expiration, and rate-limiting attempts.
 */
export const otpVerifications = pgTable('otp_verifications', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  otpHash: varchar('otp_hash', { length: 255 }).notNull(),
  otpType: varchar('otp_type', { length: 50 }).default('EMAIL_VERIFICATION').notNull(),
  resendAttempts: integer('resend_attempts').default(0).notNull(),
  lastResentAt: timestamp('last_resent_at').defaultNow().notNull(),
  verificationAttempts: integer('verification_attempts').default(0).notNull(),
  lastAttemptAt: timestamp('last_attempt_at'),
  status: varchar('status', { length: 30 }).default('PENDING').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 8. Membership Plans Table
 * Stores authoritative subscription and membership pricing tiers dynamically in Supabase PostgreSQL.
 */
export const membershipPlans = pgTable('membership_plans', {
  id: varchar('id', { length: 50 }).primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  role: varchar('role', { length: 30 }).default('SELLER').notNull(),
  priceInPaise: integer('price_in_paise').notNull(),
  currency: varchar('currency', { length: 10 }).default('INR').notNull(),
  durationDays: integer('duration_days').default(365).notNull(),
  sellerSlots: integer('seller_slots'),
  description: text('description'),
  features: jsonb('features').default([]).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 9. Product Categories Table (Unified Master Category Schema)
 * Stores Admin-managed categories, subcategories, pricing plan link,
 * onboarding required documents, onboarding compliance fields, and dynamic Add-Product form fields.
 */
export const productCategories = pgTable('product_categories', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  description: text('description'),
  // Links this category to a membership_plans row for Razorpay pricing
  planId: varchar('plan_id', { length: 50 }).references(() => membershipPlans.id, {
    onDelete: 'restrict',
    onUpdate: 'cascade',
  }).default('SELLER_ANNUAL').notNull(),
  // List of subcategory strings managed by Admin (e.g. ["Paddy / Rice", "Millets"])
  subcategories: jsonb('subcategories').default([]).notNull(),
  // Document types required during Seller Onboarding when this category is selected
  requiredDocuments: jsonb('required_documents').default([]).notNull(),
  // Dynamic form field definitions rendered in Add Product Step 2
  formSchema: jsonb('form_schema').default([]).notNull(),
  // Dynamic compliance/onboarding field definitions rendered in Seller Onboarding
  onboardingSchema: jsonb('onboarding_schema').default([]).notNull(),
  // Controls display order in Onboarding, Add Product, and Buyer filters
  sortOrder: integer('sort_order').default(0).notNull(),
  imageUrl: text('image_url').default('').notNull(),
  showOnBuyerHome: boolean('show_on_buyer_home').default(false).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 10. Buyer Categories Table (BRD 5.6 Dynamic Buyer Classifications)
 * Stores Admin-managed Buyer classifications, sourcing subcategories, optional docs,
 * and dynamic Buyer onboarding questions.
 */
export const buyerCategories = pgTable('buyer_categories', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  description: text('description'),
  planId: varchar('plan_id', { length: 50 }).references(() => membershipPlans.id, {
    onDelete: 'restrict',
    onUpdate: 'cascade',
  }).default('BUYER_ANNUAL').notNull(),
  subcategories: jsonb('subcategories').default([]).notNull(),
  requiredDocuments: jsonb('required_documents').default([]).notNull(),
  onboardingSchema: jsonb('onboarding_schema').default([]).notNull(),
  requiresBusinessName: boolean('requires_business_name').default(true).notNull(),
  maxKg: integer('max_kg'),
  quantityLimits: jsonb('quantity_limits').default({}).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 11. Seller Category Access Table
 * Tracks which categories each seller has paid for / unlocked,
 * supporting per-category unlocking, expiry, and renewal.
 */
export const sellerCategoryAccess = pgTable('seller_category_access', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  categoryId: varchar('category_id', { length: 64 }).references(() => productCategories.id, { onDelete: 'restrict' }).notNull(),
  // Links back to the payment record that unlocked this category
  paymentId: varchar('payment_id', { length: 64 }).references(() => payments.id, { onDelete: 'set null' }),
  status: varchar('status', { length: 30 }).default('ACTIVE').notNull(),
  unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
// --- edited end here 


/**
 * 10. Products Table
 * Full agricultural product listings created by verified Sellers.
 * Supports complete lifecycle (Draft, Submitted, Under Review, Approved, Published, etc.),
 * multi-image gallery with primary selection, origin, MOQ, processing, dynamic attributes & certifications.
 */
export const products = pgTable('products', {
  id: varchar('id', { length: 64 }).primaryKey(),
  sellerId: varchar('seller_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  // edit start
    // Foreign key to product_categories.id so renaming a category never breaks existing products
  categoryId: varchar('category_id', { length: 64 }).references(() => productCategories.id, { onDelete: 'restrict' }),
  // Stores key-value answers for Admin-defined dynamic fields from category.form_schema
  dynamicFields: jsonb('dynamic_fields').default({}).notNull(),
  // edit end here 
  category: varchar('category', { length: 100 }).notNull(),
  subcategory: varchar('subcategory', { length: 100 }),
  productType: varchar('product_type', { length: 100 }),
  description: text('description').notNull(),
  status: varchar('status', { length: 30 }).default('DRAFT').notNull(),

  // Section 3: Origin and Location Snapshot
  originLocation: jsonb('origin_location').default({}).notNull(),

  // Section 4: Minimum Order Quantity & Availability
  moq: jsonb('moq').default({}).notNull(),

  // Section 5: Packaging details
  processing: jsonb('processing').default({}).notNull(),

  // Section 6: Specifications
  specifications: jsonb('specifications').default([]).notNull(),

  // Section 2: Product Images Gallery
  images: jsonb('images').default([]).notNull(),

  // Section 7: Certifications & Compliance Documents
  certifications: jsonb('certifications').default([]).notNull(),

  // Admin Review & Approval
  adminComments: text('admin_comments'),
  reviewedAt: timestamp('reviewed_at'),
  viewsCount: integer('views_count').default(0).notNull(),

  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 11. Admin Users Table
 * Dedicated administrative credentials and access control (isolated from marketplace users).
 * Streamlined: omits name and title as requested.
 */
export const adminUsers = pgTable('admin_users', {
  id: varchar('id', { length: 64 }).primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  role: varchar('role', { length: 50 }).default('Administrator').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 12. Buyer Seller Access Table (Tracks unique sellers approached by a Buyer)
 */
export const buyerSellerAccess = pgTable('buyer_seller_access', {
  id: varchar('id', { length: 64 }).primaryKey(),
  buyerId: varchar('buyer_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  sellerId: varchar('seller_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  paymentId: varchar('payment_id', { length: 64 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/**
 * 13. Buyer Saved Products Table
 */
export const buyerSavedProducts = pgTable('buyer_saved_products', {
  id: varchar('id', { length: 64 }).primaryKey(),
  buyerId: varchar('buyer_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  productId: varchar('product_id', { length: 64 }).references(() => products.id, { onDelete: 'cascade' }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/**
 * 14. Enquiries Table (Buyer-to-Seller Product Enquiries)
 */
export const enquiries = pgTable('enquiries', {
  id: varchar('id', { length: 64 }).primaryKey(),
  buyerId: varchar('buyer_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  sellerId: varchar('seller_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  productId: varchar('product_id', { length: 64 }).references(() => products.id, { onDelete: 'set null' }),
  productTitle: varchar('product_title', { length: 255 }).notNull(),
  productCategory: varchar('product_category', { length: 100 }).notNull(),
  requestedQuantity: varchar('requested_quantity', { length: 100 }),
  unit: varchar('unit', { length: 30 }).default('kg'),
  deliveryLocation: varchar('delivery_location', { length: 255 }),
  message: text('message').notNull(),
  status: varchar('status', { length: 30 }).default('SENT').notNull(),
  reviewAllowed: boolean('review_allowed').default(false).notNull(),
  reviewAllowedAt: timestamp('review_allowed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 15. Enquiry Messages Table (Two-way Buyer <-> Seller chat messages)
 */
export const enquiryMessages = pgTable('enquiry_messages', {
  id: varchar('id', { length: 64 }).primaryKey(),
  enquiryId: varchar('enquiry_id', { length: 64 }).references(() => enquiries.id, { onDelete: 'cascade' }).notNull(),
  senderId: varchar('sender_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  senderRole: varchar('sender_role', { length: 20 }).notNull(),
  message: text('message').notNull(),
  editedAt: timestamp('edited_at'),
  isDeleted: boolean('is_deleted').default(false).notNull(),
  deletedAt: timestamp('deleted_at'),
  reactions: jsonb('reactions').default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/**
 * 16. Category Requests Table ("Other" Seller Classification Suggestions & Admin Audit Trail)
 * Keeps `product_categories` 100% clean until Admin either maps the request to an existing
 * category, approves & creates a new category, or rejects the application.
 */
export const categoryRequests = pgTable('category_requests', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  sellerProfileId: varchar('seller_profile_id', { length: 64 }).references(() => sellerProfiles.id, { onDelete: 'set null' }),
  applicationId: varchar('application_id', { length: 64 }).references(() => applications.id, { onDelete: 'set null' }),
  requestedName: varchar('requested_name', { length: 150 }).notNull(),
  description: text('description'),
  businessContext: jsonb('business_context').default({}).notNull(),
  // PENDING | MAPPED_EXISTING | APPROVED_NEW | REJECTED
  status: varchar('status', { length: 30 }).default('PENDING').notNull(),
  resolvedCategoryId: varchar('resolved_category_id', { length: 64 }),
  resolvedCategoryName: varchar('resolved_category_name', { length: 150 }),
  resolvedSubcategoryName: varchar('resolved_subcategory_name', { length: 150 }),
  adminNotes: text('admin_notes'),
  resolvedBy: varchar('resolved_by', { length: 64 }),
  resolvedAt: timestamp('resolved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 17. Product Reviews Table (Buyer ratings & comments on Seller products)
 */
export const productReviews = pgTable('product_reviews', {
  id: varchar('id', { length: 64 }).primaryKey(),
  productId: varchar('product_id', { length: 64 }).references(() => products.id, { onDelete: 'cascade' }).notNull(),
  sellerId: varchar('seller_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  buyerId: varchar('buyer_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }).notNull(),
  buyerName: varchar('buyer_name', { length: 150 }).notNull(),
  buyerLocation: varchar('buyer_location', { length: 150 }),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  images: jsonb('images').default([]).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * 18. Product Views Table (1 unique view per viewer per product)
 */
export const productViews = pgTable('product_views', {
  id: varchar('id', { length: 64 }).primaryKey(),
  productId: varchar('product_id', { length: 64 }).references(() => products.id, { onDelete: 'cascade' }).notNull(),
  viewerKey: varchar('viewer_key', { length: 128 }).notNull(),
  userId: varchar('user_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
