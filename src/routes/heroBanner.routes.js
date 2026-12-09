import { Router } from 'express';
import {
  bannerMediaUpload,
  uploadBannerMedia,
  serveBannerMedia,
  listPublicHeroBanners,
  listAdminHeroBanners,
  createHeroBannerHandler,
  updateHeroBannerHandler,
  deleteHeroBannerHandler,
} from '../controllers/heroBanner.controller.js';

const router = Router();

// Public Buyer Home endpoints
router.get('/', listPublicHeroBanners);
router.get('/media/:filename', serveBannerMedia);

// Admin CRUD & Media Upload endpoints (mounted on both /hero-banners and /admin/hero-banners)
router.get('/admin/all', listAdminHeroBanners);
router.post('/upload', bannerMediaUpload.single('file'), uploadBannerMedia);
router.post('/', createHeroBannerHandler);
router.put('/:id', updateHeroBannerHandler);
router.patch('/:id', updateHeroBannerHandler);
router.delete('/:id', deleteHeroBannerHandler);

export default router;

