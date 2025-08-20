import { Router } from 'express';

import { productController } from '../controllers/productController';
import { authenticateToken, requireAdmin, optionalAuth } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', optionalAuth, (req, res, next) => productController.getProducts(req, res, next));
router.get('/categories', (req, res, next) => productController.getCategories(req, res, next));
router.get('/:id', optionalAuth, (req, res, next) => productController.getProductById(req, res, next));
router.post('/', authenticateToken, requireAdmin, (req, res, next) => productController.createProduct(req, res, next));
router.put('/:id', authenticateToken, requireAdmin, (req, res, next) => productController.updateProduct(req, res, next));
router.delete('/:id', authenticateToken, requireAdmin, (req, res, next) => productController.deleteProduct(req, res, next));
router.get('/:id/stock', (req, res, next) => productController.checkStock(req, res, next));
router.patch('/:id/stock', authenticateToken, requireAdmin, (req, res, next) => productController.updateStock(req, res, next));
router.post('/bulk-price-update', authenticateToken, requireAdmin, (req, res, next) => productController.bulkUpdatePrices(req, res, next));

export default router;