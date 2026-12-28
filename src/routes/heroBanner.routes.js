import { Router } from 'express';
import { verifyAdmin } from '../middleware/auth.middleware.js';
import {
  bannerMediaUpload,
  uploadBannerMedia,
  serveBannerMedia,
  listPublicHeroBanners,
  listAdminHeroBanners,
  updateDefaultSlideHandler,
  resetDefaultSlideHandler,
  createHeroBannerHandler,
  updateHeroBannerHandler,
  deleteHeroBannerHandler,
  updatePageThemeHandler,
  resetPageThemeHandler,
} from '../controllers/heroBanner.controller.js';

const router = Router();

// Public Buyer Home endpoints
router.get('/', listPublicHeroBanners);
router.get('/media/:filename', serveBannerMedia);

// Admin CRUD & Media Upload endpoints (strictly Admin JWT protected)
router.get('/admin/all', verifyAdmin, listAdminHeroBanners);
router.post('/upload', verifyAdmin, bannerMediaUpload.single('file'), uploadBannerMedia);
router.put('/default/:slot', verifyAdmin, updateDefaultSlideHandler);
router.delete('/default/:slot', verifyAdmin, resetDefaultSlideHandler);
router.put('/page-theme', verifyAdmin, updatePageThemeHandler);
router.delete('/page-theme', verifyAdmin, resetPageThemeHandler);
router.post('/', verifyAdmin, createHeroBannerHandler);
router.put('/:id', verifyAdmin, updateHeroBannerHandler);
router.patch('/:id', verifyAdmin, updateHeroBannerHandler);
router.delete('/:id', verifyAdmin, deleteHeroBannerHandler);

export default router;

