import crypto from 'node:crypto';
import * as productRepository from '../repositories/product.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import * as profileRepository from '../repositories/profile.repository.js';
import * as categoryRepository from '../repositories/category.repository.js';
import * as sellerCategoryAccessRepo from '../repositories/sellerCategoryAccess.repository.js';
import * as buyerRepository from '../repositories/buyer.repository.js';
import { supabase } from '../config/supabase.js';
import * as autoBotService from './autoBot.service.js';
import { signObjectUrlsDeep, signSinglePath, normalizeCertsForStorage } from '../utils/storageSigner.js';

const IMAGES_BUCKET = 'product_images';
const CERTIFICATES_BUCKET = 'product_certificates';

async function uploadToSupabaseWithRetry(bucket, storagePath, fileBuffer, contentType, maxAttempts = 3) {
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const { error } = await supabase.storage
        .from(bucket)
        .upload(storagePath, fileBuffer, {
          contentType,
          upsert: true,
        });
      if (!error) return { error: null };
      lastError = error;
      const msg = String(error.message || '').toLowerCase();
      const isTransient =
        msg.includes('fetch failed') ||
        msg.includes('timeout') ||
        msg.includes('econnreset') ||
        msg.includes('socket') ||
        msg.includes('502') ||
        msg.includes('503') ||
        msg.includes('504');
      if (!isTransient || attempt >= maxAttempts) {
        return { error };
      }
    } catch (err) {
      lastError = { message: err?.message || 'Storage upload failed' };
      if (attempt >= maxAttempts) return { error: lastError };
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 450));
  }
  return { error: lastError || { message: 'Storage upload failed' } };
}

const compactObj = (obj = {}) => {
  const clean = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (v !== null && v !== undefined && String(v).trim() !== '') {
      clean[k] = typeof v === 'string' ? v.trim() : v;
    }
  }
  return clean;
};

const assertSellerActiveForProducts = async (sellerId) => {
  const [userRecord, sellerState] = await Promise.all([
    userRepository.findById(sellerId),
    profileRepository.getSellerApprovalState(sellerId),
  ]);
  if (!sellerState?.sellerApproved || !userRecord?.sellerPaid) {
    const error = new Error(
      !sellerState?.sellerApproved
        ? 'Access Denied: Admin verification is required before managing products.'
        : 'Activation Payment Required: Please complete your membership payment to manage products.'
    );
    error.statusCode = 403;
    error.code = !sellerState?.sellerApproved ? 'ADMIN_VERIFICATION_PENDING' : 'SELLER_PAYMENT_REQUIRED';
    throw error;
  }
};

/**
 * Service: Create a new product listing (Draft or Submitted for Review)
 * @param {string} sellerId
 * @param {object} payload
 * @returns {Promise<object>}
 */
