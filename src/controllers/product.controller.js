import crypto from 'node:crypto';
import path from 'node:path';
import * as productService from '../services/product.service.js';
import * as productRepository from '../repositories/product.repository.js';
import { supabase } from '../config/supabase.js';
import { assertAuthenticated } from '../utils/authGuard.js';
import { isAdminUser } from '../middleware/auth.middleware.js';

/**
 * Helper: Resolve authenticated Seller ID strictly from verified JWT token.
 * @param {object} req - Express request
 * @returns {Promise<string>} sellerId
 */
const resolveSellerId = async (req) => {
  const authUser = assertAuthenticated(req);
  if (authUser?.id) return authUser.id;

  const error = new Error('Authentication required. Please log in to continue.');
  error.statusCode = 401;
  throw error;
};

/**
 * Controller: Add a new product (Draft or Submitted for Review)
 * @route POST /api/v1/seller/products
 */
export const createProduct = async (req, res) => {
  try {
    const sellerId = await resolveSellerId(req);
    const result = await productService.createProductService(sellerId, req.body);
    return res.status(201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to create product listing.',
    });
  }
};

/**
 * Controller: Get all products for the logged-in seller with search & filters
 * @route GET /api/v1/seller/products
 */
export const getSellerProducts = async (req, res) => {
  try {
    const sellerId = await resolveSellerId(req);
    const result = await productService.getSellerProductsService(sellerId, req.query);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch products.',
    });
  }
};

/**
 * Controller: Get single product by ID
 * @route GET /api/v1/seller/products/:id
 */
export const getProductById = async (req, res) => {
  try {
    const sellerId = await resolveSellerId(req);
    const result = await productService.getProductByIdService(req.params.id, sellerId);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch product details.',
    });
  }
};

/**
 * Controller: Update existing product listing
 * @route PUT /api/v1/seller/products/:id
 */
export const updateProduct = async (req, res) => {
  try {
    const sellerId = await resolveSellerId(req);
    const result = await productService.updateProductService(req.params.id, sellerId, req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update product listing.',
    });
  }
};

/**
 * Controller: Delete product listing
 * @route DELETE /api/v1/seller/products/:id
 */
export const deleteProduct = async (req, res) => {
  try {
    const sellerId = await resolveSellerId(req);
    const result = await productService.deleteProductService(req.params.id, sellerId);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to delete product listing.',
    });
  }
};

/**
 * Controller: Update product status (Admin review/approval OR Seller activation/deactivation)
 * @route PATCH /api/v1/seller/products/:id/status
 * @route PATCH /api/v1/admin/products/:id/status
 */
export const updateProductStatus = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const adminScope = Boolean(req.baseUrl && req.baseUrl.includes('admin'));
    const adminAccess = isAdminUser(authUser);

    if (adminScope && !adminAccess) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Administrator privileges required.',
      });
    }

    const rawId = req.params.id;
    const id = String(rawId || '').replace(/[<>]/g, '').trim();
    const body = req.body || {};
    const { status, adminComments, reason } = body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required in request body (e.g. {"status": "APPROVED"}). Make sure Postman body is set to raw -> JSON.',
      });
    }

    if (!adminAccess) {
      const existing = await productRepository.findById(id);
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Product not found.' });
      }
      if (existing.sellerId !== authUser.id) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. You can only update status for your own products.',
        });
      }
      const nextNorm = String(status).trim().toUpperCase();
      const curNorm = String(existing.status || '').trim().toUpperCase();
      const canTogglePublish = ['APPROVED', 'PUBLISHED', 'INACTIVE'].includes(curNorm) && ['PUBLISHED', 'INACTIVE', 'ACTIVE'].includes(nextNorm);
      const canSubmitDraft = ['DRAFT', 'REJECTED'].includes(curNorm) && nextNorm === 'SUBMITTED';
      if (!canTogglePublish && !canSubmitDraft) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. Admin approval is required before changing product review status.',
        });
      }
    }

    const result = await productService.updateProductStatusService(
      id,
      {
        status,
        adminComments: adminAccess ? adminComments : undefined,
        reason: adminAccess ? reason : undefined,
      },
      authUser
    );
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to update product status.',
    });
  }
};

/**
 * Controller: Get Public Approved Products for Marketplace / Buyers
 * STRICT: Only returns products with status 'APPROVED' or 'PUBLISHED'.
 * @route GET /api/v1/marketplace/products
 * @route GET /api/v1/seller/products/public
 */
export const getPublicMarketplaceProducts = async (req, res) => {
  try {
    const result = await productService.getPublicMarketplaceProductsService(req.query);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch public marketplace products.',
    });
  }
};

