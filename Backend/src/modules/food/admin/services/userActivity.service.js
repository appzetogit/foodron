import mongoose from 'mongoose';
import { FoodUserActivityLog } from '../models/userActivityLog.model.js';
import { getCache, setCache } from '../../../../utils/cacheManager.js';

const DASHBOARD_ACTIVITY_CACHE_TTL_MS = 5 * 60 * 1000;

export async function getUserActivityTimeline(userId, query = {}) {
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
        return { logs: [], total: 0, page: 1, limit: 20 };
    }

    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const match = { userId: new mongoose.Types.ObjectId(userId) };

    if (query.eventType) {
        match.eventType = query.eventType;
    }
    if (query.startDate || query.endDate) {
        match.createdAt = {};
        if (query.startDate) match.createdAt.$gte = new Date(query.startDate);
        if (query.endDate) match.createdAt.$lte = new Date(query.endDate);
    }

    const [logs, total] = await Promise.all([
        FoodUserActivityLog.find(match)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        FoodUserActivityLog.countDocuments(match),
    ]);

    return { logs, total, page, limit };
}

export async function getUserLoginStats(userId) {
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
        return { totalLogins: 0, firstLogin: null, lastLogin: null, distinctIpCount: 0 };
    }

    const match = { userId: new mongoose.Types.ObjectId(userId), eventType: 'login' };

    const [agg] = await FoodUserActivityLog.aggregate([
        { $match: match },
        {
            $group: {
                _id: null,
                totalLogins: { $sum: 1 },
                firstLogin: { $min: '$createdAt' },
                lastLogin: { $max: '$createdAt' },
                distinctIps: { $addToSet: '$ip' },
            },
        },
    ]);

    if (!agg) {
        return { totalLogins: 0, firstLogin: null, lastLogin: null, distinctIpCount: 0 };
    }

    return {
        totalLogins: agg.totalLogins,
        firstLogin: agg.firstLogin,
        lastLogin: agg.lastLogin,
        distinctIpCount: (agg.distinctIps || []).filter(Boolean).length,
    };
}

export async function getActivityDashboardStats() {
    const cacheKey = 'food:admin:activity-dashboard-stats';
    const cached = getCache(cacheKey);
    if (cached) return cached;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const last7Days = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);

    const [loginsToday, screenViewsToday, dauAgg, loginTrend] = await Promise.all([
        FoodUserActivityLog.countDocuments({ eventType: 'login', createdAt: { $gte: startOfToday } }),
        FoodUserActivityLog.countDocuments({ eventType: 'screen_view', createdAt: { $gte: startOfToday } }),
        FoodUserActivityLog.aggregate([
            { $match: { eventType: 'login', createdAt: { $gte: startOfToday } } },
            { $group: { _id: '$userId' } },
            { $count: 'activeUsers' },
        ]),
        FoodUserActivityLog.aggregate([
            { $match: { eventType: 'login', createdAt: { $gte: last7Days } } },
            {
                $group: {
                    _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' }, day: { $dayOfMonth: '$createdAt' } },
                    count: { $sum: 1 },
                },
            },
            { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } },
        ]),
    ]);

    const result = {
        dailyActiveUsers: dauAgg?.[0]?.activeUsers || 0,
        loginsToday,
        screenViewsToday,
        loginTrend: loginTrend.map((d) => ({
            date: `${d._id.year}-${String(d._id.month).padStart(2, '0')}-${String(d._id.day).padStart(2, '0')}`,
            count: d.count,
        })),
    };

    setCache(cacheKey, result, DASHBOARD_ACTIVITY_CACHE_TTL_MS);
    return result;
}
