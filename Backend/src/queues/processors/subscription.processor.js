import { logger } from '../../utils/logger.js';
import * as subscriptionService from '../../modules/food/admin/services/subscriptionPlan.service.js';
import { syncExpiredFssaiNotifications } from '../../modules/food/restaurant/services/fssaiExpiry.service.js';

/**
 * BullMQ processor for Subscription lifecycle management.
 * Also runs the FSSAI expiry sweep (reminders, grace, forced-offline) on the
 * same hourly cadence — no need for a separate queue/worker for a job this light.
 * @param {import('bullmq').Job} job
 */
export const processSubscriptionJob = async (job) => {
    const action = job?.data?.action || 'CHECK_EXPIRY';

    logger.info(`[BullMQ:subscription] action=${action} jobId=${job.id}`);

    try {
        if (action === 'CHECK_EXPIRY') {
            const results = await subscriptionService.processSubscriptionExpiry();
            return { processed: true, ...results };
        }
        if (action === 'CHECK_FSSAI_EXPIRY') {
            const results = await syncExpiredFssaiNotifications();
            return { processed: true, ...results };
        }
    } catch (err) {
        logger.error(`[BullMQ:subscription] Job ${job.id} failed: ${err.message}`);
        throw err;
    }

    return { processed: false, reason: 'unknown_action' };
};
