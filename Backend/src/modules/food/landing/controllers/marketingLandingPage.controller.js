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
    'heroBadgeText',
    'heroHeadline',
    'heroSubheadline',
    'heroImageUrl',
    'heroCtaText',
    'heroSecondaryCtaText',
    'heroVideoUrl',
    'heroTagline',
    'featureHighlights',
    'whyChooseEyebrow',
    'whyChooseHeadline',
    'whyChooseDescription',
    'whyChoosePoints',
    'whyChooseCtaText',
    'whyChooseImageUrl',
    'howItWorksEyebrow',
    'howItWorksHeadline',
    'howItWorksLeftDecorUrl',
    'howItWorksRightDecorUrl',
    'howItWorksSteps',
    'popularRestaurantsEyebrow',
    'popularRestaurantsHeadline',
    'popularRestaurantsCtaText',
    'testimonialsEyebrow',
    'testimonialsHeadline',
    'testimonials',
    'downloadAppHeadline',
    'downloadAppDescription',
    'downloadAppImageUrl',
    'appStoreUrl',
    'playStoreUrl',
    'contactPhone',
    'contactEmail',
    'footerTagline',
    'userSection',
    'restaurantSection',
    'driverSection',
    'statsHighlights',
    'faqs',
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

const FLAT_IMAGE_SLOTS = new Set([
    'heroImageUrl',
    'whyChooseImageUrl',
    'howItWorksLeftDecorUrl',
    'howItWorksRightDecorUrl',
    'downloadAppImageUrl'
]);
const SECTION_IMAGE_SLOTS = new Set(['userSection', 'restaurantSection', 'driverSection']);

const parseIndexedSlot = (slot) => {
    const match = String(slot || '').match(/^(howItWorksSteps|testimonials)\.(\d+)$/);
    if (!match) return null;
    return { key: match[1], index: Number(match[2]) };
};

export const uploadMarketingLandingImageController = async (req, res, next) => {
    try {
        if (!req.file) {
            throw new ValidationError('No file uploaded');
        }
        const slot = req.body?.slot;
        const indexed = parseIndexedSlot(slot);
        if (!slot || (!FLAT_IMAGE_SLOTS.has(slot) && !SECTION_IMAGE_SLOTS.has(slot) && !indexed)) {
            throw new ValidationError('A valid slot is required');
        }

        const uploadResult = await uploadImageBufferDetailed(req.file.buffer, 'food/marketing-landing');
        const current = await getMarketingLandingPage();

        let payload;
        if (FLAT_IMAGE_SLOTS.has(slot)) {
            payload = { [slot]: uploadResult.secure_url };
        } else if (SECTION_IMAGE_SLOTS.has(slot)) {
            payload = { [slot]: { ...current[slot], imageUrl: uploadResult.secure_url } };
        } else {
            const list = Array.isArray(current[indexed.key]) ? [...current[indexed.key]] : [];
            if (indexed.index < 0 || indexed.index >= list.length) {
                throw new ValidationError('Invalid item index for image slot');
            }
            const fieldName = indexed.key === 'testimonials' ? 'avatarUrl' : 'imageUrl';
            list[indexed.index] = { ...list[indexed.index], [fieldName]: uploadResult.secure_url };
            payload = { [indexed.key]: list };
        }

        const data = await updateMarketingLandingPage(payload);
        return sendResponse(res, 201, 'Image uploaded', data);
    } catch (error) {
        next(error);
    }
};
