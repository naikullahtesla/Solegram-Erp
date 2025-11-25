import { Router } from 'express';
import {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from './controller';

const router = Router();

router.get('/', getProducts);
router.get('/categories', getCategories);
router.get('/:id', getProduct);
router.post('/', createProduct);
router.post('/categories', createCategory);
router.put('/:id', updateProduct);
router.put('/categories/:id', updateCategory);
router.delete('/:id', deleteProduct);
router.delete('/categories/:id', deleteCategory);

export default router;