export const createProductService = async (sellerId, payload = {}) => {
  if (!sellerId) {
    const error = new Error('Seller identification required.');
    error.statusCode = 401;
    throw error;
  }

  await assertSellerActiveForProducts(sellerId);

  const cleanName = String(payload.name || payload.productName || '').trim();
  const cleanCategoryInput = String(payload.categoryId || payload.category || payload.productCategory || '').trim();

  if (!cleanName) {
    const error = new Error('Product name is required.');
    error.statusCode = 400;
    throw error;
  }

  if (!cleanCategoryInput) {
    const error = new Error('Product category is required.');
    error.statusCode = 400;
    throw error;
  }

  // Determine status: "Save as draft" -> DRAFT, "Submit for review" -> SUBMITTED
  const rawStatus = String(payload.status || 'DRAFT').toUpperCase();
  const allowedStatuses = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'REJECTED', 'INACTIVE'];
  const status = allowedStatuses.includes(rawStatus) ? rawStatus : 'DRAFT';

  // Resolve authoritative category from product_categories by id or name
  const allCategories = await categoryRepository.findAllActiveWithPlans();
  const normInput = cleanCategoryInput.toLowerCase();
  const matchedCategory = allCategories.find(
    (c) =>
      String(c.id).toLowerCase() === normInput ||
      String(c.name).toLowerCase() === normInput
  );

  if (!matchedCategory) {
    const error = new Error('Selected product category is invalid or inactive.');
    error.statusCode = 400;
    throw error;
  }

  // Enforce category unlock & required dynamic fields when submitting for review
  const dynamicFields = {
    ...(payload.dynamicFields && typeof payload.dynamicFields === 'object' && !Array.isArray(payload.dynamicFields)
      ? payload.dynamicFields
      : {}),
  };
  if (payload.variety && String(payload.variety).trim()) dynamicFields.variety = String(payload.variety).trim();
  if (payload.qualityGrade && String(payload.qualityGrade).trim()) dynamicFields.qualityGrade = String(payload.qualityGrade).trim();
  if (payload.size && String(payload.size).trim()) dynamicFields.size = String(payload.size).trim();
  if (Array.isArray(payload.otherAttributes) && payload.otherAttributes.length > 0) {
    dynamicFields.otherAttributes = payload.otherAttributes;
  }

  const allSellerSubs = await sellerCategoryAccessRepo.findAllWithExpiryBySellerId(sellerId);
  if (allSellerSubs.length > 0 && allSellerSubs.every((s) => s.isExpired || s.daysRemaining <= 0)) {
    const error = new Error('Your 365-day Seller subscription has expired. Please renew your plan to add new products.');
    error.statusCode = 403;
    error.code = 'SELLER_PLAN_EXPIRED';
    throw error;
  }

  if (status === 'SUBMITTED') {
    const hasAccess = await sellerCategoryAccessRepo.hasCategoryAccess(sellerId, matchedCategory.id);
    if (!hasAccess) {
      const error = new Error(`Category "${matchedCategory.name}" is locked. Please unlock it before submitting.`);
      error.statusCode = 403;
      error.code = 'CATEGORY_LOCKED';
      throw error;
    }

    // Validate Admin-configured required fields from category.formSchema
    const schema = Array.isArray(matchedCategory.formSchema) ? matchedCategory.formSchema : [];
    for (const field of schema) {
      if (field.required) {
        const val = dynamicFields[field.key];
        if (val === undefined || val === null || String(val).trim() === '') {
          const error = new Error(`Field "${field.label}" is required for ${matchedCategory.name}.`);
          error.statusCode = 400;
          throw error;
        }
      }
    }
  }

  const cleanCategory = matchedCategory.name;

  // Idempotency guard: prevent accidental double-click duplicate creation within 10 seconds
  const recentMatches = await productRepository.findBySeller(sellerId, { search: cleanName });
  const nowMs = Date.now();
  const recentDuplicate = recentMatches.find(
    (p) =>
      String(p.name || '').trim().toLowerCase() === cleanName.toLowerCase() &&
      p.categoryId === matchedCategory.id &&
      p.status === status &&
      p.createdAt &&
      nowMs - new Date(p.createdAt).getTime() < 10000
  );
  if (recentDuplicate) {
    return {
      success: true,
      message: status === 'SUBMITTED' ? 'Product submitted for review successfully.' : 'Product saved as draft.',
      product: recentDuplicate,
    };
  }

  // Section 1: Basic Information
  const subcategory = payload.subcategory || payload.productSubcategory ? String(payload.subcategory || payload.productSubcategory).trim() : null;
  const productType = payload.productType ? String(payload.productType).trim() : null;
  const variety = payload.variety || dynamicFields.variety ? String(payload.variety || dynamicFields.variety).trim() : null;
  const qualityGrade = payload.qualityGrade || dynamicFields.qualityGrade ? String(payload.qualityGrade || dynamicFields.qualityGrade).trim() : null;
  const size = payload.size || dynamicFields.size ? String(payload.size || dynamicFields.size).trim() : null;
  const description = String(payload.description || payload.productDescription || '').trim();

  // Section 2: Product Images Gallery (Max 3 images enforced in backend)
  const images = Array.isArray(payload.images) ? payload.images : [];
  if (images.length > 3) {
    const error = new Error('Maximum 3 product images allowed per product.');
    error.statusCode = 400;
    throw error;
  }

  // Section 3: Origin and Location (strip null/empty keys)
  const originLocation = compactObj(
    payload.originLocation || {
      placeOfOrigin: payload.placeOfOrigin,
      productionLocation: payload.productionLocation,
    }
  );

  // Section 4: Minimum Order Quantity & Availability (strip null/empty keys)
  const rawMoq =
    payload.moq || {
      quantity: payload.moqQuantity || payload.quantity,
      unit: payload.moqUnit || payload.unit || 'kg',
      availability: payload.availability || 'Available',
      priceAmount: payload.priceAmount || payload.price || undefined,
      price: payload.price ? String(payload.price) : undefined,
    };
  if (rawMoq.priceAmount && !rawMoq.price) {
    rawMoq.price = `₹${Number(rawMoq.priceAmount)} / ${rawMoq.unit || 'kg'}`;
  }
  const moq = compactObj(rawMoq);

  if (status === 'SUBMITTED') {
    if (!payload.productType || !String(payload.productType).trim()) {
      const error = new Error('Product type is required.');
      error.statusCode = 400;
      throw error;
    }
    if (!moq.price && (!moq.priceAmount || Number(moq.priceAmount) <= 0)) {
      const error = new Error('Product price is required.');
      error.statusCode = 400;
      throw error;
    }
    if (!moq.quantity || Number(moq.quantity) <= 0) {
      const error = new Error('Minimum order quantity (MOQ) is required.');
      error.statusCode = 400;
      throw error;
    }
    if (!moq.availability || !String(moq.availability).trim()) {
      const error = new Error('Product availability is required.');
      error.statusCode = 400;
      throw error;
    }
  }

  // Section 5: Packaging details (strip null/empty keys)
  const processing = compactObj(
    payload.processing || {
      packagingDetails: payload.packagingDetails,
    }
  );

  // Section 6: Specifications & Other Attributes
  const specifications = Array.isArray(payload.specifications) ? payload.specifications : [];
  const otherAttributes = Array.isArray(payload.otherAttributes) ? payload.otherAttributes : [];

  // Section 7: Certifications
  const certifications = Array.isArray(payload.certifications) ? payload.certifications : [];

  const productId = `prod_${crypto.randomInt(100000, 999999)}`;

  const newProduct = await productRepository.create({
    id: productId,
    sellerId,
    name: cleanName,
    categoryId: matchedCategory.id,
    category: cleanCategory,
    subcategory,
    dynamicFields,
    productType,
    variety,
    qualityGrade,
    size,
    description: description || 'No description provided.',
    status,
    originLocation,
    moq,
    processing,
    specifications,
    otherAttributes,
    images,
    certifications,
  });

  console.log(`[PRODUCT] Created product ${newProduct.id} for seller ${sellerId} with status ${newProduct.status}`);

  let finalProduct = newProduct;
  if (status === 'SUBMITTED') {
    const botEnabled = await autoBotService.isAutoApprovalBotEnabled().catch(() => false);
    if (botEnabled) {
      const botRes = await autoBotService.evaluateAndProcessProduct(newProduct.id).catch(() => null);
      if (botRes?.decision === 'APPROVED' || botRes?.decision === 'REJECTED') {
        finalProduct = (await productRepository.findById(newProduct.id)) || newProduct;
      }
    }
  }

  const signedProduct = await signObjectUrlsDeep(finalProduct, CERTIFICATES_BUCKET, 3600);

  return {
    success: true,
    message:
      signedProduct.status === 'PUBLISHED' || signedProduct.status === 'APPROVED'
        ? 'Product auto-approved and published by Unattended Bot.'
        : status === 'SUBMITTED'
          ? 'Product submitted for review successfully.'
          : 'Product saved as draft.',
    product: signedProduct,
  };
};

