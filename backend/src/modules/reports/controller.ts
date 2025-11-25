import { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../../shared/middleware/authenticate';

const prisma = new PrismaClient();

export const getDashboard = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;

    const dateFilter: any = {};
    if (startDate) dateFilter.gte = new Date(startDate as string);
    if (endDate) dateFilter.lte = new Date(endDate as string);

    // Get orders stats
    const [totalOrders, totalRevenue, pendingOrders, lowStockItems] = await Promise.all([
      prisma.order.count({
        where: {
          createdAt: dateFilter,
          status: { not: 'CANCELLED' },
        },
      }),
      prisma.order.aggregate({
        where: {
          createdAt: dateFilter,
          status: { not: 'CANCELLED' },
          paymentStatus: 'PAID',
        },
        _sum: {
          total: true,
        },
      }),
      prisma.order.count({
        where: {
          status: { in: ['PENDING', 'PROCESSING', 'PICKED'] },
        },
      }),
      prisma.inventoryItem.count({
        where: {
          quantityOnHand: {
            lte: prisma.inventoryItem.fields.reorderPoint,
          },
        },
      }),
    ]);

    // Get top products
    const topProducts = await prisma.orderItem.groupBy({
      by: ['productId'],
      where: {
        order: {
          createdAt: dateFilter,
          status: { not: 'CANCELLED' },
        },
      },
      _sum: {
        quantity: true,
        totalPrice: true,
      },
      orderBy: {
        _sum: {
          quantity: 'desc',
        },
      },
      take: 10,
    });

    const productIds = topProducts.map((p) => p.productId);
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
      },
      select: {
        id: true,
        sku: true,
        name: true,
      },
    });

    const topProductsWithDetails = topProducts.map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return {
        productId: item.productId,
        productName: product?.name || 'Unknown',
        sku: product?.sku || 'Unknown',
        quantitySold: item._sum.quantity || 0,
        revenue: Number(item._sum.totalPrice || 0),
      };
    });

    res.json({
      dashboard: {
        totalOrders,
        totalRevenue: Number(totalRevenue._sum.total || 0),
        pendingOrders,
        lowStockItems,
        topProducts: topProductsWithDetails,
      },
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getSalesReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, categoryId, channel } = req.query;

    const where: any = {
      status: { not: 'CANCELLED' },
    };
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }
    if (channel) where.channel = channel;

    const orders = await prisma.order.findMany({
      where,
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
              },
            },
            variant: true,
          },
        },
      },
    });

    // Group by category
    const categorySales: any = {};
    const channelSales: any = {};

    for (const order of orders) {
      // Channel sales
      if (!channelSales[order.channel]) {
        channelSales[order.channel] = {
          channel: order.channel,
          orders: 0,
          revenue: 0,
        };
      }
      channelSales[order.channel].orders += 1;
      channelSales[order.channel].revenue += Number(order.total);

      // Category sales
      for (const item of order.items) {
        const categoryName = item.product.category?.name || 'Uncategorized';
        if (!categorySales[categoryName]) {
          categorySales[categoryName] = {
            category: categoryName,
            quantity: 0,
            revenue: 0,
          };
        }
        categorySales[categoryName].quantity += item.quantity;
        categorySales[categoryName].revenue += Number(item.totalPrice);
      }
    }

    res.json({
      sales: {
        totalOrders: orders.length,
        totalRevenue: orders.reduce((sum, o) => sum + Number(o.total), 0),
        byCategory: Object.values(categorySales),
        byChannel: Object.values(channelSales),
      },
    });
  } catch (error) {
    console.error('Get sales report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getInventoryReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const inventoryItems = await prisma.inventoryItem.findMany({
      include: {
        product: {
          include: {
            category: true,
          },
        },
        variant: true,
        location: true,
      },
    });

    // Calculate total stock value
    const totalStockValue = inventoryItems.reduce((sum, item) => {
      return sum + Number(item.averageCost) * item.quantityOnHand;
    }, 0);

    // Stock ageing (items with no movement in last 90 days)
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const slowMoving = inventoryItems.filter((item) => {
      if (!item.lastMovementAt) return true;
      return new Date(item.lastMovementAt) < ninetyDaysAgo;
    });

    // Low stock items
    const lowStock = inventoryItems.filter((item) => {
      return item.quantityOnHand <= item.reorderPoint;
    });

    res.json({
      inventory: {
        totalItems: inventoryItems.length,
        totalStockValue,
        totalQuantity: inventoryItems.reduce((sum, item) => sum + item.quantityOnHand, 0),
        lowStockItems: lowStock.length,
        slowMovingItems: slowMoving.length,
        items: inventoryItems.map((item) => ({
          id: item.id,
          productName: item.product.name,
          variantName: item.variant ? `${item.variant.size} - ${item.variant.color}` : null,
          sku: item.variant?.sku || item.product.sku,
          location: item.location.name,
          quantityOnHand: item.quantityOnHand,
          quantityReserved: item.quantityReserved,
          quantityAvailable: item.quantityAvailable,
          averageCost: Number(item.averageCost),
          stockValue: Number(item.averageCost) * item.quantityOnHand,
          lastMovementAt: item.lastMovementAt,
        })),
      },
    });
  } catch (error) {
    console.error('Get inventory report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getSupplierReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;

    const dateFilter: any = {};
    if (startDate) dateFilter.gte = new Date(startDate as string);
    if (endDate) dateFilter.lte = new Date(endDate as string);

    const suppliers = await prisma.supplier.findMany({
      where: { isActive: true },
      include: {
        purchaseOrders: {
          where: {
            orderDate: dateFilter,
          },
          include: {
            items: true,
          },
        },
      },
    });

    const supplierPerformance = suppliers.map((supplier) => {
      const orders = supplier.purchaseOrders;
      const totalOrders = orders.length;
      const totalValue = orders.reduce((sum, po) => sum + Number(po.total), 0);
      const receivedOrders = orders.filter((po) => po.status === 'RECEIVED').length;
      const fillRate = totalOrders > 0 ? (receivedOrders / totalOrders) * 100 : 0;

      // Calculate average lead time
      const receivedPOs = orders.filter((po) => po.receivedDate && po.orderDate);
      const leadTimes = receivedPOs.map((po) => {
        const days = Math.floor(
          (new Date(po.receivedDate!).getTime() - new Date(po.orderDate).getTime()) /
            (1000 * 60 * 60 * 24)
        );
        return days;
      });
      const averageLeadTime =
        leadTimes.length > 0
          ? leadTimes.reduce((sum, lt) => sum + lt, 0) / leadTimes.length
          : null;

      return {
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierCode: supplier.code,
        totalOrders,
        totalValue,
        receivedOrders,
        fillRate,
        averageLeadTime,
      };
    });

    res.json({ suppliers: supplierPerformance });
  } catch (error) {
    console.error('Get supplier report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getTopSellers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, limit = '10' } = req.query;

    const dateFilter: any = {};
    if (startDate) dateFilter.gte = new Date(startDate as string);
    if (endDate) dateFilter.lte = new Date(endDate as string);

    const topSellers = await prisma.orderItem.groupBy({
      by: ['productId', 'variantId'],
      where: {
        order: {
          createdAt: dateFilter,
          status: { not: 'CANCELLED' },
        },
      },
      _sum: {
        quantity: true,
        totalPrice: true,
      },
      orderBy: {
        _sum: {
          quantity: 'desc',
        },
      },
      take: parseInt(limit as string),
    });

    const productIds = [...new Set(topSellers.map((item) => item.productId))];
    const variantIds = topSellers.map((item) => item.variantId).filter(Boolean);

    const [products, variants] = await Promise.all([
      prisma.product.findMany({
        where: { id: { in: productIds } },
        select: {
          id: true,
          sku: true,
          name: true,
          category: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.productVariant.findMany({
        where: { id: { in: variantIds as string[] } },
        select: {
          id: true,
          sku: true,
          size: true,
          color: true,
        },
      }),
    ]);

    const result = topSellers.map((item) => {
      const product = products.find((p) => p.id === item.productId);
      const variant = item.variantId
        ? variants.find((v) => v.id === item.variantId)
        : null;

      return {
        productId: item.productId,
        productName: product?.name || 'Unknown',
        productSku: product?.sku || 'Unknown',
        category: product?.category?.name || 'Uncategorized',
        variantId: item.variantId,
        variantSku: variant?.sku || null,
        variantName: variant ? `${variant.size} - ${variant.color}` : null,
        quantitySold: item._sum.quantity || 0,
        revenue: Number(item._sum.totalPrice || 0),
      };
    });

    res.json({ topSellers: result });
  } catch (error) {
    console.error('Get top sellers error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getSlowMoving = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { days = '90', limit = '50' } = req.query;

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days as string));

    // Get inventory items with last movement before cutoff
    const slowMoving = await prisma.inventoryItem.findMany({
      where: {
        OR: [
          { lastMovementAt: { lt: cutoffDate } },
          { lastMovementAt: null },
        ],
        quantityOnHand: { gt: 0 },
      },
      include: {
        product: {
          include: {
            category: true,
          },
        },
        variant: true,
        location: true,
      },
      orderBy: {
        lastMovementAt: 'asc',
      },
      take: parseInt(limit as string),
    });

    const result = slowMoving.map((item) => ({
      id: item.id,
      productName: item.product.name,
      productSku: item.product.sku,
      category: item.product.category?.name || 'Uncategorized',
      variantName: item.variant ? `${item.variant.size} - ${item.variant.color}` : null,
      variantSku: item.variant?.sku || null,
      location: item.location.name,
      quantityOnHand: item.quantityOnHand,
      stockValue: Number(item.averageCost) * item.quantityOnHand,
      lastMovementAt: item.lastMovementAt,
      daysSinceMovement: item.lastMovementAt
        ? Math.floor(
            (new Date().getTime() - new Date(item.lastMovementAt).getTime()) /
              (1000 * 60 * 60 * 24)
          )
        : null,
    }));

    res.json({ slowMoving: result });
  } catch (error) {
    console.error('Get slow moving error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};


