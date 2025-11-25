import { Response } from 'express';
import { PrismaClient, PurchaseOrderStatus, PaymentStatus } from '@prisma/client';
import { AuthRequest } from '../../shared/middleware/authenticate';
import { createAuditLog } from '../../shared/utils/auditLog';
import { updateStock } from '../inventory/controller';

const prisma = new PrismaClient();

// Generate PO number
const generatePONumber = async (): Promise<string> => {
  const count = await prisma.purchaseOrder.count();
  return `PO-${String(count + 1).padStart(6, '0')}`;
};

// Generate GR number
const generateGRNumber = async (): Promise<string> => {
  const count = await prisma.goodsReceipt.count();
  return `GR-${String(count + 1).padStart(6, '0')}`;
};

export const getSuppliers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { isActive, search } = req.query;

    const where: any = {};
    if (isActive !== undefined) where.isActive = isActive === 'true';
    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { code: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    const suppliers = await prisma.supplier.findMany({
      where,
      include: {
        _count: {
          select: { purchaseOrders: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    res.json({ suppliers });
  } catch (error) {
    console.error('Get suppliers error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getSupplier = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        purchaseOrders: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!supplier) {
      res.status(404).json({ error: 'Supplier not found' });
      return;
    }

    res.json({ supplier });
  } catch (error) {
    console.error('Get supplier error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createSupplier = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const {
      name,
      code,
      contactName,
      email,
      phone,
      address,
      city,
      country,
      paymentTerms,
      leadTimeDays,
      currency,
      notes,
    } = req.body;

    if (!name || !code) {
      res.status(400).json({ error: 'Name and code are required' });
      return;
    }

    const supplier = await prisma.supplier.create({
      data: {
        name,
        code,
        contactName,
        email,
        phone,
        address,
        city,
        country,
        paymentTerms,
        leadTimeDays,
        currency: currency || 'PKR',
        notes,
      },
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'CREATE',
      entityType: 'Supplier',
      entityId: supplier.id,
      changes: { name, code },
    });

    res.status(201).json({ supplier });
  } catch (error: any) {
    console.error('Create supplier error:', error);
    if (error.code === 'P2002') {
      res.status(409).json({ error: 'Supplier with this code already exists' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateSupplier = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const updateData = req.body;

    const supplier = await prisma.supplier.update({
      where: { id },
      data: updateData,
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'Supplier',
      entityId: id,
      changes: updateData,
    });

    res.json({ supplier });
  } catch (error) {
    console.error('Update supplier error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteSupplier = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;

    // Soft delete
    await prisma.supplier.update({
      where: { id },
      data: { isActive: false },
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'DELETE',
      entityType: 'Supplier',
      entityId: id,
    });

    res.json({ message: 'Supplier deleted successfully' });
  } catch (error) {
    console.error('Delete supplier error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getPurchaseOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, supplierId, startDate, endDate } = req.query;

    const where: any = {};
    if (status) where.status = status;
    if (supplierId) where.supplierId = supplierId;
    if (startDate || endDate) {
      where.orderDate = {};
      if (startDate) where.orderDate.gte = new Date(startDate as string);
      if (endDate) where.orderDate.lte = new Date(endDate as string);
    }

    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        items: {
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
        _count: {
          select: { receipts: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ purchaseOrders });
  } catch (error) {
    console.error('Get purchase orders error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getPurchaseOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: true,
        items: {
          include: {
            product: true,
            variant: true,
          },
        },
        receipts: {
          include: {
            items: true,
            location: true,
          },
        },
      },
    });

    if (!purchaseOrder) {
      res.status(404).json({ error: 'Purchase order not found' });
      return;
    }

    res.json({ purchaseOrder });
  } catch (error) {
    console.error('Get purchase order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createPurchaseOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const {
      supplierId,
      items,
      orderDate,
      expectedDate,
      tax,
      shipping,
      notes,
      referenceNumber,
    } = req.body;

    if (!supplierId || !items || items.length === 0) {
      res.status(400).json({ error: 'Supplier ID and items are required' });
      return;
    }

    // Calculate totals
    const subtotal = items.reduce((sum: number, item: any) => {
      return sum + (parseFloat(item.unitCost) * item.quantityOrdered);
    }, 0);
    const total = subtotal + (tax || 0) + (shipping || 0);

    // Generate PO number
    const poNumber = await generatePONumber();

    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        poNumber,
        supplierId,
        status: 'DRAFT',
        orderDate: orderDate ? new Date(orderDate) : new Date(),
        expectedDate: expectedDate ? new Date(expectedDate) : null,
        subtotal,
        tax: tax || 0,
        shipping: shipping || 0,
        total,
        notes,
        referenceNumber,
        items: {
          create: items.map((item: any) => ({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantName: item.variantName,
            sku: item.sku,
            quantityOrdered: item.quantityOrdered,
            unitCost: parseFloat(item.unitCost),
            totalCost: parseFloat(item.unitCost) * item.quantityOrdered,
            expectedDate: item.expectedDate ? new Date(item.expectedDate) : null,
          })),
        },
      },
      include: {
        supplier: true,
        items: {
          include: {
            product: true,
            variant: true,
          },
        },
      },
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'CREATE',
      entityType: 'PurchaseOrder',
      entityId: purchaseOrder.id,
      changes: { poNumber, supplierId, total },
    });

    res.status(201).json({ purchaseOrder });
  } catch (error) {
    console.error('Create purchase order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updatePurchaseOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const { status, paymentStatus } = req.body;

    const updateData: any = {};
    if (status) updateData.status = status;
    if (paymentStatus) {
      updateData.paymentStatus = paymentStatus;
      if (paymentStatus === 'PAID') {
        updateData.paidAt = new Date();
      }
    }

    const purchaseOrder = await prisma.purchaseOrder.update({
      where: { id },
      data: updateData,
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'PurchaseOrder',
      entityId: id,
      changes: { status, paymentStatus },
    });

    res.json({ purchaseOrder });
  } catch (error) {
    console.error('Update purchase order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createGoodsReceipt = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { purchaseOrderId, locationId, items, notes } = req.body;

    if (!purchaseOrderId || !locationId || !items || items.length === 0) {
      res.status(400).json({ error: 'Purchase order ID, location ID, and items are required' });
      return;
    }

    // Generate GR number
    const receiptNumber = await generateGRNumber();

    const goodsReceipt = await prisma.goodsReceipt.create({
      data: {
        receiptNumber,
        purchaseOrderId,
        locationId,
        receivedDate: new Date(),
        receivedBy: req.user.id,
        notes,
        items: {
          create: items.map((item: any) => ({
            purchaseOrderItemId: item.purchaseOrderItemId,
            quantity: item.quantity,
            unitCost: parseFloat(item.unitCost),
            condition: item.condition || 'GOOD',
            notes: item.notes,
          })),
        },
      },
      include: {
        purchaseOrder: true,
        location: true,
        items: {
          include: {
            purchaseOrderItem: {
              include: {
                product: true,
                variant: true,
              },
            },
          },
        },
      },
    });

    // Update inventory for each item
    for (const item of items) {
      const poItem = await prisma.purchaseOrderItem.findUnique({
        where: { id: item.purchaseOrderItemId },
        include: { product: true, variant: true },
      });

      if (poItem) {
        // Find or create inventory item
        let inventoryItem = await prisma.inventoryItem.findFirst({
          where: {
            productId: poItem.productId,
            variantId: poItem.variantId || undefined,
            locationId,
          },
        });

        if (!inventoryItem) {
          inventoryItem = await prisma.inventoryItem.create({
            data: {
              productId: poItem.productId,
              variantId: poItem.variantId || null,
              locationId,
              quantityOnHand: 0,
              quantityReserved: 0,
              quantityAvailable: 0,
              averageCost: parseFloat(item.unitCost),
              lastCost: parseFloat(item.unitCost),
            },
          });
        }

        // Update stock
        const quantityBefore = inventoryItem.quantityOnHand;
        const quantityAfter = quantityBefore + item.quantity;

        // Calculate new average cost
        const totalCost = (inventoryItem.averageCost * quantityBefore) + (parseFloat(item.unitCost) * item.quantity);
        const newAverageCost = quantityAfter > 0 ? totalCost / quantityAfter : parseFloat(item.unitCost);

        await prisma.inventoryItem.update({
          where: { id: inventoryItem.id },
          data: {
            quantityOnHand: quantityAfter,
            quantityAvailable: quantityAfter - inventoryItem.quantityReserved,
            averageCost: newAverageCost,
            lastCost: parseFloat(item.unitCost),
            lastMovementAt: new Date(),
          },
        });

        // Create inventory movement
        await prisma.inventoryMovement.create({
          data: {
            inventoryItemId: inventoryItem.id,
            userId: req.user.id,
            type: 'RECEIPT',
            quantity: item.quantity,
            quantityBefore,
            quantityAfter,
            referenceType: 'PURCHASE_ORDER',
            referenceId: purchaseOrderId,
            notes: `Goods receipt ${receiptNumber}`,
            locationId,
          },
        });

        // Update PO item received quantity
        await prisma.purchaseOrderItem.update({
          where: { id: item.purchaseOrderItemId },
          data: {
            quantityReceived: {
              increment: item.quantity,
            },
          },
        });
      }
    }

    // Update PO status
    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
      include: { items: true },
    });

    if (purchaseOrder) {
      const allReceived = purchaseOrder.items.every(
        (item) => item.quantityReceived >= item.quantityOrdered
      );
      const someReceived = purchaseOrder.items.some(
        (item) => item.quantityReceived > 0
      );

      if (allReceived) {
        await prisma.purchaseOrder.update({
          where: { id: purchaseOrderId },
          data: {
            status: 'RECEIVED',
            receivedDate: new Date(),
          },
        });
      } else if (someReceived) {
        await prisma.purchaseOrder.update({
          where: { id: purchaseOrderId },
          data: {
            status: 'PARTIALLY_RECEIVED',
          },
        });
      }
    }

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'CREATE',
      entityType: 'GoodsReceipt',
      entityId: goodsReceipt.id,
      changes: { receiptNumber, purchaseOrderId },
    });

    res.status(201).json({ goodsReceipt });
  } catch (error) {
    console.error('Create goods receipt error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getGoodsReceipts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { purchaseOrderId } = req.query;

    const where: any = {};
    if (purchaseOrderId) where.purchaseOrderId = purchaseOrderId;

    const goodsReceipts = await prisma.goodsReceipt.findMany({
      where,
      include: {
        purchaseOrder: {
          select: {
            id: true,
            poNumber: true,
            supplier: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        location: true,
        items: {
          include: {
            purchaseOrderItem: {
              include: {
                product: true,
                variant: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ goodsReceipts });
  } catch (error) {
    console.error('Get goods receipts error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};