/**
 * Service: Fetch all products for a specific seller (with search & filters)
 * @param {string} sellerId
 * @param {object} query
 * @returns {Promise<object>}
 */
export const getSellerProductsService = async (sellerId, query = {}) => {
  if (!sellerId) {
    const error = new Error('Seller identification required.');
    error.statusCode = 401;
    throw error;
  }

  const { search, category, status, availability } = query;

  const productList = await productRepository.findBySeller(sellerId, {
    search,
    category,
    status,
    availability,
  });

  return {
    success: true,
    count: productList.length,
    products: productList,
  };
};

/**
 * Service: Fetch single product by ID
 * @param {string} id
 * @param {string} sellerId
 * @returns {Promise<object>}
 */
export const getProductByIdService = async (id, sellerId) => {
  if (!id) {
    const error = new Error('Product ID is required.');
    error.statusCode = 400;
    throw error;
  }

  const product = await productRepository.findById(id);
  if (!product) {
    const error = new Error('Product not found.');
    error.statusCode = 404;
    throw error;
  }

  // If sellerId provided, ensure ownership
  if (sellerId && product.sellerId !== sellerId) {
    const error = new Error('Access denied. You do not own this product.');
    error.statusCode = 403;
    throw error;
  }

  const signedProduct = await signObjectUrlsDeep(product, CERTIFICATES_BUCKET, 3600);

  return {
    success: true,
    product: signedProduct,
  };
};

