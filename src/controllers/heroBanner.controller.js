import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { supabase } from '../config/supabase.js';
import {
  findAllHeroBanners,
  findDefaultHeroSlides,
  upsertDefaultHeroSlide,
  createHeroBanner,
  updateHeroBanner,
  deleteHeroBanner,
  getBuyerPageTheme,
  updateBuyerPageTheme,
  resetBuyerPageTheme,
} from '../repositories/heroBanner.repository.js';

const HERO_BANNER_BUCKET = 'hero_banners';

const BANNER_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'banners');

const ensureUploadDir = () => {
  if (!fs.existsSync(BANNER_UPLOAD_DIR)) {
    fs.mkdirSync(BANNER_UPLOAD_DIR, { recursive: true });
  }
};

const ALLOWED_BANNER_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const bannerStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureUploadDir();
    cb(null, BANNER_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const safeExt = ext.replace(/[^a-z0-9.]/g, '') || '.bin';
    cb(null, `banner_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${safeExt}`);
  },
});

export const bannerMediaUpload = multer({
  storage: bannerStorage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB for images, GIFs, and videos
  },
  fileFilter: (_req, file, cb) => {
    const mime = String(file.mimetype || '').toLowerCase();
    if (ALLOWED_BANNER_MIMES.has(mime)) {
      cb(null, true);
    } else {
      const err = new Error('Only JPG, PNG, WEBP, GIF, MP4, WEBM, or MOV files are allowed.');
      err.statusCode = 400;
      cb(err, false);
    }
  },
});

export const uploadBannerMedia = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No media file uploaded.' });
    }
    const mime = String(req.file.mimetype || '').toLowerCase();
    const mediaType = mime.startsWith('video/')
      ? 'video'
      : mime === 'image/gif'
        ? 'gif'
        : 'image';

    let finalUrl = `/api/v1/hero-banners/media/${req.file.filename}`;
    try {
      const { data: bucketInfo } = await supabase.storage.getBucket(HERO_BANNER_BUCKET);
      if (!bucketInfo) {
        await supabase.storage.createBucket(HERO_BANNER_BUCKET, { public: true });
      }
      const fileBuffer = fs.readFileSync(req.file.path);
      const { error: uploadErr } = await supabase.storage
        .from(HERO_BANNER_BUCKET)
        .upload(req.file.filename, fileBuffer, { contentType: mime, upsert: true });
      if (!uploadErr) {
        const { data: pub } = supabase.storage
          .from(HERO_BANNER_BUCKET)
          .getPublicUrl(req.file.filename);
        if (pub?.publicUrl) {
          finalUrl = pub.publicUrl;
        }
      }
    } catch (storageErr) {
      console.warn('[HERO_BANNER_STORAGE] Falling back to local media serve:', storageErr.message);
    }

    return res.status(201).json({
      success: true,
      url: finalUrl,
      filename: req.file.filename,
      mediaType,
      mimeType: mime,
    });
  } catch (err) {
    next(err);
  }
};

export const serveBannerMedia = async (req, res, next) => {
  try {
    const safeName = path.basename(String(req.params.filename || ''));
    const fullPath = path.join(BANNER_UPLOAD_DIR, safeName);
    if (!safeName || !fs.existsSync(fullPath)) {
      return res.status(404).json({ success: false, message: 'Media file not found.' });
    }
    return res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
};

export const listPublicHeroBanners = async (_req, res, next) => {
  try {
    const [banners, defaultSlides, pageTheme] = await Promise.all([
      findAllHeroBanners({ activeOnly: true }),
      findDefaultHeroSlides(),
      getBuyerPageTheme(),
    ]);
    res.json({ success: true, banners, defaultSlides, pageTheme });
  } catch (err) {
    next(err);
  }
};

export const listAdminHeroBanners = async (_req, res, next) => {
  try {
    const [banners, defaultSlides, pageTheme] = await Promise.all([
      findAllHeroBanners({ activeOnly: false }),
      findDefaultHeroSlides(),
      getBuyerPageTheme(),
    ]);
    res.json({ success: true, banners, defaultSlides, pageTheme });
  } catch (err) {
    next(err);
  }
};

export const updateDefaultSlideHandler = async (req, res, next) => {
  try {
    const slide = await upsertDefaultHeroSlide(req.params.slot, req.body || {});
    if (!slide) {
      return res.status(400).json({ success: false, message: 'Invalid slide slot (must be 1, 2, or 3).' });
    }
    res.json({ success: true, slide });
  } catch (err) {
    next(err);
  }
};

export const resetDefaultSlideHandler = async (req, res, next) => {
  try {
    const slot = ['1', '2', '3'].includes(String(req.params.slot)) ? String(req.params.slot) : null;
    if (!slot) {
      return res.status(400).json({ success: false, message: 'Invalid slide slot.' });
    }
    await deleteHeroBanner(`default_slide_${slot}`);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

export const createHeroBannerHandler = async (req, res, next) => {
  try {
    const { title } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Banner title is required.' });
    }
    const banner = await createHeroBanner(req.body);
    res.status(201).json({ success: true, banner });
  } catch (err) {
    next(err);
  }
};

export const updateHeroBannerHandler = async (req, res, next) => {
  try {
    const banner = await updateHeroBanner(req.params.id, req.body || {});
    if (!banner) {
      return res.status(404).json({ success: false, message: 'Banner not found.' });
    }
    res.json({ success: true, banner });
  } catch (err) {
    next(err);
  }
};

export const deleteHeroBannerHandler = async (req, res, next) => {
  try {
    const deleted = await deleteHeroBanner(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Banner not found.' });
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

export const updatePageThemeHandler = async (req, res, next) => {
  try {
    const pageTheme = await updateBuyerPageTheme(req.body || {});
    res.json({ success: true, pageTheme });
  } catch (err) {
    next(err);
  }
};

export const resetPageThemeHandler = async (_req, res, next) => {
  try {
    const pageTheme = await resetBuyerPageTheme();
    res.json({ success: true, pageTheme });
  } catch (err) {
    next(err);
  }
};

