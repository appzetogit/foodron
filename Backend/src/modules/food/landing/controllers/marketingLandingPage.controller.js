import {
    getMarketingLandingPage,
    updateMarketingLandingPage
} from '../services/marketingLandingPage.service.js';
import { uploadImageBufferDetailed } from '../../../../services/upload.service.js';
import { sendResponse } from '../../../../utils/response.js';
import { ValidationError } from '../../../../core/auth/errors.js';

export const getPublicMarketingLandingController = async (req, res, next) => {
    try {
        const data = await getMarketingLandingPage();
        return sendResponse(res, 200, 'Landing page fetched successfully', data);
    } catch (error) {
        next(error);
    }
};

export const getAdminMarketingLandingController = async (req, res, next) => {
    try {
        const data = await getMarketingLandingPage();
        return sendResponse(res, 200, 'Landing page fetched successfully', data);
    } catch (error) {
        next(error);
    }
};

const ALLOWED_FIELDS = [
    'heroHeadline',
    'heroSubheadline',
    'heroImageUrl',
    'heroCtaText',
    'whyChooseImageUrl',
    'userSection',
    'restaurantSection',
    'driverSection',
    'statsHighlights',
    'howItWorksSteps',
    'testimonials',
    'faqs',
    'appStoreUrl',
    'playStoreUrl',
    'isPublished'
];

export const updateAdminMarketingLandingController = async (req, res, next) => {
    try {
        const body = req.body || {};
        const payload = {};
        for (const key of ALLOWED_FIELDS) {
            if (Object.prototype.hasOwnProperty.call(body, key)) {
                payload[key] = body[key];
            }
        }
        const data = await updateMarketingLandingPage(payload);
        return sendResponse(res, 200, 'Landing page updated', data);
    } catch (error) {
        next(error);
    }
};

const FLAT_IMAGE_SLOTS = new Set(['heroImageUrl', 'whyChooseImageUrl']);
const IMAGE_SLOTS = new Set([...FLAT_IMAGE_SLOTS, 'userSection', 'restaurantSection', 'driverSection']);

export const uploadMarketingLandingImageController = async (req, res, next) => {
    try {
        if (!req.file) {
            throw new ValidationError('No file uploaded');
        }
        const slot = req.body?.slot;
        if (!slot || !IMAGE_SLOTS.has(slot)) {
            throw new ValidationError('A valid slot is required');
        }

        const uploadResult = await uploadImageBufferDetailed(req.file.buffer, 'food/marketing-landing');

        const current = await getMarketingLandingPage();
        const payload = FLAT_IMAGE_SLOTS.has(slot)
            ? { [slot]: uploadResult.secure_url }
            : { [slot]: { ...current[slot], imageUrl: uploadResult.secure_url } };

        const data = await updateMarketingLandingPage(payload);
        return sendResponse(res, 201, 'Image uploaded', data);
    } catch (error) {
        next(error);
    }
};