/**
 * Service: Update product listing
 * @param {string} id
 * @param {string} sellerId
 * @param {object} payload
 * @returns {Promise<object>}
 */
export const updateProductService = async (id, sellerId, payload = {}) => {
  if (!id || !sellerId) {
    const error = new Error('Product ID and Seller ID are required.');
    error.statusCode = 400;
    throw error;
  }

  await assertSellerActiveForProducts(sellerId);

  const existing = await productRepository.findById(id);
  if (!existing) {
    const error = new Error('Product not found.');
    error.statusCode = 404;
    throw error;
  }

  if (existing.sellerId !== sellerId) {
    const error = new Error('Access denied. You do not own this product.');
    error.statusCode = 403;
    throw error;
  }

  const updateData = {};

  if (payload.name || payload.productName) updateData.name = String(payload.name || payload.productName).trim();
  if (payload.category || payload.productCategory) updateData.category = String(payload.category || payload.productCategory).trim();
  if (payload.subcategory !== undefined || payload.productSubcategory !== undefined) {
    updateData.subcategory = payload.subcategory || payload.productSubcategory || null;
  }
  if (payload.dynamicFields && typeof payload.dynamicFields === 'object') {
    updateData.dynamicFields = payload.dynamicFields;
  }
  if (payload.productType !== undefined) updateData.productType = payload.productType;
  if (payload.variety !== undefined) updateData.variety = payload.variety ? String(payload.variety).trim() : null;
  if (payload.qualityGrade !== undefined) updateData.qualityGrade = payload.qualityGrade ? String(payload.qualityGrade).trim() : null;
  if (payload.size !== undefined) updateData.size = payload.size ? String(payload.size).trim() : null;
  if (payload.categoryId !== undefined && payload.categoryId) updateData.categoryId = payload.categoryId;
  if (payload.description || payload.productDescription) updateData.description = String(payload.description || payload.productDescription).trim();
  if (payload.status) updateData.status = String(payload.status).toUpperCase();

  if (payload.originLocation) updateData.originLocation = compactObj(payload.originLocation);
  if (payload.moq) updateData.moq = compactObj(payload.moq);
  if (payload.processing) updateData.processing = compactObj(payload.processing);
  if (payload.specifications) updateData.specifications = payload.specifications;
  if (payload.otherAttributes) updateData.otherAttributes = payload.otherAttributes;
  if (payload.images) updateData.images = payload.images;
  if (payload.certifications) {
    updateData.certifications = normalizeCertsForStorage(payload.certifications, CERTIFICATES_BUCKET);
  }

  const updated = await productRepository.update(id, sellerId, updateData);

  let finalUpdated = updated;
  if (finalUpdated && String(finalUpdated.status || '').toUpperCase() === 'SUBMITTED') {
    const botEnabled = await autoBotService.isAutoApprovalBotEnabled().catch(() => false);
    if (botEnabled) {
      const botRes = await autoBotService.evaluateAndProcessProduct(finalUpdated.id).catch(() => null);
      if (botRes?.decision === 'APPROVED') {
        finalUpdated = (await productRepository.findById(finalUpdated.id)) || finalUpdated;
      }
    }
  }

  const signedUpdated = await signObjectUrlsDeep(finalUpdated, CERTIFICATES_BUCKET, 3600);

  return {
    success: true,
    message:
      signedUpdated?.status === 'PUBLISHED' || signedUpdated?.status === 'APPROVED'
        ? 'Product auto-approved and published by Unattended Bot.'
        : 'Product updated successfully.',
    product: signedUpdated,
  };
};

