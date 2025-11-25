import { Router } from 'express';
import {
  getSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updatePurchaseOrder,
  createGoodsReceipt,
  getGoodsReceipts,
} from './controller';

const router = Router();

router.get('/', getSuppliers);
router.get('/purchase-orders', getPurchaseOrders);
router.get('/purchase-orders/:id', getPurchaseOrder);
router.get('/goods-receipts', getGoodsReceipts);
router.get('/:id', getSupplier);
router.post('/', createSupplier);
router.post('/purchase-orders', createPurchaseOrder);
router.post('/goods-receipts', createGoodsReceipt);
router.put('/:id', updateSupplier);
router.put('/purchase-orders/:id', updatePurchaseOrder);
router.delete('/:id', deleteSupplier);

export default router;


