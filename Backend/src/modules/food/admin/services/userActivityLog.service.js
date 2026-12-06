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