/**
 * Service: Delete product listing
 * @param {string} id
 * @param {string} sellerId
 * @returns {Promise<object>}
 */
export const deleteProductService = async (id, sellerId) => {
  if (!id || !sellerId) {
    const error = new Error('Product ID and Seller ID are required.');
    error.statusCode = 400;
    throw error;
  }

  const deleted = await productRepository.deleteById(id, sellerId);
  if (!deleted) {
    const error = new Error('Product not found or not owned by seller.');
    error.statusCode = 404;
    throw error;
  }

  return {
    success: true,
    message: 'Product deleted successfully.',
  };
};

/**
 * Service: Update product status (Admin review/approval OR Seller activation/deactivation)
 * @param {string} id
 * @param {object} input
 * @param {string} input.status - e.g. 'APPROVED', 'PUBLISHED', 'REJECTED', 'INACTIVE', 'UNDER_REVIEW'
 * @param {string} [input.adminComments]
 * @param {string} [input.reason]
 * @param {object} [user] - Authenticated user context
 * @returns {Promise<object>}
 */
export const updateProductStatusService = async (id, { status, adminComments, reason } = {}, user = null) => {
  if (!id) {
    const error = new Error('Product ID is required.');
    error.statusCode = 400;
    throw error;
  }

  if (!status) {
    const error = new Error('Status is required.');
    error.statusCode = 400;
    throw error;
  }

  // Normalize status synonyms
  let normalizedStatus = String(status).trim().toUpperCase();
  if (normalizedStatus === 'PENDING') normalizedStatus = 'SUBMITTED';
  if (normalizedStatus === 'ACTIVE') normalizedStatus = 'PUBLISHED';

  const allowedStatuses = [
    'DRAFT',
    'SUBMITTED',
    'UNDER_REVIEW',
    'APPROVED',
    'PUBLISHED',
    'REJECTED',
    'INACTIVE',
  ];

  if (!allowedStatuses.includes(normalizedStatus)) {
    const error = new Error(`Invalid status "${status}". Allowed values: ${allowedStatuses.join(', ')}`);
    error.statusCode = 400;
    throw error;
  }

  const existing = await productRepository.findById(id);
  if (!existing) {
    const error = new Error('Product not found.');
    error.statusCode = 404;
    throw error;
  }

  const comments = adminComments || reason || existing.adminComments;
  const updated = await productRepository.updateStatus(id, {
    status: normalizedStatus,
    adminComments: comments,
  });

  console.log(`[PRODUCT STATUS] Product ${id} status updated to ${normalizedStatus}`);

  const signedUpdated = await signObjectUrlsDeep(updated, CERTIFICATES_BUCKET, 3600);

  return {
    success: true,
    message: `Product status successfully updated to ${normalizedStatus}.`,
    product: signedUpdated,
  };
};

