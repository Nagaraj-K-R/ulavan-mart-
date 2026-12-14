import path from 'node:path';
import crypto from 'node:crypto';
import * as categoryService from '../services/category.service.js';
import { supabase } from '../config/supabase.js';

const CATEGORY_IMAGES_BUCKET = 'category_images';

/**
 * GET /api/v1/categories (Public/Authenticated)
 * Returns active categories for Onboarding, Add Product, and Buyer Discovery
 */
export const getActiveCategories = async (req, res) => {
    try {
        const data = await categoryService.getActiveCategoriesService(req.query?.role);
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return res.status(err.statusCode || 500).json({
            success: false,
            message: err.message || 'Failed to fetch categories.',
        });
    }
};

/**
 * GET /api/v1/admin/categories (Admin Portal)
 */
export const getAllCategoriesAdmin = async (req, res) => {
    try {
        const data = await categoryService.getAllCategoriesAdminService(req.query?.role);
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return res.status(err.statusCode || 500).json({
            success: false,
            message: err.message || 'Failed to fetch admin categories.',
        });
    }
};

/**
 * POST /api/v1/admin/categories (Admin Portal)
 */
export const createCategory = async (req, res) => {
    try {
        const data = await categoryService.createCategoryService(req.body, req.query?.role || req.body?.role);
        return res.status(201).json({
            success: true,
            message: 'Category created successfully.',
            data,
        });
    } catch (err) {
        return res.status(err.statusCode || 500).json({
            success: false,
            message: err.message || 'Failed to create category.',
        });
    }
};

/**
 * PUT /api/v1/admin/categories/:id (Admin Portal)
 */
export const updateCategory = async (req, res) => {
    try {
        const data = await categoryService.updateCategoryService(
            req.params.id,
            req.body,
            req.query?.role || req.body?.role
        );
        return res.status(200).json({
            success: true,
            message: 'Category updated successfully.',
            data,
        });
    } catch (err) {
        return res.status(err.statusCode || 500).json({
            success: false,
            message: err.message || 'Failed to update category.',
        });
    }
};

/**
 * PATCH /api/v1/admin/categories/:id/status (Admin Portal)
 */
export const toggleCategoryStatus = async (req, res) => {
    try {
        const data = await categoryService.toggleCategoryStatusService(
            req.params.id,
            req.body?.isActive,
            req.query?.role || req.body?.role
        );
        return res.status(200).json({
            success: true,
            message: `Category ${data.isActive ? 'activated' : 'deactivated'} successfully.`,
            data,
        });
    } catch (err) {
        return res.status(err.statusCode || 500).json({
            success: false,
            message: err.message || 'Failed to update category status.',
        });
    }
};

/**
 * POST /api/v1/admin/categories/upload-image (Admin Portal)
 * Uploads a category thumbnail image to Supabase Storage 'category_images' bucket
 */
export const uploadCategoryImage = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No image file provided.' });
        }
        const ext = path.extname(req.file.originalname || '').toLowerCase() || '.jpg';
        const safeExt = ext.replace(/[^a-z0-9.]/g, '') || '.jpg';
        const fileName = `cat_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${safeExt}`;

        const { data: bucket } = await supabase.storage.getBucket(CATEGORY_IMAGES_BUCKET);
        if (!bucket) {
            await supabase.storage.createBucket(CATEGORY_IMAGES_BUCKET, { public: true });
        }

        const { error: uploadErr } = await supabase.storage
            .from(CATEGORY_IMAGES_BUCKET)
            .upload(fileName, req.file.buffer, {
                contentType: req.file.mimetype || 'image/jpeg',
                upsert: true,
            });

        if (uploadErr) {
            return res.status(500).json({
                success: false,
                message: `Failed to upload category image: ${uploadErr.message}`,
            });
        }

        const { data: pub } = supabase.storage
            .from(CATEGORY_IMAGES_BUCKET)
            .getPublicUrl(fileName);

        return res.status(201).json({
            success: true,
            url: pub?.publicUrl || '',
            fileName,
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: err.message || 'Failed to upload category image.',
        });
    }
};

/**
 * DELETE /api/v1/admin/categories/:id (Admin Portal)
 */
export const deleteCategory = async (req, res) => {
    try {
        const data = await categoryService.deleteCategoryService(
            req.params.id,
            req.query?.role || req.body?.role
        );
        return res.status(200).json({
            success: true,
            message: 'Category deleted from database.',
            data,
        });
    } catch (err) {
        return res.status(err.statusCode || 500).json({
            success: false,
            message: err.message || 'Failed to delete category.',
        });
    }
};