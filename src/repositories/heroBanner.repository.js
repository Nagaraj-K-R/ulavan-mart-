import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '../config/db.js';

let tableReady = false;

export const ensureHeroBannersTable = async () => {
  if (tableReady) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.hero_banners (
      id VARCHAR(80) PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      cta_text VARCHAR(100) NOT NULL DEFAULT 'Explore Now',
      cta_category VARCHAR(120) NOT NULL DEFAULT '',
      text_color VARCHAR(30) NOT NULL DEFAULT '#FFFFFF',
      bg_image_url TEXT NOT NULL DEFAULT '',
      side_media_url TEXT NOT NULL DEFAULT '',
      side_media_type VARCHAR(20) NOT NULL DEFAULT 'image',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      eyebrow VARCHAR(160) NOT NULL DEFAULT '',
      badge_text VARCHAR(120) NOT NULL DEFAULT '',
      text_align VARCHAR(20) NOT NULL DEFAULT 'center',
      bg_fit VARCHAR(20) NOT NULL DEFAULT 'auto',
      bg_position VARCHAR(20) NOT NULL DEFAULT 'center',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(sql`
    ALTER TABLE public.hero_banners
    ADD COLUMN IF NOT EXISTS eyebrow VARCHAR(160) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS badge_text VARCHAR(120) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS text_align VARCHAR(20) NOT NULL DEFAULT 'center',
    ADD COLUMN IF NOT EXISTS bg_fit VARCHAR(20) NOT NULL DEFAULT 'auto',
    ADD COLUMN IF NOT EXISTS bg_position VARCHAR(20) NOT NULL DEFAULT 'center'
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.platform_settings (
      key VARCHAR(80) PRIMARY KEY,
      value JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  tableReady = true;
};

const DEFAULT_PAGE_THEME = {
  bgType: 'default',
  bgColor: '#F4FCEB',
  bgGradientEnd: '#E6F6D5',
  bgImageUrl: '',
  slideOrder: [],
  headingColor: '#0B311E',
  accentColor: '#68B82B',
};

const mapRow = (row) => ({
  id: row.id,
  title: row.title || '',
  subtitle: row.subtitle || '',
  ctaText: row.cta_text || 'Explore Now',
  ctaCategory: row.cta_category || '',
  textColor: row.text_color || '#FFFFFF',
  textAlign: ['left', 'center', 'right'].includes(row.text_align) ? row.text_align : 'center',
  bgFit: ['auto', 'cover', 'contain'].includes(row.bg_fit) ? row.bg_fit : 'auto',
  bgPosition: ['top', 'center', 'bottom'].includes(row.bg_position) ? row.bg_position : 'center',
  bgImageUrl: row.bg_image_url || '',
  sideMediaUrl: row.side_media_url || '',
  sideMediaType: row.side_media_type || 'image',
  eyebrow: row.eyebrow || '',
  badgeText: row.badge_text || '',
  isActive: Boolean(row.is_active),
  sortOrder: Number(row.sort_order || 0),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const findAllHeroBanners = async ({ activeOnly = false, includeDefaults = false } = {}) => {
  await ensureHeroBannersTable();
  const result = activeOnly
    ? await db.execute(sql`
        SELECT * FROM public.hero_banners
        WHERE is_active = TRUE
        ORDER BY sort_order ASC, created_at ASC
      `)
    : await db.execute(sql`
        SELECT * FROM public.hero_banners
        ORDER BY sort_order ASC, created_at DESC
      `);
  const rows = (Array.isArray(result) ? result : result?.rows || []).map(mapRow);
  if (includeDefaults) return rows;
  return rows.filter((r) => !String(r.id || '').startsWith('default_slide_'));
};

export const findDefaultHeroSlides = async () => {
  await ensureHeroBannersTable();
  const result = await db.execute(sql`
    SELECT * FROM public.hero_banners
    WHERE id IN ('default_slide_1', 'default_slide_2', 'default_slide_3')
  `);
  const rows = (Array.isArray(result) ? result : result?.rows || []).map(mapRow);
  const out = {};
  for (const r of rows) {
    const slot = String(r.id).replace('default_slide_', '');
    out[slot] = r;
  }
  return out;
};

export const upsertDefaultHeroSlide = async (slot, data = {}) => {
  await ensureHeroBannersTable();
  const cleanSlot = ['1', '2', '3'].includes(String(slot)) ? String(slot) : null;
  if (!cleanSlot) return null;
  const id = `default_slide_${cleanSlot}`;
  const existing = await db.execute(sql`SELECT * FROM public.hero_banners WHERE id = ${id} LIMIT 1`);
  const curRow = (Array.isArray(existing) ? existing : existing?.rows || [])[0];
  const cur = curRow ? mapRow(curRow) : {};

  const title = data.title !== undefined ? String(data.title).trim() : (cur.title || '');
  const subtitle = data.subtitle !== undefined ? String(data.subtitle).trim() : (cur.subtitle || '');
  const ctaText = data.ctaText !== undefined ? String(data.ctaText).trim() : (cur.ctaText || '');
  const eyebrow = data.eyebrow !== undefined ? String(data.eyebrow).trim() : (cur.eyebrow || '');
  const badgeText = data.badgeText !== undefined ? String(data.badgeText).trim() : (cur.badgeText || '');
  const sideMediaUrl = data.sideMediaUrl !== undefined ? String(data.sideMediaUrl).trim() : (cur.sideMediaUrl || '');
  const sideMediaType = data.sideMediaType !== undefined
    ? (['image', 'gif', 'video'].includes(data.sideMediaType) ? data.sideMediaType : 'image')
    : (cur.sideMediaType || 'image');

  const result = await db.execute(sql`
    INSERT INTO public.hero_banners (
      id, title, subtitle, cta_text, cta_category, text_color,
      bg_image_url, side_media_url, side_media_type, eyebrow, badge_text, is_active, sort_order
    )
    VALUES (
      ${id}, ${title}, ${subtitle}, ${ctaText}, '', '#FFFFFF',
      '', ${sideMediaUrl}, ${sideMediaType}, ${eyebrow}, ${badgeText}, TRUE, ${Number(cleanSlot)}
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      subtitle = EXCLUDED.subtitle,
      cta_text = EXCLUDED.cta_text,
      eyebrow = EXCLUDED.eyebrow,
      badge_text = EXCLUDED.badge_text,
      side_media_url = EXCLUDED.side_media_url,
      side_media_type = EXCLUDED.side_media_type,
      updated_at = NOW()
    RETURNING *
  `);
  const rows = Array.isArray(result) ? result : result?.rows || [];
  return rows[0] ? mapRow(rows[0]) : null;
};

export const createHeroBanner = async (data) => {
  await ensureHeroBannersTable();
  const id = `hb_${crypto.randomBytes(6).toString('hex')}`;
  const title = String(data.title || '').trim();
  const subtitle = String(data.subtitle || '').trim();
  const ctaText = String(data.ctaText || 'Explore Now').trim();
  const ctaCategory = String(data.ctaCategory || '').trim();
  const textColor = String(data.textColor || '#FFFFFF').trim();
  const bgImageUrl = String(data.bgImageUrl || '').trim();
  const sideMediaUrl = String(data.sideMediaUrl || '').trim();
  const sideMediaType = ['image', 'gif', 'video'].includes(data.sideMediaType)
    ? data.sideMediaType
    : 'image';
  const textAlign = ['left', 'center', 'right'].includes(data.textAlign) ? data.textAlign : 'center';
  const bgFit = ['auto', 'cover', 'contain'].includes(data.bgFit) ? data.bgFit : 'auto';
  const bgPosition = ['top', 'center', 'bottom'].includes(data.bgPosition) ? data.bgPosition : 'center';
  const isActive = data.isActive !== undefined ? Boolean(data.isActive) : true;
  const sortOrder = Number.isFinite(Number(data.sortOrder)) ? Number(data.sortOrder) : 0;

  const result = await db.execute(sql`
    INSERT INTO public.hero_banners (
      id, title, subtitle, cta_text, cta_category, text_color, text_align,
      bg_image_url, bg_fit, bg_position, side_media_url, side_media_type, is_active, sort_order
    )
    VALUES (
      ${id}, ${title}, ${subtitle}, ${ctaText}, ${ctaCategory}, ${textColor}, ${textAlign},
      ${bgImageUrl}, ${bgFit}, ${bgPosition}, ${sideMediaUrl}, ${sideMediaType}, ${isActive}, ${sortOrder}
    )
    RETURNING *
  `);
  const rows = Array.isArray(result) ? result : result?.rows || [];
  return rows[0] ? mapRow(rows[0]) : null;
};

export const updateHeroBanner = async (id, data) => {
  await ensureHeroBannersTable();
  const existingRes = await db.execute(sql`
    SELECT * FROM public.hero_banners WHERE id = ${id} LIMIT 1
  `);
  const existingRows = Array.isArray(existingRes) ? existingRes : existingRes?.rows || [];
  if (!existingRows[0]) return null;
  const cur = mapRow(existingRows[0]);

  const title = data.title !== undefined ? String(data.title).trim() : cur.title;
  const subtitle = data.subtitle !== undefined ? String(data.subtitle).trim() : cur.subtitle;
  const ctaText = data.ctaText !== undefined ? String(data.ctaText).trim() : cur.ctaText;
  const ctaCategory = data.ctaCategory !== undefined ? String(data.ctaCategory).trim() : cur.ctaCategory;
  const textColor = data.textColor !== undefined ? String(data.textColor).trim() : cur.textColor;
  const textAlign =
    data.textAlign !== undefined && ['left', 'center', 'right'].includes(data.textAlign)
      ? data.textAlign
      : cur.textAlign;
  const bgFit =
    data.bgFit !== undefined && ['auto', 'cover', 'contain'].includes(data.bgFit)
      ? data.bgFit
      : cur.bgFit;
  const bgPosition =
    data.bgPosition !== undefined && ['top', 'center', 'bottom'].includes(data.bgPosition)
      ? data.bgPosition
      : cur.bgPosition;
  const bgImageUrl = data.bgImageUrl !== undefined ? String(data.bgImageUrl).trim() : cur.bgImageUrl;
  const sideMediaUrl = data.sideMediaUrl !== undefined ? String(data.sideMediaUrl).trim() : cur.sideMediaUrl;
  const sideMediaType =
    data.sideMediaType !== undefined && ['image', 'gif', 'video'].includes(data.sideMediaType)
      ? data.sideMediaType
      : cur.sideMediaType;
  const isActive = data.isActive !== undefined ? Boolean(data.isActive) : cur.isActive;
  const sortOrder =
    data.sortOrder !== undefined && Number.isFinite(Number(data.sortOrder))
      ? Number(data.sortOrder)
      : cur.sortOrder;

  const result = await db.execute(sql`
    UPDATE public.hero_banners
    SET
      title = ${title},
      subtitle = ${subtitle},
      cta_text = ${ctaText},
      cta_category = ${ctaCategory},
      text_color = ${textColor},
      text_align = ${textAlign},
      bg_image_url = ${bgImageUrl},
      bg_fit = ${bgFit},
      bg_position = ${bgPosition},
      side_media_url = ${sideMediaUrl},
      side_media_type = ${sideMediaType},
      is_active = ${isActive},
      sort_order = ${sortOrder},
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING *
  `);
  const rows = Array.isArray(result) ? result : result?.rows || [];
  return rows[0] ? mapRow(rows[0]) : null;
};

export const deleteHeroBanner = async (id) => {
  await ensureHeroBannersTable();
  const result = await db.execute(sql`
    DELETE FROM public.hero_banners WHERE id = ${id} RETURNING id
  `);
  const rows = Array.isArray(result) ? result : result?.rows || [];
  return Boolean(rows[0]);
};

export const getBuyerPageTheme = async () => {
  await ensureHeroBannersTable();
  const res = await db.execute(sql`
    SELECT value FROM public.platform_settings WHERE key = 'buyer_page_theme' LIMIT 1
  `);
  const rows = Array.isArray(res) ? res : res?.rows || [];
  const val = rows[0]?.value && typeof rows[0].value === 'object' ? rows[0].value : {};
  return {
    ...DEFAULT_PAGE_THEME,
    ...val,
  };
};

export const updateBuyerPageTheme = async (data = {}) => {
  await ensureHeroBannersTable();
  const cur = await getBuyerPageTheme();
  const next = {
    bgType: ['default', 'color', 'gradient', 'image'].includes(data.bgType) ? data.bgType : cur.bgType,
    bgColor: data.bgColor !== undefined ? String(data.bgColor).trim() || '#F4FCEB' : cur.bgColor,
    bgGradientEnd:
      data.bgGradientEnd !== undefined ? String(data.bgGradientEnd).trim() || '#E6F6D5' : cur.bgGradientEnd,
    bgImageUrl: data.bgImageUrl !== undefined ? String(data.bgImageUrl).trim() : cur.bgImageUrl,
    slideOrder: Array.isArray(data.slideOrder)
      ? data.slideOrder.map((k) => String(k || '').trim()).filter(Boolean)
      : Array.isArray(cur.slideOrder)
        ? cur.slideOrder
        : [],
    headingColor:
      data.headingColor !== undefined
        ? String(data.headingColor).trim() || '#0B311E'
        : cur.headingColor || '#0B311E',
    accentColor:
      data.accentColor !== undefined
        ? String(data.accentColor).trim() || '#68B82B'
        : cur.accentColor || '#68B82B',
  };
  await db.execute(sql`
    INSERT INTO public.platform_settings (key, value, updated_at)
    VALUES ('buyer_page_theme', ${JSON.stringify(next)}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET
      value = EXCLUDED.value,
      updated_at = NOW()
  `);
  return next;
};

export const resetBuyerPageTheme = async () => {
  await ensureHeroBannersTable();
  await db.execute(sql`
    DELETE FROM public.platform_settings WHERE key = 'buyer_page_theme'
  `);
  return { ...DEFAULT_PAGE_THEME };
};