/**
 * Service: Fetch Public Approved Marketplace Products
 * STRICT RULE: Only returns products with status 'APPROVED' or 'PUBLISHED'.
 * @param {object} query
 * @returns {Promise<object>}
 */
export const getPublicMarketplaceProductsService = async (query = {}) => {
  const products = await productRepository.findPublicApproved(query);
  return {
    success: true,
    count: products.length,
    products,
  };
};

export const getPublicMarketplaceProductByIdService = async (productId, viewer = null) => {
  const baseProduct = await productRepository.findPublicById(productId, { includeSellerContact: false });
  if (!baseProduct) {
    const error = new Error('Approved marketplace product not found.');
    error.statusCode = 404;
    throw error;
  }

  let canSeeSellerContact = false;
  if (viewer?.id) {
    const isAdmin = Boolean(
      viewer.isAdmin === true ||
      ['ADMINISTRATOR', 'ADMIN', 'SUPER_ADMIN'].includes(String(viewer.role || '').toUpperCase())
    );
    if (isAdmin || viewer.id === baseProduct.sellerId) {
      canSeeSellerContact = true;
    } else {
      const unlocked = await buyerRepository.hasBuyerUnlockedSeller(viewer.id, baseProduct.sellerId).catch(() => false);
      canSeeSellerContact = Boolean(unlocked);
    }
  }

  const product = canSeeSellerContact
    ? await productRepository.findPublicById(productId, { includeSellerContact: true })
    : baseProduct;

  const signedProduct = await signObjectUrlsDeep(product, CERTIFICATES_BUCKET, 3600);

  return {
    success: true,
    product: signedProduct,
  };
};

/**
 * Service: Upload Product Image to Supabase Storage bucket 'product_images'
 * @param {object} input
 * @param {Express.Multer.File} input.file
 * @param {string} input.sellerId
 * @returns {Promise<object>}
 */
const matchesImageMagicBytes = (buffer) => {
  if (!buffer || buffer.length < 4) return false;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return true;
  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
};

const matchesCertMagicBytes = (buffer) => {
  if (matchesImageMagicBytes(buffer)) return true;
  // PDF: %PDF
  if (buffer && buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === '%PDF') return true;
  return false;
};

