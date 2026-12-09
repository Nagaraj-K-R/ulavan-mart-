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
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  tableReady = true;
};

const mapRow = (row) => ({
  id: row.id,
  title: row.title || '',
  subtitle: row.subtitle || '',
  ctaText: row.cta_text || 'Explore Now',
  ctaCategory: row.cta_category || '',
  textColor: row.text_color || '#FFFFFF',
  bgImageUrl: row.bg_image_url || '',
  sideMediaUrl: row.side_media_url || '',
  sideMediaType: row.side_media_type || 'image',
  isActive: Boolean(row.is_active),
  sortOrder: Number(row.sort_order || 0),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const findAllHeroBanners = async ({ activeOnly = false } = {}) => {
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
  const rows = Array.isArray(result) ? result : result?.rows || [];
  return rows.map(mapRow);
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
  const isActive = data.isActive !== undefined ? Boolean(data.isActive) : true;
  const sortOrder = Number.isFinite(Number(data.sortOrder)) ? Number(data.sortOrder) : 0;

  const result = await db.execute(sql`
    INSERT INTO public.hero_banners (
      id, title, subtitle, cta_text, cta_category, text_color,
      bg_image_url, side_media_url, side_media_type, is_active, sort_order
    )
    VALUES (
      ${id}, ${title}, ${subtitle}, ${ctaText}, ${ctaCategory}, ${textColor},
      ${bgImageUrl}, ${sideMediaUrl}, ${sideMediaType}, ${isActive}, ${sortOrder}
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
      bg_image_url = ${bgImageUrl},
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

