import express from 'express';
import { getOrderChatController } from '../controllers/orderChat.controller.js';

const router = express.Router();

// Shared chat history for restaurant and delivery partners
router.get('/:orderId/chat', getOrderChatController);

export default router;
