import { Response } from 'express';
import { PrismaClient, InventoryMovementType } from '@prisma/client';
import { AuthRequest } from '../../shared/middleware/authenticate';
import { createAuditLog } from '../../shared/utils/auditLog';
import { io } from '../../index';

const prisma = new PrismaClient();

export const getInventory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '50',
      productId,
      variantId,
      locationId,
      lowStock,
      search,
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    const where: any = {};
    if (productId) where.productId = productId as string;
    if (variantId) where.variantId = variantId as string;
    if (locationId) where.locationId = locationId as string;
    if (lowStock === 'true') {
      where.quantityOnHand = { lte: prisma.inventoryItem.fields.reorderPoint };
    }
    if (search) {
      where.product = {
        OR: [
          { name: { contains: search as string, mode: 'insensitive' } },
          { sku: { contains: search as string, mode: 'insensitive' } },
        ],
      };
    }

    const [items, total] = await Promise.all([
      prisma.inventoryItem.findMany({
        where,
        skip,
        take,
        include: {
          product: {
            select: {
              id: true,
              sku: true,
              name: true,
              retailPrice: true,
            },
          },
          variant: {
            select: {
              id: true,
              sku: true,
              size: true,
              color: true,
            },
          },
          location: true,
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.inventoryItem.count({ where }),
    ]);

    res.json({
      items,
      pagination: {
        page: parseInt(page as string),
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    console.error('Get inventory error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getInventoryItem = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const item = await prisma.inventoryItem.findUnique({
      where: { id },
      include: {
        product: true,
        variant: true,
        location: true,
        movements: {
          take: 50,
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    if (!item) {
      res.status(404).json({ error: 'Inventory item not found' });
      return;
    }

    res.json({ item });
  } catch (error) {
    console.error('Get inventory item error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateStock = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const { quantity, type, notes, referenceType, referenceId, locationId } = req.body;

    if (!quantity || !type) {
      res.status(400).json({ error: 'Quantity and type are required' });
      return;
    }

    // Get current inventory item
    const item = await prisma.inventoryItem.findUnique({
      where: { id },
    });

    if (!item) {
      res.status(404).json({ error: 'Inventory item not found' });
      return;
    }

    const quantityChange = type === 'ADJUSTMENT' ? quantity : 
                           ['RECEIPT', 'TRANSFER_IN', 'RETURN'].includes(type) ? Math.abs(quantity) :
                           -Math.abs(quantity);

    const quantityBefore = item.quantityOnHand;
    const quantityAfter = quantityBefore + quantityChange;

    if (quantityAfter < 0) {
      res.status(400).json({ error: 'Insufficient stock' });
      return;
    }

    // Update inventory in transaction
    const [updatedItem, movement] = await prisma.$transaction([
      prisma.inventoryItem.update({
        where: { id },
        data: {
          quantityOnHand: quantityAfter,
          quantityAvailable: quantityAfter - item.quantityReserved,
          lastMovementAt: new Date(),
          ...(type === 'RECEIPT' && req.body.averageCost && {
            averageCost: req.body.averageCost,
            lastCost: req.body.averageCost,
          }),
        },
      }),
      prisma.inventoryMovement.create({
        data: {
          inventoryItemId: id,
          userId: req.user.id,
          type: type as InventoryMovementType,
          quantity: quantityChange,
          quantityBefore,
          quantityAfter,
          referenceType,
          referenceId,
          notes,
          locationId: locationId || item.locationId,
        },
      }),
    ]);

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'InventoryItem',
      entityId: id,
      changes: { type, quantityChange, quantityBefore, quantityAfter },
    });

    // Emit real-time update
    io.emit('inventory:updated', {
      itemId: id,
      productId: item.productId,
      variantId: item.variantId,
      quantityOnHand: quantityAfter,
      quantityAvailable: quantityAfter - item.quantityReserved,
    });

    res.json({ item: updatedItem, movement });
  } catch (error) {
    console.error('Update stock error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getMovements = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '50',
      inventoryItemId,
      type,
      startDate,
      endDate,
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    const where: any = {};
    if (inventoryItemId) where.inventoryItemId = inventoryItemId as string;
    if (type) where.type = type;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [movements, total] = await Promise.all([
      prisma.inventoryMovement.findMany({
        where,
        skip,
        take,
        include: {
          inventoryItem: {
            include: {
              product: {
                select: {
                  id: true,
                  sku: true,
                  name: true,
                },
              },
              variant: {
                select: {
                  id: true,
                  sku: true,
                  size: true,
                  color: true,
                },
              },
            },
          },
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
          location: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.inventoryMovement.count({ where }),
    ]);

    res.json({
      movements,
      pagination: {
        page: parseInt(page as string),
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    console.error('Get movements error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createMovement = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    // This is a manual movement creation - use updateStock instead for automatic handling
    res.status(400).json({ error: 'Use PUT /api/inventory/:id/stock to update stock' });
  } catch (error) {
    console.error('Create movement error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getLocations = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const locations = await prisma.location.findMany({
      where: { isActive: true },
      include: {
        _count: {
          select: { inventoryItems: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    res.json({ locations });
  } catch (error) {
    console.error('Get locations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createLocation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { name, code, address, city, country, isDefault } = req.body;

    if (!name || !code) {
      res.status(400).json({ error: 'Name and code are required' });
      return;
    }

    // If this is set as default, unset other defaults
    if (isDefault) {
      await prisma.location.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }

    const location = await prisma.location.create({
      data: {
        name,
        code,
        address,
        city,
        country,
        isDefault: isDefault || false,
      },
    });

    res.status(201).json({ location });
  } catch (error: any) {
    console.error('Create location error:', error);
    if (error.code === 'P2002') {
      res.status(409).json({ error: 'Location with this code already exists' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateLocation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const updateData = req.body;

    // Handle default location change
    if (updateData.isDefault) {
      await prisma.location.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }

    const location = await prisma.location.update({
      where: { id },
      data: updateData,
    });

    res.json({ location });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getStockAlerts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const items = await prisma.inventoryItem.findMany({
      where: {
        quantityOnHand: {
          lte: prisma.inventoryItem.fields.reorderPoint,
        },
      },
      include: {
        product: {
          select: {
            id: true,
            sku: true,
            name: true,
          },
        },
        variant: {
          select: {
            id: true,
            sku: true,
            size: true,
            color: true,
          },
        },
        location: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
      orderBy: {
        quantityOnHand: 'asc',
      },
    });

    res.json({ alerts: items });
  } catch (error) {
    console.error('Get stock alerts error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};



