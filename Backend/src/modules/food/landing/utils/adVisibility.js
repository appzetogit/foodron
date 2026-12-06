import { evaluateFssai, DEFAULT_FSSAI_SETTINGS } from '../../restaurant/services/fssaiExpiry.service.js';

/**
 * Can this restaurant's ad be shown to customers right now?
 * Hidden when the restaurant is not approved, deleted/inactive, offline (not accepting orders),
 * FSSAI-blocked, or (when the user's zone is known) outside the user's zone.
 */
export function isRestaurantEligibleForAds(restaurant, { zoneId = null, fssaiSettings = DEFAULT_FSSAI_SETTINGS, now = new Date() } = {}) {
    if (!restaurant) return false;
    if (restaurant.status !== 'approved') return false;
    if (restaurant.isDeleted === true || restaurant.isActive === false) return false;
    if (restaurant.isAcceptingOrders === false) return false;
    if (restaurant.fssaiExpiry && evaluateFssai(restaurant.fssaiExpiry, fssaiSettings, now).isBlocked) return false;
    if (zoneId && String(restaurant.zoneId || '') !== String(zoneId)) return false;
    return true;
}

/** Only what the user app needs - no billing windows, commission %, emails. */
export function toPublicAdView(ad, restaurant) {
    return {
        _id: String(ad._id),
        title: ad.title,
        description: ad.description || '',
        adsType: ad.adsType,
        imageUrl: ad.imageUrl || '',
        priority: ad.priority || '2',
        restaurantId: String(ad.restaurantId),
        restaurantName: restaurant?.restaurantName || ad.restaurantName || '',
    };
}
