import { Router } from 'express';

import { orderController } from '../controllers/orderController';
import { authenticateToken, requireAdmin } from '../middlewares/auth.middleware';

const router = Router();

// Cart routes
router.get('/cart', authenticateToken, (req, res, next) => orderController.getCart(req, res, next));
router.post('/cart/items', authenticateToken, (req, res, next) => orderController.addToCart(req, res, next));
router.put('/cart/items/:productId', authenticateToken, (req, res, next) => orderController.updateCartItem(req, res, next));
router.delete('/cart/items/:productId', authenticateToken, (req, res, next) => orderController.removeFromCart(req, res, next));
router.delete('/cart', authenticateToken, (req, res, next) => orderController.clearCart(req, res, next));
router.post('/cart/discount', authenticateToken, (req, res, next) => orderController.applyDiscountCode(req, res, next));
router.delete('/cart/discount', authenticateToken, (req, res, next) => orderController.removeDiscountCode(req, res, next));
router.get('/cart/validate', authenticateToken, (req, res, next) => orderController.validateCart(req, res, next));

// Order routes
router.post('/', authenticateToken, (req, res, next) => orderController.createOrder(req, res, next));
router.post('/:orderId/payment', authenticateToken, (req, res, next) => orderController.processPayment(req, res, next));
router.get('/my-orders', authenticateToken, (req, res, next) => orderController.getUserOrders(req, res, next));
router.get('/summary', authenticateToken, (req, res, next) => orderController.getOrderSummary(req, res, next));
router.get('/:orderId', authenticateToken, (req, res, next) => orderController.getOrder(req, res, next));
router.post('/:orderId/cancel', authenticateToken, (req, res, next) => orderController.cancelOrder(req, res, next));

// Admin-only routes
router.get('/', authenticateToken, requireAdmin, (req, res, next) => orderController.getAllOrders(req, res, next));
router.put('/:orderId', authenticateToken, requireAdmin, (req, res, next) => orderController.updateOrder(req, res, next));
router.post('/:orderId/refund', authenticateToken, requireAdmin, (req, res, next) => orderController.refundPayment(req, res, next));

export default router;