import mongoose from 'mongoose';

const ctaSectionSchema = new mongoose.Schema(
    {
        title: { type: String, default: '' },
        description: { type: String, default: '' },
        imageUrl: { type: String, default: '' },
        ctaText: { type: String, default: '' }
    },
    { _id: false }
);

const statHighlightSchema = new mongoose.Schema(
    {
        label: { type: String, default: '' },
        value: { type: String, default: '' }
    },
    { _id: false }
);

const marketingLandingPageSchema = new mongoose.Schema(
    {
        heroHeadline: { type: String, default: 'Food, Fast. Delivered With Care.' },
        heroSubheadline: {
            type: String,
            default: 'Order from your favorite restaurants and get it delivered to your doorstep in minutes.'
        },
        heroImageUrl: { type: String, default: '' },
        heroCtaText: { type: String, default: 'Order Now' },

        userSection: { type: ctaSectionSchema, default: () => ({}) },
        restaurantSection: { type: ctaSectionSchema, default: () => ({}) },
        driverSection: { type: ctaSectionSchema, default: () => ({}) },

        statsHighlights: { type: [statHighlightSchema], default: [] },

        appStoreUrl: { type: String, default: '' },
        playStoreUrl: { type: String, default: '' },

        isPublished: { type: Boolean, default: true }
    },
    {
        collection: 'food_marketing_landing_page',
        timestamps: true
    }
);

export const FoodMarketingLandingPage = mongoose.model(
    'FoodMarketingLandingPage',
    marketingLandingPageSchema,
    'food_marketing_landing_page'
);
