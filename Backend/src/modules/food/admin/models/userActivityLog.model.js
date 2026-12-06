import mongoose from 'mongoose';

const userActivityLogSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodUser', required: true, index: true },
        eventType: {
            type: String,
            required: true,
            enum: [
                'login',
                'logout',
                'profile_update',
                'address_create',
                'address_update',
                'address_delete',
                'address_set_default',
                'account_delete',
                'screen_view',
                'app_event',
            ],
            index: true,
        },
        metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
        ip: { type: String, trim: true, default: null },
        userAgent: { type: String, trim: true, default: null },
        deviceId: { type: String, trim: true, default: null },
        appVersion: { type: String, trim: true, default: null },
        platform: { type: String, trim: true, default: null },
    },
    { timestamps: true, collection: 'food_user_activity_logs' }
);

userActivityLogSchema.index({ userId: 1, createdAt: -1 });
userActivityLogSchema.index({ userId: 1, eventType: 1, createdAt: -1 });
userActivityLogSchema.index({ eventType: 1, createdAt: -1 });
// screen_view rows are high-volume and low long-term value — self-expire after 90 days.
// All other event types (login, profile/address changes, account deletion) are security/audit
// relevant and are kept forever, same collection, same code paths.
userActivityLogSchema.index(
    { createdAt: 1 },
    { expireAfterSeconds: 60 * 60 * 24 * 90, partialFilterExpression: { eventType: 'screen_view' } }
);

export const FoodUserActivityLog = mongoose.model(
    'FoodUserActivityLog',
    userActivityLogSchema,
    'food_user_activity_logs'
);
