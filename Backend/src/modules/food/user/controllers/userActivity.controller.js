import { sendResponse } from '../../../../utils/response.js';
import { ingestUserActivityEvent } from '../../admin/services/userActivityLog.service.js';

const MAX_EVENTS_PER_REQUEST = 50;

export const submitUserActivityEventsController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;
        const requestMeta = { ip: req.ip, userAgent: req.headers['user-agent'] || null };

        const events = Array.isArray(req.body?.events) ? req.body.events : [req.body];
        const trimmed = events.slice(0, MAX_EVENTS_PER_REQUEST);

        await Promise.all(
            trimmed.map((event) =>
                ingestUserActivityEvent({
                    userId,
                    eventType: event?.eventType,
                    metadata: event?.metadata && typeof event.metadata === 'object' ? event.metadata : {},
                    deviceId: event?.deviceId || null,
                    appVersion: event?.appVersion || null,
                    platform: event?.platform || null,
                    ...requestMeta,
                }),
            ),
        );

        return sendResponse(res, 201, 'Activity events recorded', { recorded: trimmed.length });
    } catch (error) {
        next(error);
    }
};
