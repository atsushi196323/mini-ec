import { type Request, type Response, type NextFunction } from 'express';

import { productCrudService } from '../services/productCrudService';
import { 
  type CreateProductDto, 
  type UpdateProductDto, 
  type ProductFilters,
  type PaginationOptions 
} from '../types/product';

export class ProductController {
  async getProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters: ProductFilters = {
        category: req.query.category as string,
        minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
        maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
        inStock: req.query.inStock ? req.query.inStock === 'true' : undefined,
        search: req.query.search as string
      };

      const pagination: PaginationOptions = {
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 10,
        sortBy: req.query.sortBy as any || 'createdAt',
        sortOrder: req.query.sortOrder as any || 'desc'
      };

      const result = await productCrudService.getAllProducts(filters, pagination);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async getProductById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const product = await productCrudService.getProductById(id);
      
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      
      res.json(product);
    } catch (error) {
      next(error);
    }
  }

  async createProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto: CreateProductDto = req.body;
      
      if (!dto.name || !dto.description || dto.price === undefined || 
          !dto.category || dto.stock === undefined) {
        res.status(400).json({ 
          error: 'Missing required fields: name, description, price, category, stock' 
        });
        return;
      }

      if (dto.price < 0) {
        res.status(400).json({ error: 'Price must be non-negative' });
        return;
      }

      if (dto.stock < 0) {
        res.status(400).json({ error: 'Stock must be non-negative' });
        return;
      }

      const product = await productCrudService.createProduct(dto);
      res.status(201).json(product);
    } catch (error) {
      next(error);
    }
  }

  async updateProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const dto: UpdateProductDto = req.body;

      if (dto.price !== undefined && dto.price < 0) {
        res.status(400).json({ error: 'Price must be non-negative' });
        return;
      }

      if (dto.stock !== undefined && dto.stock < 0) {
        res.status(400).json({ error: 'Stock must be non-negative' });
        return;
      }

      const product = await productCrudService.updateProduct(id, dto);
      
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      
      res.json(product);
    } catch (error) {
      next(error);
    }
  }

  async deleteProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const success = await productCrudService.deleteProduct(id);
      
      if (!success) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  async getCategories(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const categories = await productCrudService.getCategories();
      res.json({ categories });
    } catch (error) {
      next(error);
    }
  }

  async checkStock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const quantity = req.query.quantity === undefined ? 1 : Number(req.query.quantity);

      if (quantity <= 0) {
        res.status(400).json({ error: 'Quantity must be positive' });
        return;
      }

      const product = await productCrudService.getProductById(id);
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const available = await productCrudService.checkStock(id, quantity);
      res.json({ available });
    } catch (error) {
      next(error);
    }
  }

  async updateStock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { quantity } = req.body;

      if (quantity === undefined || quantity < 0) {
        res.status(400).json({ error: 'Valid quantity is required' });
        return;
      }

      const product = await productCrudService.updateStock(id, quantity);
      
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      
      res.json(product);
    } catch (error) {
      next(error);
    }
  }

  async bulkUpdatePrices(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { updates } = req.body;

      if (!Array.isArray(updates) || updates.length === 0) {
        res.status(400).json({ error: 'Updates array is required' });
        return;
      }

      for (const update of updates) {
        if (!update.id || update.price === undefined || update.price < 0) {
          res.status(400).json({ 
            error: 'Each update must have valid id and non-negative price' 
          });
          return;
        }
      }

      const updatedCount = await productCrudService.bulkUpdatePrices(updates);
      res.json({ updatedCount });
    } catch (error) {
      next(error);
    }
  }
}

export const productController = new ProductController();