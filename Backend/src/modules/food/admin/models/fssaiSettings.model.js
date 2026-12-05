import mongoose from 'mongoose';

/**
 * Singleton: admin-controlled FSSAI expiry policy for restaurants.
 *  - reminderDays: start notifying owner + admin this many days BEFORE expiry.
 *  - graceDays:    after the expiry date, orders keep coming (with a warning on each order)
 *                  for this many days; after that the restaurant is forced offline.
 */
const fssaiSettingsSchema = new mongoose.Schema(
    {
        reminderDays: { type: Number, default: 15, min: 1, max: 365 },
        graceDays: { type: Number, default: 7, min: 0, max: 90 },
    },
    { timestamps: true }
);

export const FssaiSettings = mongoose.model(
    'FssaiSettings',
    fssaiSettingsSchema,
    'food_fssai_settings'
);
