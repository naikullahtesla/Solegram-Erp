import { Router } from 'express';
import {
  getDashboard,
  getSalesReport,
  getInventoryReport,
  getSupplierReport,
  getTopSellers,
  getSlowMoving,
} from './controller';

const router = Router();

router.get('/dashboard', getDashboard);
router.get('/sales', getSalesReport);
router.get('/inventory', getInventoryReport);
router.get('/suppliers', getSupplierReport);
router.get('/top-sellers', getTopSellers);
router.get('/slow-moving', getSlowMoving);

export default router;


