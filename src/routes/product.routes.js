import { Router } from 'express';
import { verifyToken, verifyAdmin, optionalVerifyToken } from '../middleware/auth.middleware.js';
import { upload } from '../middleware/upload.middleware.js';
import { uploadRateLimiter } from '../middleware/rateLimiter.js';
import {
  createProduct,
  getSellerProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  uploadProductImage,
  uploadProductCertificate,
  getCategories,
  updateProductStatus,
  getPublicMarketplaceProducts,
  getPublicMarketplaceProductById,
  trackProductView,
  getAdminAllProducts,
  getProductReviews,
  submitProductReview,
  uploadReviewImage,
} from '../controllers/product.controller.js';

const router = Router();

// 1. Fetch Categories for Dropdown (Loaded from DB)
// Endpoint: GET /api/v1/seller/products/categories
router.get('/categories', getCategories);

// 2. Fetch Public Approved Products & Authenticated Reviews
router.post('/reviews/upload-image', verifyToken, uploadRateLimiter, upload.single('file'), uploadReviewImage);
router.post('/:id/view', optionalVerifyToken, trackProductView);
router.get('/public/:id/reviews', optionalVerifyToken, getProductReviews);
router.post('/public/:id/reviews', verifyToken, submitProductReview);
router.get('/:id/reviews', optionalVerifyToken, getProductReviews);
router.post('/:id/reviews', verifyToken, submitProductReview);
router.get('/public/:id', optionalVerifyToken, getPublicMarketplaceProductById);
router.get('/public', getPublicMarketplaceProducts);

// 3. Upload Product Image to 'product_images' bucket
// Endpoint: POST /api/v1/seller/products/upload-image
router.post(
  '/upload-image',
  verifyToken,
  uploadRateLimiter,
  upload.single('file'),
  uploadProductImage
);

// 4. Upload Certificate Document to 'product_certificates' bucket
// Endpoint: POST /api/v1/seller/products/upload-certificate
router.post(
  '/upload-certificate',
  verifyToken,
  uploadRateLimiter,
  upload.single('file'),
  uploadProductCertificate
);

// 5. Admin Approval & Product Status Toggle
// Endpoints: PATCH & PUT /api/v1/seller/products/:id/status
router.patch('/:id/status', verifyToken, updateProductStatus);
router.put('/:id/status', verifyToken, updateProductStatus);

// 6. Create Product Listing (Draft or Submitted)
// Endpoint: POST /api/v1/seller/products
router.post('/', verifyToken, createProduct);

// 7. List All Seller Products OR Public Marketplace Products OR Admin All Products
router.get('/', optionalVerifyToken, (req, res, next) => {
  if (req.baseUrl && req.baseUrl.includes('admin')) {
    return verifyAdmin(req, res, () => getAdminAllProducts(req, res, next));
  }
  if (req.baseUrl && req.baseUrl.includes('marketplace')) {
    return getPublicMarketplaceProducts(req, res, next);
  }
  return getSellerProducts(req, res, next);
});

// 8. Get Single Product by ID
router.get('/:id', optionalVerifyToken, (req, res, next) => {
  if (req.baseUrl && req.baseUrl.includes('marketplace')) {
    return getPublicMarketplaceProductById(req, res, next);
  }
  return getProductById(req, res, next);
});

// 9. Update Product Listing
// Endpoint: PUT /api/v1/seller/products/:id
router.put('/:id', verifyToken, updateProduct);

// 10. Delete Product Listing
// Endpoint: DELETE /api/v1/seller/products/:id
router.delete('/:id', verifyToken, deleteProduct);

export default router;
