import { Router } from 'express';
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

// Admin CRUD & Media Upload endpoints (mounted on both /hero-banners and /admin/hero-banners)
router.get('/admin/all', listAdminHeroBanners);
router.post('/upload', bannerMediaUpload.single('file'), uploadBannerMedia);
router.put('/default/:slot', updateDefaultSlideHandler);
router.delete('/default/:slot', resetDefaultSlideHandler);
router.put('/page-theme', updatePageThemeHandler);
router.delete('/page-theme', resetPageThemeHandler);
router.post('/', createHeroBannerHandler);
router.put('/:id', updateHeroBannerHandler);
router.patch('/:id', updateHeroBannerHandler);
router.delete('/:id', deleteHeroBannerHandler);

export default router;

