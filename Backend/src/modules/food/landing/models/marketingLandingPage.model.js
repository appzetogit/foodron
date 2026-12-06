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

const featureHighlightSchema = new mongoose.Schema(
    {
        icon: { type: String, default: 'zap' },
        title: { type: String, default: '' },
        subtitle: { type: String, default: '' }
    },
    { _id: false }
);

const stepSchema = new mongoose.Schema(
    {
        title: { type: String, default: '' },
        description: { type: String, default: '' },
        imageUrl: { type: String, default: '' }
    },
    { _id: false }
);

const testimonialSchema = new mongoose.Schema(
    {
        name: { type: String, default: '' },
        role: { type: String, default: '' },
        quote: { type: String, default: '' },
        avatarUrl: { type: String, default: '' },
        rating: { type: Number, default: 5 }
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
    { label: 'Happy Customers', value: '1M+' },
    { label: 'Restaurant Partners', value: '2K+' },
    { label: 'Cities Covered', value: '25+' },
    { label: 'Orders Delivered', value: '5M+' }
];

const DEFAULT_FEATURES = [
    { icon: 'zap', title: 'Super Fast Delivery', subtitle: 'In Minutes' },
    { icon: 'shield', title: '100% Safe & Secure', subtitle: 'Your Data Our Priority' },
    { icon: 'store', title: 'Wide Restaurant Choice', subtitle: 'From Local to Premium' },
    { icon: 'card', title: 'Easy & Flexible Payments', subtitle: 'UPI, Cards & More' }
];

const DEFAULT_WHY_CHOOSE_POINTS = [
    'Real-time Order Tracking',
    'Exclusive Offers & Discounts',
    'Multi-Cuisine Options',
    '24x7 Customer Support'
];

const DEFAULT_STEPS = [
    {
        title: 'Choose Food',
        description: 'Browse from top restaurants and select your favorite dishes.',
        imageUrl: '/uploads/food/marketing-landing/step-choose-food.webp'
    },
    {
        title: 'Place Order',
        description: 'Add to cart and confirm your order.',
        imageUrl: '/uploads/food/marketing-landing/step-place-order.webp'
    },
    {
        title: 'Get It Delivered',
        description: 'Relax! Your food is on the way.',
        imageUrl: '/uploads/food/marketing-landing/step-delivery.webp'
    }
];

const DEFAULT_TESTIMONIALS = [
    {
        name: 'Rohit Sharma',
        role: 'Regular Customer',
        quote: 'Super fast delivery and amazing taste! Fudron is the best!',
        avatarUrl: '/uploads/food/marketing-landing/avatar-rohit.webp',
        rating: 5
    },
    {
        name: 'Priya Singh',
        role: 'Food Lover',
        quote: 'Easy to order and great offers. Highly recommended!',
        avatarUrl: '/uploads/food/marketing-landing/avatar-priya.webp',
        rating: 5
    },
    {
        name: 'Aman Verma',
        role: 'Verified User',
        quote: 'My go-to app for food delivery. ❤️',
        avatarUrl: '/uploads/food/marketing-landing/avatar-aman.webp',
        rating: 5
    }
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
        heroBadgeText: { type: String, default: 'Fastest Food Delivery' },
        heroHeadline: { type: String, default: 'Delicious Food Delivered Fast!' },
        heroSubheadline: {
            type: String,
            default: 'Order from your favorite restaurants and get it delivered at your doorstep.'
        },
        heroImageUrl: { type: String, default: '/uploads/food/marketing-landing/hero-food.webp' },
        heroCtaText: { type: String, default: 'Order Now' },
        heroSecondaryCtaText: { type: String, default: 'Watch Video' },
        heroVideoUrl: { type: String, default: '' },
        heroTagline: { type: String, default: 'Good Food, Good Mood!' },

        featureHighlights: { type: [featureHighlightSchema], default: () => DEFAULT_FEATURES },

        whyChooseEyebrow: { type: String, default: 'Why Choose Fudron?' },
        whyChooseHeadline: { type: String, default: 'A Better Food Delivery Experience' },
        whyChooseDescription: {
            type: String,
            default: 'We bring your favorite food closer to you with fast delivery, great offers and a seamless experience.'
        },
        whyChoosePoints: { type: [String], default: () => DEFAULT_WHY_CHOOSE_POINTS },
        whyChooseCtaText: { type: String, default: 'Explore More' },
        whyChooseImageUrl: { type: String, default: '/uploads/food/marketing-landing/why-choose-rider.webp' },

        howItWorksEyebrow: { type: String, default: 'How It Works?' },
        howItWorksHeadline: { type: String, default: 'Order in 3 Easy Steps' },
        howItWorksLeftDecorUrl: { type: String, default: '/uploads/food/marketing-landing/decor-pizza.webp' },
        howItWorksRightDecorUrl: { type: String, default: '/uploads/food/marketing-landing/decor-biryani.webp' },
        howItWorksSteps: { type: [stepSchema], default: () => DEFAULT_STEPS },

        popularRestaurantsEyebrow: { type: String, default: 'Popular Restaurants' },
        popularRestaurantsHeadline: { type: String, default: 'Top Picks for You' },
        popularRestaurantsCtaText: { type: String, default: 'View All Restaurants' },

        testimonialsEyebrow: { type: String, default: 'What Our Customers Say' },
        testimonialsHeadline: { type: String, default: 'Loved by Millions' },
        testimonials: { type: [testimonialSchema], default: () => DEFAULT_TESTIMONIALS },

        downloadAppHeadline: { type: String, default: 'Download Fudron App Today!' },
        downloadAppDescription: { type: String, default: 'Get exclusive offers and enjoy faster delivery.' },
        downloadAppImageUrl: { type: String, default: '' },
        appStoreUrl: { type: String, default: 'https://apps.apple.com' },
        playStoreUrl: { type: String, default: 'https://play.google.com/store' },

        contactPhone: { type: String, default: '+91 98765 43210' },
        contactEmail: { type: String, default: 'support@fudron.in' },
        footerTagline: { type: String, default: 'Good Food, Good Mood!' },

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
        faqs: { type: [faqSchema], default: () => DEFAULT_FAQS },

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
