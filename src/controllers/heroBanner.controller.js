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

const HERO_BANNER_BUCKET = 'banner';
const LEGACY_HERO_BANNER_BUCKET = 'hero_banners';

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

// Use memory storage so banner media uploads directly to Supabase Storage (no local disk writes)
export const bannerMediaUpload = multer({
  storage: multer.memoryStorage(),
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

const ensureBannerBucket = async () => {
  const { data: bucketInfo } = await supabase.storage.getBucket(HERO_BANNER_BUCKET);
  if (bucketInfo) return;

  const { error: createErr } = await supabase.storage.createBucket(HERO_BANNER_BUCKET, { public: true });
  if (createErr && !String(createErr.message || '').toLowerCase().includes('already exists')) {
    throw new Error(`Failed to initialize '${HERO_BANNER_BUCKET}' bucket: ${createErr.message}`);
  }
};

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

    const ext = path.extname(req.file.originalname || '').toLowerCase() || '.bin';
    const safeExt = ext.replace(/[^a-z0-9.]/g, '') || '.bin';
    const fileName = `banner_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${safeExt}`;

    await ensureBannerBucket();

    const { error: uploadErr } = await supabase.storage
      .from(HERO_BANNER_BUCKET)
      .upload(fileName, req.file.buffer, { contentType: mime, upsert: true });

    if (uploadErr) {
      return res.status(500).json({
        success: false,
        message: `Failed to upload banner media to Supabase '${HERO_BANNER_BUCKET}' bucket: ${uploadErr.message}`,
      });
    }

    const { data: pub } = supabase.storage
      .from(HERO_BANNER_BUCKET)
      .getPublicUrl(fileName);

    return res.status(201).json({
      success: true,
      url: pub?.publicUrl || '',
      filename: fileName,
      bucketName: HERO_BANNER_BUCKET,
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
    if (!safeName) {
      return res.status(404).json({ success: false, message: 'Media file not found.' });
    }

    for (const bucket of [HERO_BANNER_BUCKET, LEGACY_HERO_BANNER_BUCKET]) {
      const { data: blob, error } = await supabase.storage.from(bucket).download(safeName);
      if (!error && blob) {
        const buffer = Buffer.from(await blob.arrayBuffer());
        res.setHeader('Content-Type', blob.type || 'application/octet-stream');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.send(buffer);
      }
    }

    return res.status(404).json({ success: false, message: 'Media file not found.' });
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

