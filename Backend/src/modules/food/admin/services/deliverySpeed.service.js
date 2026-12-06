import { FoodOrder } from '../../orders/models/order.model.js';
import { getCache, setCache } from '../../../../utils/cacheManager.js';

// shortcut: min orders is a constant, make it an admin setting if ops wants to tune it.
export const MIN_ORDERS_FOR_SPEED = 10;
// Legs longer than this are treated as bad data (rider forgot to tap "delivered"), not speed.
const MAX_LEG_MINUTES = 180;
const CACHE_TTL_MS = 60 * 1000;

const round1 = (n) => Math.round(n * 10) / 10;

/**
 * Delivery speed per partner = average of (deliveredAt - pickedUpAt), i.e. the customer leg only,
 * so slow restaurant prep does not count against the rider.
 * One aggregation for all partners (indexed on orderStatus + deliveredAt), cached 60s.
 * days = rolling window (0 = all time).
 */
export async function getPartnerSpeedStats(days = 30) {
    const windowDays = Math.max(0, Math.min(3650, Number(days) || 0));
    const cacheKey = `delivery_speed_stats_${windowDays}`;
    const cached = getCache(cacheKey);
    if (cached) return cached;

    const deliveredAt = windowDays > 0
        ? { $gte: new Date(Date.now() - windowDays * 86400000) }
        : { $ne: null };

    const rows = await FoodOrder.aggregate([
        {
            $match: {
                orderStatus: 'delivered',
                orderType: 'food',
                'dispatch.deliveryPartnerId': { $ne: null },
                'deliveryState.pickedUpAt': { $ne: null },
                'deliveryState.deliveredAt': deliveredAt,
            },
        },
        {
            $project: {
                partnerId: '$dispatch.deliveryPartnerId',
                minutes: { $divide: [{ $subtract: ['$deliveryState.deliveredAt', '$deliveryState.pickedUpAt'] }, 60000] },
            },
        },
        { $match: { minutes: { $gt: 0, $lte: MAX_LEG_MINUTES } } },
        { $group: { _id: '$partnerId', orders: { $sum: 1 }, avgMinutes: { $avg: '$minutes' } } },
    ]);

    const map = new Map();
    const qualified = [];
    for (const r of rows) {
        const entry = {
            orders: r.orders,
            avgMinutes: round1(r.avgMinutes),
            qualified: r.orders >= MIN_ORDERS_FOR_SPEED,
            rank: null,
            badge: null,
        };
        map.set(String(r._id), entry);
        if (entry.qualified) qualified.push(entry);
    }

    qualified.sort((a, b) => a.avgMinutes - b.avgMinutes);
    const median = qualified.length ? qualified[Math.floor((qualified.length - 1) / 2)].avgMinutes : null;
    qualified.forEach((e, i) => {
        e.rank = i + 1;
        if (e.rank <= 3) e.badge = 'top';
        else if (e.avgMinutes <= median) e.badge = 'fast';
    });

    const result = { map, qualifiedCount: qualified.length, days: windowDays, minOrders: MIN_ORDERS_FOR_SPEED };
    setCache(cacheKey, result, CACHE_TTL_MS);
    return result;
}

/** Order partner ids by speed. Qualified (>= min orders) first, then the rest by order count. */
export function sortIdsBySpeed(ids, speedMap, direction = 'fastest') {
    const dir = direction === 'slowest' ? -1 : 1;
    const info = (id) => speedMap.get(String(id));
    return [...ids].sort((a, b) => {
        const x = info(a);
        const y = info(b);
        const xq = x?.qualified ? 1 : 0;
        const yq = y?.qualified ? 1 : 0;
        if (xq !== yq) return yq - xq;
        if (xq) return (x.avgMinutes - y.avgMinutes) * dir;
        return (y?.orders || 0) - (x?.orders || 0);
    });
}
