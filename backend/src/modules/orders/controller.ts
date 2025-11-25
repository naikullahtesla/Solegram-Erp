import { Response } from 'express';
import { PrismaClient, OrderStatus, FulfillmentStatus, PaymentStatus } from '@prisma/client';
import { AuthRequest } from '../../shared/middleware/authenticate';
import { createAuditLog } from '../../shared/utils/auditLog';
import { io } from '../../index';

const prisma = new PrismaClient();

// Generate order number
const generateOrderNumber = async (): Promise<string> => {
  const count = await prisma.order.count();
  const orderNumber = `SO-${String(count + 1).padStart(6, '0')}`;
  return orderNumber;
};

export const getOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '50',
      status,
      paymentStatus,
      fulfillmentStatus,
      customerId,
      channel,
      startDate,
      endDate,
      search,
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    const where: any = {};
    if (status) where.status = status;
    if (paymentStatus) where.paymentStatus = paymentStatus;
    if (fulfillmentStatus) where.fulfillmentStatus = fulfillmentStatus;
    if (customerId) where.customerId = customerId;
    if (channel) where.channel = channel;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }
    if (search) {
      where.OR = [
        { orderNumber: { contains: search as string, mode: 'insensitive' } },
        { shopifyOrderNumber: { contains: search as string, mode: 'insensitive' } },
        { customer: { email: { contains: search as string, mode: 'insensitive' } } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take,
        include: {
          customer: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              fullName: true,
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
            select: { fulfillments: true, returns: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.count({ where }),
    ]);

    res.json({
      orders,
      pagination: {
        page: parseInt(page as string),
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
            variant: true,
          },
        },
        fulfillments: {
          include: {
            items: {
              include: {
                orderItem: true,
              },
            },
          },
        },
        returns: {
          include: {
            items: {
              include: {
                orderItem: true,
              },
            },
          },
        },
        pickLists: {
          include: {
            items: true,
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
        createdBy: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    res.json({ order });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const {
      customerId,
      shopifyOrderId,
      shopifyOrderNumber,
      channel,
      items,
      shippingAddress,
      billingAddress,
      subtotal,
      tax,
      shipping,
      discount,
      paymentStatus,
      paymentMethod,
      notes,
    } = req.body;

    if (!items || items.length === 0) {
      res.status(400).json({ error: 'Order must have at least one item' });
      return;
    }

    // Calculate totals if not provided
    const calculatedSubtotal = subtotal || items.reduce((sum: number, item: any) => {
      return sum + (parseFloat(item.unitPrice) * item.quantity);
    }, 0);
    const calculatedTotal = calculatedSubtotal + (tax || 0) + (shipping || 0) - (discount || 0);

    // Generate order number
    const orderNumber = await generateOrderNumber();

    // Create or get customer
    let finalCustomerId = customerId;
    if (!finalCustomerId && req.body.customer) {
      const customerData = req.body.customer;
      const customer = await prisma.customer.upsert({
        where: { email: customerData.email },
        update: {},
        create: {
          email: customerData.email,
          phone: customerData.phone,
          firstName: customerData.firstName,
          lastName: customerData.lastName,
          fullName: customerData.fullName || `${customerData.firstName} ${customerData.lastName}`,
          addressLine1: customerData.addressLine1,
          city: customerData.city,
          state: customerData.state,
          postalCode: customerData.postalCode,
          country: customerData.country,
        },
      });
      finalCustomerId = customer.id;
    }

    // Create order
    const order = await prisma.order.create({
      data: {
        orderNumber,
        shopifyOrderId,
        shopifyOrderNumber,
        customerId: finalCustomerId,
        channel: channel || 'WEBSITE',
        status: 'PENDING',
        fulfillmentStatus: 'UNFULFILLED',
        subtotal: calculatedSubtotal,
        tax: tax || 0,
        shipping: shipping || 0,
        discount: discount || 0,
        total: calculatedTotal,
        paymentStatus: paymentStatus || 'UNPAID',
        paymentMethod,
        shippingAddress: shippingAddress || {},
        billingAddress: billingAddress || {},
        notes,
        createdById: req.user.id,
        items: {
          create: items.map((item: any) => ({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantName: item.variantName,
            sku: item.sku,
            quantity: item.quantity,
            unitPrice: parseFloat(item.unitPrice),
            totalPrice: parseFloat(item.unitPrice) * item.quantity,
            costPrice: item.costPrice ? parseFloat(item.costPrice) : null,
          })),
        },
      },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
            variant: true,
          },
        },
      },
    });

    // Reserve inventory
    for (const item of items) {
      if (item.variantId) {
        const inventoryItem = await prisma.inventoryItem.findFirst({
          where: {
            productId: item.productId,
            variantId: item.variantId,
          },
        });

        if (inventoryItem) {
          await prisma.inventoryItem.update({
            where: { id: inventoryItem.id },
            data: {
              quantityReserved: {
                increment: item.quantity,
              },
              quantityAvailable: {
                decrement: item.quantity,
              },
            },
          });
        }
      }
    }

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'CREATE',
      entityType: 'Order',
      entityId: order.id,
      changes: { orderNumber, total: calculatedTotal },
    });

    // Emit real-time update
    io.emit('order:created', { order });

    res.status(201).json({ order });
  } catch (error: any) {
    console.error('Create order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const updateData = req.body;

    const order = await prisma.order.update({
      where: { id },
      data: updateData,
      include: {
        customer: true,
        items: true,
      },
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'Order',
      entityId: id,
      changes: updateData,
    });

    // Emit real-time update
    io.emit('order:updated', { order });

    res.json({ order });
  } catch (error) {
    console.error('Update order error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateOrderStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const { status, paymentStatus, fulfillmentStatus } = req.body;

    const updateData: any = {};
    if (status) updateData.status = status;
    if (paymentStatus) {
      updateData.paymentStatus = paymentStatus;
      if (paymentStatus === 'PAID') {
        updateData.paidAt = new Date();
      }
    }
    if (fulfillmentStatus) updateData.fulfillmentStatus = fulfillmentStatus;

    const order = await prisma.order.update({
      where: { id },
      data: updateData,
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'Order',
      entityId: id,
      changes: { status, paymentStatus, fulfillmentStatus },
    });

    // Emit real-time update
    io.emit('order:status:updated', { orderId: id, ...updateData });

    res.json({ order });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createPickList = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { orderId, items } = req.body;

    if (!orderId || !items || items.length === 0) {
      res.status(400).json({ error: 'Order ID and items are required' });
      return;
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const pickList = await prisma.pickList.create({
      data: {
        orderId,
        userId: req.user.id,
        status: 'PENDING',
        items: {
          create: items.map((item: any) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
            location: item.location,
          })),
        },
      },
      include: {
        order: true,
        items: true,
        user: true,
      },
    });

    // Update order status
    await prisma.order.update({
      where: { id: orderId },
      data: { status: 'PROCESSING' },
    });

    res.status(201).json({ pickList });
  } catch (error) {
    console.error('Create pick list error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getPickLists = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, orderId } = req.query;

    const where: any = {};
    if (status) where.status = status;
    if (orderId) where.orderId = orderId;

    const pickLists = await prisma.pickList.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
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
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ pickLists });
  } catch (error) {
    console.error('Get pick lists error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getPickList = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const pickList = await prisma.pickList.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            customer: true,
            items: true,
          },
        },
        user: true,
        items: {
          include: {
            product: true,
            variant: true,
          },
        },
      },
    });

    if (!pickList) {
      res.status(404).json({ error: 'Pick list not found' });
      return;
    }

    res.json({ pickList });
  } catch (error) {
    console.error('Get pick list error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updatePickList = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const { status, items } = req.body;

    const updateData: any = {};
    if (status) {
      updateData.status = status;
      if (status === 'COMPLETED') {
        updateData.completedAt = new Date();
      } else if (status === 'IN_PROGRESS') {
        updateData.pickedAt = new Date();
        updateData.userId = req.user.id;
      }
    }

    const pickList = await prisma.pickList.update({
      where: { id },
      data: updateData,
      include: {
        order: true,
        items: true,
      },
    });

    // If completed, update order status
    if (status === 'COMPLETED') {
      await prisma.order.update({
        where: { id: pickList.orderId },
        data: { status: 'PICKED' },
      });
    }

    res.json({ pickList });
  } catch (error) {
    console.error('Update pick list error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createFulfillment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { orderId, trackingNumber, carrier, items } = req.body;

    if (!orderId || !items || items.length === 0) {
      res.status(400).json({ error: 'Order ID and items are required' });
      return;
    }

    // Generate fulfillment number
    const fulfillmentCount = await prisma.fulfillment.count();
    const fulfillmentNumber = `FF-${String(fulfillmentCount + 1).padStart(6, '0')}`;

    const fulfillment = await prisma.fulfillment.create({
      data: {
        orderId,
        fulfillmentNumber,
        trackingNumber,
        carrier,
        status: 'UNFULFILLED',
        items: {
          create: items.map((item: any) => ({
            orderItemId: item.orderItemId,
            quantity: item.quantity,
          })),
        },
      },
      include: {
        order: true,
        items: {
          include: {
            orderItem: true,
          },
        },
      },
    });

    // Update order items fulfilled quantities
    for (const item of items) {
      await prisma.orderItem.update({
        where: { id: item.orderItemId },
        data: {
          quantityFulfilled: {
            increment: item.quantity,
          },
        },
      });
    }

    // Check if order is fully fulfilled
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (order) {
      const isFullyFulfilled = order.items.every(
        (item) => item.quantityFulfilled >= item.quantity
      );

      if (isFullyFulfilled) {
        await prisma.order.update({
          where: { id: orderId },
          data: {
            fulfillmentStatus: 'FULFILLED',
            status: 'SHIPPED',
            shippedAt: new Date(),
          },
        });

        await prisma.fulfillment.update({
          where: { id: fulfillment.id },
          data: {
            status: 'FULFILLED',
            shippedAt: new Date(),
          },
        });
      } else {
        await prisma.order.update({
          where: { id: orderId },
          data: {
            fulfillmentStatus: 'PARTIAL',
          },
        });
      }
    }

    res.status(201).json({ fulfillment });
  } catch (error) {
    console.error('Create fulfillment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getFulfillments = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { orderId, status } = req.query;

    const where: any = {};
    if (orderId) where.orderId = orderId;
    if (status) where.status = status;

    const fulfillments = await prisma.fulfillment.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            customer: {
              select: {
                id: true,
                email: true,
                fullName: true,
              },
            },
          },
        },
        items: {
          include: {
            orderItem: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ fulfillments });
  } catch (error) {
    console.error('Get fulfillments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createReturn = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { orderId, reason, items, refundAmount } = req.body;

    if (!orderId || !items || items.length === 0) {
      res.status(400).json({ error: 'Order ID and items are required' });
      return;
    }

    // Generate return number
    const returnCount = await prisma.orderReturn.count();
    const returnNumber = `RT-${String(returnCount + 1).padStart(6, '0')}`;

    const returnOrder = await prisma.orderReturn.create({
      data: {
        orderId,
        returnNumber,
        reason,
        status: 'PENDING',
        refundAmount: refundAmount ? parseFloat(refundAmount) : null,
        items: {
          create: items.map((item: any) => ({
            orderItemId: item.orderItemId,
            quantity: item.quantity,
            condition: item.condition,
            notes: item.notes,
          })),
        },
      },
      include: {
        order: true,
        items: {
          include: {
            orderItem: true,
          },
        },
      },
    });

    res.status(201).json({ return: returnOrder });
  } catch (error) {
    console.error('Create return error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getReturns = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { orderId, status } = req.query;

    const where: any = {};
    if (orderId) where.orderId = orderId;
    if (status) where.status = status;

    const returns = await prisma.orderReturn.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            customer: {
              select: {
                id: true,
                email: true,
                fullName: true,
              },
            },
          },
        },
        items: {
          include: {
            orderItem: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ returns });
  } catch (error) {
    console.error('Get returns error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};


