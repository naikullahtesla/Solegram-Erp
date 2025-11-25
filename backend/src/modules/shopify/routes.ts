import { Router, Request, Response } from 'express';
import {
  handleWebhook,
  syncOrders,
  syncProducts,
  syncInventory,
  updateShopifyInventory,
} from './controller';

const shopifyRouter = Router();

// Webhook endpoint (no auth required - uses HMAC verification)
// Use express.raw() middleware in index.ts for body parsing
shopifyRouter.post('/webhooks', (req: Request, res: Response) => handleWebhook(req, res));

// Manual sync endpoints (require auth)
shopifyRouter.post('/sync/orders', syncOrders);
shopifyRouter.post('/sync/products', syncProducts);
shopifyRouter.post('/sync/inventory', syncInventory);
shopifyRouter.post('/inventory/update', updateShopifyInventory);

export { shopifyRouter };

