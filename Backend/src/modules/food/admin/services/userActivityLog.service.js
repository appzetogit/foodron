import { FoodUserActivityLog } from '../models/userActivityLog.model.js';
import { logger } from '../../../../utils/logger.js';

/**
 * Fire-and-forget activity log write — never throws, never blocks the
 * caller's own operation (a logging failure must not fail a profile
 * update, address change, or account deletion).
 */
export const recordUserActivity = async ({ userId, eventType, metadata = {}, ip = null, userAgent = null }) => {
    try {
        await FoodUserActivityLog.create({ userId, eventType, metadata, ip, userAgent });
    } catch (e) {
        logger?.warn?.({ err: e, eventType }, 'Failed to record user activity log');
    }
};

// Client-submitted events may ONLY ever land as one of these — never the security/audit event
// types below (login, profile_update, address_*, account_delete, logout), which are recorded
// exclusively by trusted server-side code via recordUserActivity. Without this allowlist a
// client could POST eventType: "login" and forge its own audit trail.
const CLIENT_ALLOWED_EVENT_TYPES = new Set(['screen_view', 'app_event']);

/**
 * Client-submitted events (Flutter screen_view/app_event). Unlike recordUserActivity,
 * this trusts no client-chosen eventType blindly — anything outside the client-allowed set
 * (including server-only types like "login") is mapped to 'app_event' with the original
 * string preserved, since Flutter's event names aren't backend-reviewed and a hard 400 would
 * just drop telemetry on the floor.
 */
export const ingestUserActivityEvent = async ({
    userId,
    eventType,
    metadata = {},
    ip = null,
    userAgent = null,
    deviceId = null,
    appVersion = null,
    platform = null,
}) => {
    const requested = String(eventType || '').trim();
    const resolvedType = CLIENT_ALLOWED_EVENT_TYPES.has(requested) ? requested : 'app_event';
    const resolvedMetadata = resolvedType === 'app_event' && requested !== 'app_event'
        ? { ...metadata, rawType: requested || null }
        : metadata;

    await FoodUserActivityLog.create({
        userId,
        eventType: resolvedType,
        metadata: resolvedMetadata,
        ip,
        userAgent,
        deviceId,
        appVersion,
        platform,
    });
};
