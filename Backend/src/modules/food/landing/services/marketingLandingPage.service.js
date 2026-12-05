import { FoodMarketingLandingPage } from '../models/marketingLandingPage.model.js';

export const getMarketingLandingPage = async () => {
    let doc = await FoodMarketingLandingPage.findOne().lean();
    if (!doc) {
        doc = (await FoodMarketingLandingPage.create({})).toObject();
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
