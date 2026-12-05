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

const stepSchema = new mongoose.Schema(
    {
        title: { type: String, default: '' },
        description: { type: String, default: '' }
    },
    { _id: false }
);

const testimonialSchema = new mongoose.Schema(
    {
        name: { type: String, default: '' },
        role: { type: String, default: '' },
        quote: { type: String, default: '' },
        avatarUrl: { type: String, default: '' }
    },
    { _id: false }
);

const faqSchema = new mongoose.Schema(
    {
        question: { type: String, default: '' },
        answer: { type: String, default: '' }
    },
    { _id: false }
);

const DEFAULT_STATS = [
    { label: 'Happy Customers', value: '50K+' },
    { label: 'Restaurant Partners', value: '2K+' },
    { label: 'Cities Covered', value: '25+' },
    { label: 'Orders Delivered', value: '1M+' }
];

const DEFAULT_STEPS = [
    { title: 'Browse', description: 'Explore restaurants and dishes near you.' },
    { title: 'Order', description: 'Pick your favorites and check out in seconds.' },
    { title: 'Track', description: 'Follow your order in real time as it comes to you.' },
    { title: 'Enjoy', description: 'Your food arrives hot, fresh, and on time.' }
];

const DEFAULT_FAQS = [
    {
        question: 'How fast is delivery?',
        answer: 'Most orders arrive within 30-45 minutes depending on your location and the restaurant.'
    },
    {
        question: 'Is online payment safe?',
        answer: 'Yes, all payments are processed through secure, encrypted payment gateways.'
    },
    {
        question: 'Can I track my order live?',
        answer: 'Yes, you can track your order and delivery partner in real time from the app.'
    }
];

const marketingLandingPageSchema = new mongoose.Schema(
    {
        heroHeadline: { type: String, default: 'Food, Fast. Delivered With Care.' },
        heroSubheadline: {
            type: String,
            default: 'Order from your favorite restaurants and get it delivered to your doorstep in minutes.'
        },
        heroImageUrl: { type: String, default: '' },
        heroCtaText: { type: String, default: 'Order Now' },
        whyChooseImageUrl: { type: String, default: '' },

        userSection: {
            type: ctaSectionSchema,
            default: () => ({
                title: 'Order Great Food',
                description: 'Browse thousands of restaurants near you and get your favorites delivered fast.',
                ctaText: 'Start Ordering'
            })
        },
        restaurantSection: {
            type: ctaSectionSchema,
            default: () => ({
                title: 'Grow Your Restaurant',
                description: 'Partner with us to reach more customers and grow your business online.',
                ctaText: 'Become a Partner'
            })
        },
        driverSection: {
            type: ctaSectionSchema,
            default: () => ({
                title: 'Earn As A Delivery Partner',
                description: 'Deliver on your own schedule and earn with every order you complete.',
                ctaText: 'Start Delivering'
            })
        },

        statsHighlights: { type: [statHighlightSchema], default: () => DEFAULT_STATS },
        howItWorksSteps: { type: [stepSchema], default: () => DEFAULT_STEPS },
        testimonials: { type: [testimonialSchema], default: [] },
        faqs: { type: [faqSchema], default: () => DEFAULT_FAQS },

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
