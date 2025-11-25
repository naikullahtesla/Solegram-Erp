import { Router } from 'express';
import {
  getInventory,
  getInventoryItem,
  updateStock,
  getMovements,
  createMovement,
  getLocations,
  createLocation,
  updateLocation,
  getStockAlerts,
} from './controller';

const inventoryRouter = Router();

inventoryRouter.get('/', getInventory);
inventoryRouter.get('/alerts', getStockAlerts);

// Location management
inventoryRouter.get('/locations', getLocations);
inventoryRouter.post('/locations', createLocation);
inventoryRouter.put('/locations/:id', updateLocation);

// Movements
inventoryRouter.get('/movements', getMovements);
inventoryRouter.post('/movements', createMovement);

// Inventory item details & stock adjustments
inventoryRouter.get('/:id', getInventoryItem);
inventoryRouter.put('/:id/stock', updateStock);

export default inventoryRouter;
