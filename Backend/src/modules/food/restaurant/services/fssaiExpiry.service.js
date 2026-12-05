import mongoose from 'mongoose';
import { FoodRestaurant } from '../models/restaurant.model.js';
import { FssaiSettings } from '../../admin/models/fssaiSettings.model.js';
import { FoodNotification } from '../../../../core/notifications/models/notification.model.js';
import { notifyAdminsSafely } from '../../../../core/notifications/firebase.service.js';
import { notifyOwnerWithInbox } from '../../../../core/notifications/ownerInboxNotify.js';
import { computeNotificationExpiresAt } from '../../../../core/notifications/utils/notificationTtl.js';
import { bulkWriteInChunks } from '../../../../core/notifications/utils/bulkWriteChunks.js';

/**
 * FSSAI lifecycle (all day counts are calendar days, server-local midnight):
 *   daysLeft > reminderDays          -> 'valid'
 *   0 <= daysLeft <= reminderDays    -> 'expiring_soon'  (daily reminder to owner + admin)
 *   daysLeft < 0, daysExpired <= graceDays -> 'grace'    (orders still come, each carries a warning)
 *   daysExpired > graceDays          -> 'blocked'        (forced offline, cannot go online until
 *                                                         new FSSAI is submitted AND admin approves)
 * No expiry date saved -> 'unknown' (never blocked).
 */
const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_FSSAI_SETTINGS = { reminderDays: 15, graceDays: 7 };

