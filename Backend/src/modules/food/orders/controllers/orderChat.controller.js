import mongoose from 'mongoose';
import { OrderChatMessage } from '../models/orderChat.model.js';
import { FoodOrder } from '../models/order.model.js';
import { sendResponse, sendError } from '../../../../utils/response.js';

/** GET /orders/:orderId/chat — load last 50 messages */
export async function getOrderChatController(req, res, next) {
    try {
        const { orderId } = req.params;
        const userId = req.user?.userId;
        const role = String(req.user?.role || '').toUpperCase();

        const isMongoId = mongoose.Types.ObjectId.isValid(orderId);
        const query = isMongoId
            ? { $or: [{ _id: orderId }, { orderId }] }
            : { orderId };

        const order = await FoodOrder.findOne(query)
            .select('orderStatus userId restaurantId dispatch').lean();

        if (!order) return sendError(res, 404, 'Order not found');

        // Authorization: only participants
        const isUser = role === 'USER' && String(order.userId) === String(userId);
        const isRestaurant = role === 'RESTAURANT' && String(order.restaurantId) === String(userId);
        const isDriver = role === 'DELIVERY_PARTNER' && String(order.dispatch?.deliveryPartnerId) === String(userId);
        const isAdmin = role === 'ADMIN' || role === 'EMPLOYEE';

        if (!isUser && !isRestaurant && !isDriver && !isAdmin) {
            return sendError(res, 403, 'Not a participant of this order');
        }

        const messages = await OrderChatMessage.find({ orderId: order._id })
            .sort({ createdAt: 1 })
            .limit(50)
            .lean();

        return sendResponse(res, 200, 'Chat loaded', { messages });
    } catch (err) {
        next(err);
    }
}
