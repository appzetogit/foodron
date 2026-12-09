import mongoose from 'mongoose';

const ACTIVE_ORDER_STATUSES = new Set([
    'placed', 'created', 'cod_pending', 'confirmed', 'preparing',
    'ready_for_pickup', 'picked_up',
]);

const msgSchema = new mongoose.Schema({
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodOrder', required: true, index: true },
    orderRef: { type: String, index: true }, // human-readable orderId e.g. FOD-XXXXX
    senderRole: { type: String, enum: ['user', 'restaurant', 'driver'], required: true },
    recipientRole: { type: String, enum: ['user', 'restaurant', 'driver'], default: null },
    senderId: { type: mongoose.Schema.Types.ObjectId, required: true },
    senderName: { type: String, default: '' },
    text: { type: String, required: true, maxlength: 500, trim: true },
    createdAt: { type: Date, default: Date.now, index: true },
}, { _id: true, timestamps: false });

// TTL: auto-delete messages 7 days after creation
msgSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 3600 });

export const OrderChatMessage = mongoose.model('OrderChatMessage', msgSchema, 'order_chat_messages');
export { ACTIVE_ORDER_STATUSES };
