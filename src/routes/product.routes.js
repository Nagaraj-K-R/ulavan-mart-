import { Router } from 'express';
import { optionalVerifyToken } from '../middleware/auth.middleware.js';
import { upload } from '../middleware/upload.middleware.js';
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

// 2. Fetch Public Approved Products & Reviews
router.post('/reviews/upload-image', optionalVerifyToken, upload.single('file'), uploadReviewImage);
router.post('/:id/view', optionalVerifyToken, trackProductView);
router.get('/public/:id/reviews', optionalVerifyToken, getProductReviews);
router.post('/public/:id/reviews', optionalVerifyToken, submitProductReview);
router.get('/:id/reviews', optionalVerifyToken, getProductReviews);
router.post('/:id/reviews', optionalVerifyToken, submitProductReview);
router.get('/public/:id', getPublicMarketplaceProductById);
router.get('/public', getPublicMarketplaceProducts);

// 3. Upload Product Image to 'product_images' bucket
// Endpoint: POST /api/v1/seller/products/upload-image
router.post(
  '/upload-image',
  optionalVerifyToken,
  upload.single('file'),
  uploadProductImage
);

// 4. Upload Certificate Document to 'product_certificates' bucket
// Endpoint: POST /api/v1/seller/products/upload-certificate
router.post(
  '/upload-certificate',
  optionalVerifyToken,
  upload.single('file'),
  uploadProductCertificate
);

// 5. Admin Approval & Product Status Toggle
// Endpoints: PATCH & PUT /api/v1/seller/products/:id/status
router.patch('/:id/status', optionalVerifyToken, updateProductStatus);
router.put('/:id/status', optionalVerifyToken, updateProductStatus);

// 6. Create Product Listing (Draft or Submitted)
// Endpoint: POST /api/v1/seller/products
router.post('/', optionalVerifyToken, createProduct);

// 7. List All Seller Products OR Public Marketplace Products OR Admin All Products
router.get('/', optionalVerifyToken, (req, res, next) => {
  if (req.baseUrl && req.baseUrl.includes('admin')) {
    return getAdminAllProducts(req, res, next);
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
router.put('/:id', optionalVerifyToken, updateProduct);

// 10. Delete Product Listing
// Endpoint: DELETE /api/v1/seller/products/:id
router.delete('/:id', optionalVerifyToken, deleteProduct);

export default router;
