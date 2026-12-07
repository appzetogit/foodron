import mongoose from 'mongoose';
import { getFssaiSettings } from '../../restaurant/services/fssaiExpiry.service.js';
import { isRestaurantEligibleForAds, toPublicAdView } from '../utils/adVisibility.js';
import { getPublicGourmetRestaurants } from '../services/gourmet.service.js';
import { getLandingSettings } from '../services/landingSettings.service.js';
import { FoodHeroBanner } from '../models/heroBanner.model.js';
import { FoodUnder99Banner } from '../models/under99Banner.model.js';
import { FoodExploreIcon } from '../models/exploreIcon.model.js';
import { FoodRestaurant } from '../../restaurant/models/restaurant.model.js';
import { FoodAdvertisement } from '../../admin/models/advertisement.model.js';
import { sendResponse } from '../../../../utils/response.js';

/** Public hero banners for user home: active only, sorted */
export const getPublicHeroBannersController = async (req, res, next) => {
    try {
        const requestedZoneId =
            typeof req.query?.zoneId === 'string' ? req.query.zoneId.trim() : '';
        const query = { isActive: true };

        if (requestedZoneId) {
            query.$or = [
                { zoneId: requestedZoneId },
                { zoneId: '' },
                { zoneId: null },
                { zoneId: { $exists: false } }
            ];
        }

        const docs = await FoodHeroBanner.find(query)
            .sort({ sortOrder: 1, createdAt: -1 })
            .lean();
        const banners = (docs || []).map((b) => ({
            ...b,
            linkedRestaurants: [],
            imageUrl: b.imageUrl
        }));
        return sendResponse(res, 200, 'Hero banners fetched', { banners });
    } catch (error) {
        next(error);
    }
};

export const getPublicUnder99BannersController = async (req, res, next) => {
    try {
        const docs = await FoodUnder99Banner.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 }).lean();
        return sendResponse(res, 200, 'Under 99 banners fetched', { banners: docs });
    } catch (error) {
        next(error);
    }
};

export const getPublicExploreIconsController = async (req, res, next) => {
    try {
        const docs = await FoodExploreIcon.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 }).lean();
        const items = docs.map(({ targetPath, sortOrder, ...rest }) => ({ ...rest, link: targetPath, order: sortOrder }));
        return sendResponse(res, 200, 'Explore icons fetched', { items });
    } catch (error) {
        next(error);
    }
};


export const getPublicGourmetController = async (req, res, next) => {
    try {
        const docs = await getPublicGourmetRestaurants();
        const restaurants = (docs || []).map((d) => ({
            ...(d.restaurant || {}),
            _id: d.restaurant?._id || d.restaurantId,
            priority: d.priority
        })).filter((r) => r && r._id);
        return sendResponse(res, 200, 'Gourmet restaurants fetched', { restaurants });
    } catch (error) {
        next(error);
    }
};

export const getPublicAdvertisementsController = async (req, res, next) => {
    try {
        const now = new Date();
        const query = {
            status: 'Approved',
            isDeleted: false,
            // Video Promotion is discontinued — never served to users.
            adsType: { $ne: 'Video Promotion' },
            $and: [
                { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
                { $or: [{ endDate: null }, { endDate: { $gte: now } }] }
            ]
        };

        const zoneId = mongoose.Types.ObjectId.isValid(String(req.query.zoneId || ''))
            ? String(req.query.zoneId)
            : null;

        const docs = await FoodAdvertisement.find(query)
            .select('title description adsType imageUrl priority restaurantId restaurantName')
            .sort({ priority: 1, createdAt: -1 })
            .lean();

        // Only show ads of restaurants that can actually take orders for this user right now.
        const restaurants = docs.length
            ? await FoodRestaurant.find({ _id: { $in: [...new Set(docs.map((d) => String(d.restaurantId)))] } })
                .select('restaurantName status isDeleted isActive isAcceptingOrders fssaiExpiry zoneId')
                .lean()
            : [];
        const byId = new Map(restaurants.map((r) => [String(r._id), r]));
        const fssaiSettings = await getFssaiSettings();
        const advertisements = docs
            .filter((d) => isRestaurantEligibleForAds(byId.get(String(d.restaurantId)), { zoneId, fssaiSettings }))
            .map((d) => toPublicAdView(d, byId.get(String(d.restaurantId))));

        return sendResponse(res, 200, 'Public advertisements fetched', { advertisements });
    } catch (error) {
        next(error);
    }
};

// Dedupes repeated track calls for the same (ip, ad, event) within a short window so a script
// hammering this public endpoint can't trivially inflate impressions/clicks. Best-effort only —
// an attacker rotating IPs defeats this, but it stops the trivial "call it in a loop" case.
const AD_TRACK_DEDUPE_MS = 60 * 1000;
const recentAdTracks = new Map();

const isDuplicateAdTrack = (key) => {
    const now = Date.now();
    const last = recentAdTracks.get(key);
    if (last && now - last < AD_TRACK_DEDUPE_MS) return true;
    recentAdTracks.set(key, now);
    if (recentAdTracks.size > 5000) {
        for (const [k, t] of recentAdTracks) {
            if (now - t > AD_TRACK_DEDUPE_MS) recentAdTracks.delete(k);
        }
    }
    return false;
};

/** Public: count an ad impression/click (user app). Only live ads are counted, deduped per IP+ad+event. */
export const trackAdvertisementController = async (req, res, next) => {
    try {
        const { id } = req.params;
        const event = String(req.body?.event || '').toLowerCase();
        const field = event === 'click' ? 'clicks' : event === 'impression' ? 'impressions' : null;
        if (!field || !mongoose.Types.ObjectId.isValid(String(id))) {
            return sendResponse(res, 400, 'Invalid advertisement or event', {});
        }

        const dedupeKey = `${req.ip}:${id}:${field}`;
        if (isDuplicateAdTrack(dedupeKey)) {
            return sendResponse(res, 200, 'Tracked', {});
        }

        await FoodAdvertisement.updateOne(
            { _id: id, status: 'Approved', isDeleted: false },
            { $inc: { [field]: 1 } }
        );
        return sendResponse(res, 200, 'Tracked', {});
    } catch (error) {
        next(error);
    }
};

export const getPublicLandingSettingsController = async (req, res, next) => {
    try {
        const settings = await getLandingSettings();
        const ids = settings?.recommendedRestaurantIds || [];
        let recommendedRestaurants = [];
        if (Array.isArray(ids) && ids.length > 0) {
            recommendedRestaurants = await FoodRestaurant.find({ _id: { $in: ids }, status: 'approved' })
                .select('restaurantName area city profileImage coverImages menuImages slug rating cuisines pureVegRestaurant')
                .sort({ rating: -1 })
                .lean();
        }
        const payload = {
            ...settings,
            headerVideoPublicId: undefined,
            recommendedRestaurantIds: undefined,
            recommendedRestaurants
        };
        return sendResponse(res, 200, 'Landing settings fetched', payload);
    } catch (error) {
        next(error);
    }
};

