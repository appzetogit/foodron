import { FoodMarketingLandingPage } from '../models/marketingLandingPage.model.js';

const isBlank = (value) => value === undefined || value === null || value === '';

/** Fills only genuinely-empty fields on an old doc with the schema's defaults; never touches fields already set. */
const backfillBlankFields = (doc, defaults) => {
    const patch = {};
    for (const key of ['heroHeadline', 'heroSubheadline', 'heroCtaText']) {
        if (isBlank(doc[key])) patch[key] = defaults[key];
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
    if (!Array.isArray(doc.statsHighlights) || doc.statsHighlights.length === 0) {
        patch.statsHighlights = defaults.statsHighlights;
    }
    if (!Array.isArray(doc.howItWorksSteps) || doc.howItWorksSteps.length === 0) {
        patch.howItWorksSteps = defaults.howItWorksSteps;
    }
    if (!Array.isArray(doc.faqs) || doc.faqs.length === 0) {
        patch.faqs = defaults.faqs;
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
