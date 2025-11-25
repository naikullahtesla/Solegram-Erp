import { Router, Request, Response } from 'express';
import {
  handleWebhook,
  syncOrders,
  syncProducts,
  syncInventory,
  updateShopifyInventory,
} from './controller';

const router = Router();

// Webhook endpoint (no auth required - uses HMAC verification)
// Use express.raw() middleware in index.ts for body parsing
router.post('/webhooks', (req: Request, res: Response) => handleWebhook(req, res));

// Manual sync endpoints (require auth)
router.post('/sync/orders', syncOrders);
router.post('/sync/products', syncProducts);
router.post('/sync/inventory', syncInventory);
router.post('/inventory/update', updateShopifyInventory);

export default router;

