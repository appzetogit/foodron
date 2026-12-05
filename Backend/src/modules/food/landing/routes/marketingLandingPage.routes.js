import express from 'express';
import { upload } from '../../../../middleware/upload.js';
import {
    getPublicMarketingLandingController,
    getAdminMarketingLandingController,
    updateAdminMarketingLandingController,
    uploadMarketingLandingImageController
} from '../controllers/marketingLandingPage.controller.js';
import { cacheResponse } from '../../../../middleware/cache.js';
import { authMiddleware, checkPermission } from '../../../../core/auth/auth.middleware.js';
import { requireRoles } from '../../../../core/roles/role.middleware.js';
import { invalidateLandingCacheOnSuccess } from '../landingCache.js';

const router = express.Router();

const MARKETING_LANDING_PERM = 'food::banner_settings::marketing_landing';
const adminMarketingLanding = (action) => [
    authMiddleware,
    requireRoles('ADMIN', 'EMPLOYEE'),
    checkPermission(MARKETING_LANDING_PERM, action)
];

// Public landing page content (no auth required).
router.get(
    '/marketing-landing-page/public',
    cacheResponse(300, 'marketing_landing_page'),
    getPublicMarketingLandingController
);

// Admin management.
router.get('/marketing-landing-page/admin', ...adminMarketingLanding('view'), getAdminMarketingLandingController);
router.patch(
    '/marketing-landing-page/admin',
    ...adminMarketingLanding('edit'),
    invalidateLandingCacheOnSuccess('marketing_landing_page'),
    updateAdminMarketingLandingController
);
router.post(
    '/marketing-landing-page/admin/image',
    ...adminMarketingLanding('edit'),
    upload.single('file'),
    invalidateLandingCacheOnSuccess('marketing_landing_page'),
    uploadMarketingLandingImageController
);

export default router;
