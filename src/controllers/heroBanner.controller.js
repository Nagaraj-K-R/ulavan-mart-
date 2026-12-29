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
]);

const ALLOWED_BANNER_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp4', '.webm']);

const matchesBannerMagicBytes = (buf) => {
  if (!buf || buf.length < 12) return false;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // GIF
  const head4 = buf.subarray(0, 4).toString('ascii');
  if (head4 === 'GIF8') return true;
  // WEBP
  if (head4 === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  // MP4 ('ftyp' at bytes 4..8)
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') return true;
  // WebM / Matroska (EBML header 1A 45 DF A3)
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return true;
  return false;
};

// Use memory storage so banner media uploads directly to Supabase Storage (no local disk writes)
export const bannerMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB — aligned with Supabase bucket file_size_limit
  },
  fileFilter: (_req, file, cb) => {
    const mime = String(file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ALLOWED_BANNER_MIMES.has(mime) && ALLOWED_BANNER_EXTS.has(ext)) {
      cb(null, true);
    } else {
      const err = new Error('Only JPG, PNG, WEBP, GIF, MP4, or WEBM files are allowed.');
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

    const ext = path.extname(req.file.originalname || '').toLowerCase();
    if (!ALLOWED_BANNER_EXTS.has(ext)) {
      return res.status(400).json({ success: false, message: 'Unsupported banner media file extension.' });
    }
    if (!matchesBannerMagicBytes(req.file.buffer)) {
      return res.status(400).json({ success: false, message: 'Invalid media file contents.' });
    }
    const fileName = `banner_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;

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

