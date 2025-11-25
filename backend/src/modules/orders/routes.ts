import { Router } from 'express';
import {
  getOrders,
  getOrder,
  createOrder,
  updateOrder,
  updateOrderStatus,
  createPickList,
  getPickLists,
  getPickList,
  updatePickList,
  createFulfillment,
  getFulfillments,
  createReturn,
  getReturns,
} from './controller';

const router = Router();

router.get('/', getOrders);
router.get('/pick-lists', getPickLists);
router.get('/pick-lists/:id', getPickList);
router.get('/fulfillments', getFulfillments);
router.get('/returns', getReturns);
router.get('/:id', getOrder);
router.post('/', createOrder);
router.post('/pick-lists', createPickList);
router.post('/fulfillments', createFulfillment);
router.post('/returns', createReturn);
router.put('/:id', updateOrder);
router.put('/:id/status', updateOrderStatus);
router.put('/pick-lists/:id', updatePickList);

export default router;