export const uploadProductImageService = async ({ file, sellerId } = {}) => {
  if (!file) {
    const error = new Error('No image file attached. Please select an image.');
    error.statusCode = 400;
    throw error;
  }

  const allowedMimeTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  const mime = String(file.mimetype || '').toLowerCase();
  const extMatch = /\.(png|jpe?g|webp)$/i.test(String(file.originalname || ''));
  if (!allowedMimeTypes.has(mime) || !extMatch) {
    const error = new Error(
      'Only PNG, JPG/JPEG, and WEBP image formats are allowed. Document, Word, PDF, or other files cannot be uploaded.'
    );
    error.statusCode = 400;
    throw error;
  }

  if (!matchesImageMagicBytes(file.buffer)) {
    const error = new Error('Invalid image file contents. Please upload a genuine PNG, JPG, or WEBP image.');
    error.statusCode = 400;
    throw error;
  }

  if (Number(file.size || 0) > 5 * 1024 * 1024) {
    const error = new Error('Image size must be 5 MB or less.');
    error.statusCode = 400;
    throw error;
  }

  const cleanSellerId = String(sellerId || 'seller').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanOriginalName = String(file.originalname || 'product.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
  const timestamp = Date.now();
  const nonce = crypto.randomBytes(4).toString('hex');
  const storagePath = `sellers/${cleanSellerId}/${timestamp}_${nonce}_${cleanOriginalName}`;

  console.log(`[STORAGE] Uploading image to bucket '${IMAGES_BUCKET}': ${storagePath}`);

  const { error: uploadError } = await uploadToSupabaseWithRetry(
    IMAGES_BUCKET,
    storagePath,
    file.buffer,
    file.mimetype
  );

  if (uploadError) {
    console.error('[STORAGE ERROR]', uploadError.message);
    const error = new Error(`Image upload failed: ${uploadError.message}`);
    error.statusCode = 500;
    throw error;
  }

  const { data: publicUrlData } = supabase.storage
    .from(IMAGES_BUCKET)
    .getPublicUrl(storagePath);

  const fileUrl = publicUrlData.publicUrl;
  const imageId = `img_${crypto.randomInt(100000, 999999)}`;

  return {
    success: true,
    message: 'Product image uploaded successfully.',
    data: {
      id: imageId,
      url: fileUrl,
      fileName: file.originalname,
      storagePath,
      fileSize: file.size,
      mimeType: file.mimetype,
      isPrimary: false,
    },
  };
};

/**
 * Service: Upload Product Certificate to Supabase Storage bucket 'product_certificates'
 * @param {object} input
 * @param {Express.Multer.File} input.file
 * @param {string} input.sellerId
 * @returns {Promise<object>}
 */
export const uploadProductCertificateService = async ({ file, sellerId } = {}) => {
  if (!file) {
    const error = new Error('No certificate document attached. Please attach a PDF or image.');
    error.statusCode = 400;
    throw error;
  }

  const allowedCertMimeTypes = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  const certMime = String(file.mimetype || '').toLowerCase();
  const certExtMatch = /\.(pdf|png|jpe?g|webp)$/i.test(String(file.originalname || ''));
  if (!allowedCertMimeTypes.has(certMime) || !certExtMatch) {
    const error = new Error('Only PDF, PNG, JPG/JPEG, and WEBP certificate documents are allowed.');
    error.statusCode = 400;
    throw error;
  }

  if (!matchesCertMagicBytes(file.buffer)) {
    const error = new Error('Invalid certificate file contents. Only genuine PDF, PNG, JPG, or WEBP files are allowed.');
    error.statusCode = 400;
    throw error;
  }

  if (Number(file.size || 0) > 5 * 1024 * 1024) {
    const error = new Error('Certificate file size must be 5 MB or less.');
    error.statusCode = 400;
    throw error;
  }

  const cleanSellerId = String(sellerId || 'seller').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanOriginalName = String(file.originalname || 'certificate.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const timestamp = Date.now();
  const nonce = crypto.randomBytes(4).toString('hex');
  const storagePath = `sellers/${cleanSellerId}/${timestamp}_${nonce}_${cleanOriginalName}`;

  console.log(`[STORAGE] Uploading certificate to bucket '${CERTIFICATES_BUCKET}': ${storagePath}`);

  const { error: uploadError } = await uploadToSupabaseWithRetry(
    CERTIFICATES_BUCKET,
    storagePath,
    file.buffer,
    file.mimetype
  );

  if (uploadError) {
    console.error('[STORAGE ERROR]', uploadError.message);
    const error = new Error(`Certificate upload failed: ${uploadError.message}`);
    error.statusCode = 500;
    throw error;
  }

  const signedUrl = await signSinglePath(CERTIFICATES_BUCKET, storagePath, 3600);
  const { data: publicUrlData } = supabase.storage
    .from(CERTIFICATES_BUCKET)
    .getPublicUrl(storagePath);

  const fileUrl = signedUrl || publicUrlData.publicUrl;
  const certDocId = `cert_${crypto.randomInt(100000, 999999)}`;

  return {
    success: true,
    message: 'Certificate document uploaded successfully.',
    data: {
      id: certDocId,
      url: fileUrl,
      signedUrl,
      fileName: file.originalname,
      storagePath,
      fileSize: file.size,
      mimeType: file.mimetype,
    },
  };
};

/**
 * Service: Fetch all active categories
 * @returns {Promise<object>}
 */
export const getProductCategoriesService = async () => {
  const categories = await productRepository.getActiveCategories();
  return {
    success: true,
    count: categories.length,
    categories,
  };
};