export const getAdminAllProducts = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    if (!isAdminUser(authUser)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Administrator privileges required.',
      });
    }
    const products = await productRepository.findAllForAdmin(req.query);
    return res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch admin products.',
    });
  }
};

export const getPublicMarketplaceProductById = async (req, res) => {
  try {
    const result = await productService.getPublicMarketplaceProductByIdService(
      req.params.id,
      req.user || null
    );
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch marketplace product details.',
    });
  }
};

export const trackProductView = async (req, res) => {
  try {
    const result = await productRepository.incrementProductViews(req.params.id, {
      userId: req.user?.id || null,
      ip: req.headers['x-forwarded-for'] || req.ip || req.socket?.remoteAddress || '',
      userAgent: req.headers['user-agent'] || '',
    });
    return res.status(200).json({
      success: true,
      viewsCount: result.viewsCount,
      counted: result.counted,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to track product view.',
    });
  }
};

/**
 * Controller: Upload product image to Supabase Storage 'product_images'
 * @route POST /api/v1/seller/products/upload-image
 */
export const uploadProductImage = async (req, res) => {
  try {
    const sellerId = await resolveSellerId(req);
    const file = req.file;
    const result = await productService.uploadProductImageService({ file, sellerId });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to upload product image.',
    });
  }
};

/**
 * Controller: Upload product certificate document to Supabase Storage 'product_certificates'
 * @route POST /api/v1/seller/products/upload-certificate
 */
export const uploadProductCertificate = async (req, res) => {
  try {
    const sellerId = await resolveSellerId(req);
    const file = req.file;
    const result = await productService.uploadProductCertificateService({ file, sellerId });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to upload certificate document.',
    });
  }
};

/**
 * Controller: Get all active product categories
 * @route GET /api/v1/seller/products/categories
 */
export const getCategories = async (req, res) => {
  try {
    const result = await productService.getProductCategoriesService();
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch categories.',
    });
  }
};

export const getProductReviews = async (req, res) => {
  try {
    const viewerId = req.user?.id || null;
    const data = await productRepository.getProductReviews(req.params.id, viewerId);
    return res.status(200).json({ success: true, ...data });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to fetch product reviews.',
    });
  }
};

export const uploadReviewImage = async (req, res) => {
  try {
    assertAuthenticated(req);
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No review image provided.' });
    }
    const allowedExts = new Set(['.jpg', '.jpeg', '.png', '.webp']);
    const rawExt = path.extname(req.file.originalname || '').toLowerCase();
    const safeExt = allowedExts.has(rawExt) ? rawExt : '';
    if (!safeExt) {
      return res.status(400).json({
        success: false,
        message: 'Only JPG, JPEG, PNG, and WEBP review images are allowed.',
      });
    }
    const buf = req.file.buffer;
    const isJpeg = buf && buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf && buf.length > 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isWebp = buf && buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isJpeg && !isPng && !isWebp) {
      return res.status(400).json({
        success: false,
        message: 'Invalid image file contents. Please upload a real JPG, PNG, or WEBP image.',
      });
    }
    const fileName = `rev_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${safeExt}`;

    const { data: bucket } = await supabase.storage.getBucket('review_images');
    if (!bucket) {
      await supabase.storage.createBucket('review_images', { public: true });
    }

    const { error: uploadErr } = await supabase.storage
      .from('review_images')
      .upload(fileName, req.file.buffer, {
        contentType: req.file.mimetype || 'image/jpeg',
        upsert: true,
      });

    if (uploadErr) {
      return res.status(500).json({ success: false, message: `Review image upload failed: ${uploadErr.message}` });
    }

    const { data: pub } = supabase.storage.from('review_images').getPublicUrl(fileName);
    return res.status(201).json({ success: true, url: pub?.publicUrl || '', fileName });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to upload review image.',
    });
  }
};

export const submitProductReview = async (req, res) => {
  try {
    const authUser = assertAuthenticated(req);
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();
    const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];
    const images = rawImages
      .filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
      .slice(0, 5);
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: 'Please select a star rating between 1 and 5.' });
    }
    if (comment.length < 3) {
      return res.status(400).json({ success: false, message: 'Please write a review comment (at least 3 characters).' });
    }
    const data = await productRepository.upsertProductReview({
      productId: req.params.id,
      buyerId: authUser.id,
      rating,
      comment,
      images,
    });
    return res.status(201).json({ success: true, message: 'Review submitted successfully.', ...data });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to submit review.',
    });
  }
};
