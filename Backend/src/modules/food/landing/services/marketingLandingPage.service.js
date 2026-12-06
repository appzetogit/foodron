import { FoodMarketingLandingPage } from '../models/marketingLandingPage.model.js';

const isBlank = (value) => value === undefined || value === null || value === '';

const SCALAR_BACKFILL_KEYS = [
    'heroBadgeText',
    'heroHeadline',
    'heroSubheadline',
    'heroImageUrl',
    'heroCtaText',
    'heroSecondaryCtaText',
    'heroTagline',
    'whyChooseEyebrow',
    'whyChooseHeadline',
    'whyChooseDescription',
    'whyChooseCtaText',
    'whyChooseImageUrl',
    'howItWorksEyebrow',
    'howItWorksHeadline',
    'howItWorksLeftDecorUrl',
    'howItWorksRightDecorUrl',
    'popularRestaurantsEyebrow',
    'popularRestaurantsHeadline',
    'popularRestaurantsCtaText',
    'testimonialsEyebrow',
    'testimonialsHeadline',
    'downloadAppHeadline',
    'downloadAppDescription',
    'appStoreUrl',
    'playStoreUrl',
    'contactPhone',
    'contactEmail',
    'footerTagline'
];

const ARRAY_BACKFILL_KEYS = [
    'featureHighlights',
    'whyChoosePoints',
    'statsHighlights',
    'howItWorksSteps',
    'testimonials',
    'faqs'
];

/** Fills only genuinely-empty fields on an existing doc with schema defaults; never overwrites non-empty admin values. */
const backfillBlankFields = (doc, defaults) => {
    const patch = {};
    for (const key of SCALAR_BACKFILL_KEYS) {
        if (isBlank(doc[key]) && !isBlank(defaults[key])) {
            patch[key] = defaults[key];
        }
    }
    for (const key of ['userSection', 'restaurantSection', 'driverSection']) {
        const current = doc[key] || {};
        const defaultSection = defaults[key];
        const sectionPatch = {};
        for (const field of ['title', 'description', 'ctaText']) {
            if (isBlank(current[field])) sectionPatch[field] = defaultSection[field];
        }
        if (Object.keys(sectionPatch).length > 0) {
            patch[key] = { ...current, ...sectionPatch };
        }
    }
    for (const key of ARRAY_BACKFILL_KEYS) {
        if (!Array.isArray(doc[key]) || doc[key].length === 0) {
            patch[key] = defaults[key];
        }
    }
    return patch;
};

export const getMarketingLandingPage = async () => {
    let doc = await FoodMarketingLandingPage.findOne().lean();
    if (!doc) {
        doc = (await FoodMarketingLandingPage.create({})).toObject();
        return doc;
    }

    const defaults = new FoodMarketingLandingPage({}).toObject();
    const patch = backfillBlankFields(doc, defaults);
    if (Object.keys(patch).length > 0) {
        doc = await FoodMarketingLandingPage.findOneAndUpdate({ _id: doc._id }, patch, { new: true }).lean();
    }
    return doc;
};

export const updateMarketingLandingPage = async (payload) => {
    const doc = await FoodMarketingLandingPage.findOneAndUpdate({}, payload, {
        new: true,
        upsert: true
    }).lean();
    return doc;
};