const startOfDay = (value) => {
    const d = new Date(value);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

const toDateLabel = (value) => {
    const date = value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

let settingsCache = { value: null, at: 0 };

export const invalidateFssaiSettingsCache = () => {
    settingsCache = { value: null, at: 0 };
};

export const getFssaiSettings = async () => {
    if (settingsCache.value && Date.now() - settingsCache.at < 30_000) return settingsCache.value;
    const doc = await FssaiSettings.findOne({}).lean();
    const value = {
        reminderDays: Number.isFinite(doc?.reminderDays) ? doc.reminderDays : DEFAULT_FSSAI_SETTINGS.reminderDays,
        graceDays: Number.isFinite(doc?.graceDays) ? doc.graceDays : DEFAULT_FSSAI_SETTINGS.graceDays,
    };
    settingsCache = { value, at: Date.now() };
    return value;
};

export const updateFssaiSettings = async (body = {}) => {
    const reminderDays = Number(body.reminderDays);
    const graceDays = Number(body.graceDays);
    if (!Number.isInteger(reminderDays) || reminderDays < 1 || reminderDays > 365) {
        const err = new Error('Reminder days must be a whole number between 1 and 365');
        err.statusCode = 400;
        throw err;
    }
    if (!Number.isInteger(graceDays) || graceDays < 0 || graceDays > 90) {
        const err = new Error('Grace days must be a whole number between 0 and 90');
        err.statusCode = 400;
        throw err;
    }
    await FssaiSettings.findOneAndUpdate({}, { $set: { reminderDays, graceDays } }, { upsert: true, new: true });
    invalidateFssaiSettingsCache();
    return getFssaiSettings();
};

/** Pure function: derive FSSAI state from an expiry date + admin settings. */
export const evaluateFssai = (fssaiExpiry, settings = DEFAULT_FSSAI_SETTINGS, now = new Date()) => {
    const expiry = fssaiExpiry ? new Date(fssaiExpiry) : null;
    if (!expiry || Number.isNaN(expiry.getTime())) {
        return { status: 'unknown', isBlocked: false, isExpired: false, daysLeft: null, daysExpired: 0, graceDaysRemaining: null, expiryDate: null };
    }
    const expiryDay = startOfDay(expiry);
    const daysLeft = Math.round((expiryDay - startOfDay(now)) / DAY_MS);
    const base = { daysLeft, expiryDate: expiryDay.toISOString() };
    if (daysLeft >= 0) {
        const status = daysLeft <= settings.reminderDays ? 'expiring_soon' : 'valid';
        return { ...base, status, isBlocked: false, isExpired: false, daysExpired: 0, graceDaysRemaining: null };
    }
    const daysExpired = -daysLeft;
    const graceDaysRemaining = Math.max(0, settings.graceDays - daysExpired);
    const isBlocked = daysExpired > settings.graceDays;
    return {
        ...base,
        status: isBlocked ? 'blocked' : 'grace',
        isBlocked,
        isExpired: true,
        daysExpired,
        // Days of service left after today (0 = last day, tomorrow it stops).
        graceDaysRemaining,
    };
};

const buildMessage = (info, settings) => {
    const label = toDateLabel(info.expiryDate);
    if (info.status === 'expiring_soon') {
        return info.daysLeft === 0
            ? 'Your FSSAI license expires today. Please renew it now to avoid service interruption.'
            : `Your FSSAI license expires in ${info.daysLeft} day${info.daysLeft === 1 ? '' : 's'} (${label}). Please renew it.`;
    }
    if (info.status === 'grace') {
        return `Your FSSAI license expired on ${label}. Your order service will stop in ${info.graceDaysRemaining} day${info.graceDaysRemaining === 1 ? '' : 's'}. Please renew your FSSAI now.`;
    }
    if (info.status === 'blocked') {
        return `Your FSSAI license expired on ${label} and your restaurant has been taken offline. Update your FSSAI details; you can go online after admin approval.`;
    }
    return '';
};

/** Shape sent to restaurant apps (profile + new-order payloads). */
export const buildFssaiInfo = (fssaiExpiry, settings = DEFAULT_FSSAI_SETTINGS, now = new Date()) => {
    const info = evaluateFssai(fssaiExpiry, settings, now);
    return {
        status: info.status,
        isBlocked: info.isBlocked,
        isExpired: info.isExpired,
        expiryDate: info.expiryDate,
        daysLeft: info.daysLeft,
        daysExpired: info.daysExpired,
        graceDaysRemaining: info.graceDaysRemaining,
        message: buildMessage(info, settings),
    };
};

/** Warning attached to every new order while the restaurant is in the grace window. */
export const getFssaiOrderWarning = async (restaurantId) => {
    if (!restaurantId || !mongoose.Types.ObjectId.isValid(String(restaurantId))) return null;
    const doc = await FoodRestaurant.findById(restaurantId).select('fssaiExpiry').lean();
    if (!doc) return null;
    const info = buildFssaiInfo(doc.fssaiExpiry, await getFssaiSettings());
    return info.status === 'grace' ? info : null;
};

export const FSSAI_BLOCKED_MESSAGE =
    'FSSAI license expired. Update your FSSAI details and wait for admin approval to go online.';

/** True when the restaurant's FSSAI is expired beyond the grace window. */
export const isFssaiBlocked = async (restaurantDoc) => {
    if (!restaurantDoc?.fssaiExpiry) return false;
    return evaluateFssai(restaurantDoc.fssaiExpiry, await getFssaiSettings()).isBlocked;
};

const buildSummary = (restaurant, info, settings) => ({
    id: `fssai-${info.status}-${String(restaurant._id)}`,
    restaurantId: String(restaurant._id),
    restaurantName: restaurant.restaurantName || 'Restaurant',
    ownerName: restaurant.ownerName || '',
    ownerPhone: restaurant.ownerPhone || '',
    fssaiNumber: restaurant.fssaiNumber || '',
    fssaiExpiry: info.expiryDate,
    expiryLabel: toDateLabel(info.expiryDate),
    stage: info.status,
    daysLeft: info.daysLeft,
    daysExpired: info.daysExpired,
    graceDaysRemaining: info.graceDaysRemaining,
    title:
        info.status === 'expiring_soon' ? 'FSSAI Expiring Soon'
            : info.status === 'grace' ? 'FSSAI License Expired'
                : 'Restaurant Offline - FSSAI Expired',
    message: adminMessage(restaurant, info),
    createdAt: info.expiryDate || restaurant.updatedAt || restaurant.createdAt,
    path: '/admin/food/restaurants',
});

function adminMessage(restaurant, info) {
    const name = restaurant.restaurantName || 'Restaurant';
    const label = toDateLabel(info.expiryDate);
    if (info.status === 'expiring_soon') {
        return `${name} FSSAI expires on ${label} (${info.daysLeft} day${info.daysLeft === 1 ? '' : 's'} left). Owner: ${restaurant.ownerName || 'N/A'}.`;
    }
    if (info.status === 'grace') {
        return `${name} FSSAI expired on ${label}. Service stops in ${info.graceDaysRemaining} day${info.graceDaysRemaining === 1 ? '' : 's'}. Owner: ${restaurant.ownerName || 'N/A'}.`;
    }
    return `${name} FSSAI expired on ${label}. Restaurant is forced offline until FSSAI is updated and approved.`;
}

/** Approved restaurants that are within the reminder window or already expired. */
const findAffectedRestaurants = async (settings) => {
    const horizon = new Date(startOfDay(new Date()).getTime() + (settings.reminderDays + 1) * DAY_MS);
    return FoodRestaurant.find({
        status: 'approved',
        isDeleted: { $ne: true },
        fssaiExpiry: { $lt: horizon, $ne: null },
    })
        .select('restaurantName ownerName ownerPhone fssaiNumber fssaiExpiry fssaiBlocked isAcceptingOrders updatedAt createdAt')
        .lean();
};

/** Admin panel list: every restaurant that is expiring soon, in grace, or blocked. */
export const listExpiredFssaiRestaurants = async () => {
    const settings = await getFssaiSettings();
    const restaurants = await findAffectedRestaurants(settings);
    return restaurants
        .map((r) => ({ r, info: evaluateFssai(r.fssaiExpiry, settings) }))
        .filter(({ info }) => info.status !== 'valid' && info.status !== 'unknown')
        .sort((a, b) => a.info.daysLeft - b.info.daysLeft)
        .map(({ r, info }) => buildSummary(r, info, settings));
};

const stageKeyOf = (info) =>
    info.status === 'blocked' ? `blocked:${info.expiryDate}` : `${info.status}:${info.expiryDate}:${info.daysLeft}`;

/**
 * Hourly job:
 *  1. Daily reminder / grace notifications (owner inbox+push, admin push+panel) - deduped per stage/day.
 *  2. Past grace -> force offline (fssaiBlocked=true, isAcceptingOrders=false), once.
 *  3. Block flag set but FSSAI renewed (admin approved) -> release block, restore online.
 */
export const syncExpiredFssaiNotifications = async () => {
    const settings = await getFssaiSettings();
    const restaurants = await findAffectedRestaurants(settings);
    const now = new Date();
    const candidates = [];
    let blockedCount = 0;

    for (const r of restaurants) {
        const info = evaluateFssai(r.fssaiExpiry, settings, now);
        if (info.status === 'valid' || info.status === 'unknown') continue;
        const summary = buildSummary(r, info, settings);

        if (info.isBlocked && (!r.fssaiBlocked || r.isAcceptingOrders !== false)) {
            const $set = { fssaiBlocked: true, isAcceptingOrders: false };
            if (!r.fssaiBlocked) $set.fssaiBlockedAt = now;
            await FoodRestaurant.updateOne({ _id: r._id }, { $set });
            blockedCount += 1;
        }

        candidates.push({
            summary,
            restaurantId: String(r._id),
            stageKey: stageKeyOf(info),
            ownerMessage: buildMessage(info, settings),
            ownerTitle:
                info.status === 'expiring_soon' ? 'FSSAI Expiring Soon'
                    : info.status === 'grace' ? 'FSSAI License Expired'
                        : 'You are Offline - FSSAI Expired',
        });
    }

    await releaseRenewedRestaurants(settings);

    if (!candidates.length) return { totalAffected: 0, createdCount: 0, blockedCount };

    const expiresAt = computeNotificationExpiresAt(now);
    const operations = candidates.map(({ summary, restaurantId, stageKey, ownerMessage, ownerTitle }) => ({
        updateOne: {
            filter: {
                ownerType: 'RESTAURANT',
                ownerId: new mongoose.Types.ObjectId(restaurantId),
                source: 'FSSAI_EXPIRY',
                'metadata.stageKey': stageKey,
            },
            update: {
                $setOnInsert: {
                    ownerType: 'RESTAURANT',
                    ownerId: new mongoose.Types.ObjectId(restaurantId),
                    title: ownerTitle,
                    message: ownerMessage,
                    link: '/restaurant/fssai',
                    category: 'compliance',
                    source: 'FSSAI_EXPIRY',
                    metadata: {
                        restaurantId,
                        stageKey,
                        stage: summary.stage,
                        expiryDate: summary.fssaiExpiry,
                        fssaiNumber: summary.fssaiNumber,
                    },
                    isRead: false,
                    readAt: null,
                    dismissedAt: null,
                    createdAt: now,
                    updatedAt: now,
                    expiresAt,
                },
            },
            upsert: true,
        },
    }));

    const writeResult = await bulkWriteInChunks(FoodNotification.collection, operations, { ordered: false });
    const upsertedIds = writeResult?.upsertedIds || {};
    const created = Object.keys(upsertedIds).map((i) => candidates[Number(i)]).filter(Boolean);

    for (const item of created) {
        const { summary, restaurantId, ownerMessage, ownerTitle } = item;
        await notifyOwnerWithInbox(
            { ownerType: 'RESTAURANT', ownerId: restaurantId },
            {
                title: ownerTitle,
                body: ownerMessage,
                skipInbox: true,
                link: '/restaurant/fssai',
                data: {
                    type: `fssai_${summary.stage}`,
                    restaurantId,
                    expiryDate: summary.fssaiExpiry,
                    daysLeft: String(summary.daysLeft),
                    link: '/restaurant/fssai',
                },
            }
        );
        await notifyAdminsSafely({
            title: summary.title,
            body: summary.message,
            data: {
                type: `restaurant_fssai_${summary.stage}`,
                restaurantId,
                expiryDate: summary.fssaiExpiry,
                fssaiNumber: summary.fssaiNumber,
            },
        });
    }

    return { totalAffected: candidates.length, createdCount: created.length, blockedCount };
};

/**
 * Release the FSSAI block for restaurants whose live expiry is no longer past the grace window
 * (admin approved renewed FSSAI, or admin edited the expiry directly). Restores online status.
 * Pass an id to release only that restaurant (used right after admin approval).
 */
export const releaseRenewedRestaurants = async (settings = null, onlyId = null) => {
    const cfg = settings || (await getFssaiSettings());
    const query = { fssaiBlocked: true };
    if (onlyId) query._id = onlyId;
    const blocked = await FoodRestaurant.find(query).select('restaurantName fssaiExpiry').lean();
    let released = 0;
    for (const r of blocked) {
        if (evaluateFssai(r.fssaiExpiry, cfg).isBlocked) continue;
        await FoodRestaurant.updateOne(
            { _id: r._id },
            { $set: { fssaiBlocked: false, isAcceptingOrders: true }, $unset: { fssaiBlockedAt: 1 } }
        );
        released += 1;
        await notifyOwnerWithInbox(
            { ownerType: 'RESTAURANT', ownerId: String(r._id) },
            {
                title: 'FSSAI Approved - You are Online',
                body: 'Your updated FSSAI has been approved. Your restaurant is back online and can receive orders.',
                link: '/restaurant/fssai',
                data: { type: 'fssai_approved', restaurantId: String(r._id), link: '/restaurant/fssai' },
            }
        ).catch(() => {});
        await notifyAdminsSafely({
            title: 'Restaurant Back Online',
            body: `${r.restaurantName || 'Restaurant'} is back online after FSSAI renewal.`,
            data: { type: 'restaurant_fssai_released', restaurantId: String(r._id) },
        }).catch(() => {});
    }
    return released;
};
