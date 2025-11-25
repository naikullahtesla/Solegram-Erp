import { Response } from 'express';
import { PrismaClient, FinancialTransactionType, TransactionStatus } from '@prisma/client';
import { AuthRequest } from '../../shared/middleware/authenticate';
import { createAuditLog } from '../../shared/utils/auditLog';

const prisma = new PrismaClient();

export const getTransactions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '50',
      type,
      status,
      startDate,
      endDate,
      referenceType,
      referenceId,
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    const where: any = {};
    if (type) where.type = type;
    if (status) where.status = status;
    if (referenceType) where.referenceType = referenceType;
    if (referenceId) where.referenceId = referenceId;
    if (startDate || endDate) {
      where.transactionDate = {};
      if (startDate) where.transactionDate.gte = new Date(startDate as string);
      if (endDate) where.transactionDate.lte = new Date(endDate as string);
    }

    const [transactions, total] = await Promise.all([
      prisma.financialTransaction.findMany({
        where,
        skip,
        take,
        orderBy: { transactionDate: 'desc' },
      }),
      prisma.financialTransaction.count({ where }),
    ]);

    res.json({
      transactions,
      pagination: {
        page: parseInt(page as string),
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createTransaction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const {
      type,
      category,
      referenceType,
      referenceId,
      amount,
      currency,
      transactionDate,
      dueDate,
      description,
      notes,
    } = req.body;

    if (!type || !amount) {
      res.status(400).json({ error: 'Type and amount are required' });
      return;
    }

    const transaction = await prisma.financialTransaction.create({
      data: {
        type: type as FinancialTransactionType,
        category,
        referenceType,
        referenceId,
        amount: parseFloat(amount),
        currency: currency || 'PKR',
        transactionDate: transactionDate ? new Date(transactionDate) : new Date(),
        dueDate: dueDate ? new Date(dueDate) : null,
        description,
        notes,
        status: 'PENDING',
      },
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'CREATE',
      entityType: 'FinancialTransaction',
      entityId: transaction.id,
      changes: { type, amount },
    });

    res.status(201).json({ transaction });
  } catch (error) {
    console.error('Create transaction error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getFinancialSummary = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, currency } = req.query;

    const where: any = {
      status: 'CLEARED',
    };
    if (currency) where.currency = currency;
    if (startDate || endDate) {
      where.transactionDate = {};
      if (startDate) where.transactionDate.gte = new Date(startDate as string);
      if (endDate) where.transactionDate.lte = new Date(endDate as string);
    }

    const transactions = await prisma.financialTransaction.findMany({
      where,
    });

    const summary = {
      revenue: transactions
        .filter((t) => t.type === 'REVENUE')
        .reduce((sum, t) => sum + Number(t.amount), 0),
      costOfGoods: transactions
        .filter((t) => t.type === 'COST_OF_GOODS')
        .reduce((sum, t) => sum + Number(t.amount), 0),
      expenses: transactions
        .filter((t) => t.type === 'EXPENSE')
        .reduce((sum, t) => sum + Number(t.amount), 0),
      paymentsReceived: transactions
        .filter((t) => t.type === 'PAYMENT_RECEIVED')
        .reduce((sum, t) => sum + Number(t.amount), 0),
      paymentsMade: transactions
        .filter((t) => t.type === 'PAYMENT_MADE')
        .reduce((sum, t) => sum + Number(t.amount), 0),
      refunds: transactions
        .filter((t) => t.type === 'REFUND')
        .reduce((sum, t) => sum + Number(t.amount), 0),
    };

    summary.grossProfit = summary.revenue - summary.costOfGoods;
    summary.netProfit = summary.grossProfit - summary.expenses;

    res.json({ summary });
  } catch (error) {
    console.error('Get financial summary error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getMarginReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;

    const where: any = {};
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const orders = await prisma.order.findMany({
      where: {
        ...where,
        status: { not: 'CANCELLED' },
      },
      include: {
        items: {
          include: {
            product: true,
            variant: true,
          },
        },
      },
    });

    const marginData: any[] = [];

    for (const order of orders) {
      for (const item of order.items) {
        const revenue = Number(item.totalPrice);
        const cost = item.costPrice ? Number(item.costPrice) * item.quantity : 0;
        const margin = revenue - cost;
        const marginPercent = revenue > 0 ? (margin / revenue) * 100 : 0;

        marginData.push({
          orderId: order.id,
          orderNumber: order.orderNumber,
          productId: item.productId,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          quantity: item.quantity,
          revenue,
          cost,
          margin,
          marginPercent,
          currency: order.currency,
        });
      }
    }

    // Aggregate by product
    const productMargins = marginData.reduce((acc: any, item: any) => {
      const key = item.productId;
      if (!acc[key]) {
        acc[key] = {
          productId: item.productId,
          productName: item.productName,
          totalRevenue: 0,
          totalCost: 0,
          totalQuantity: 0,
          items: [],
        };
      }
      acc[key].totalRevenue += item.revenue;
      acc[key].totalCost += item.cost;
      acc[key].totalQuantity += item.quantity;
      acc[key].items.push(item);
      return acc;
    }, {});

    const aggregated = Object.values(productMargins).map((product: any) => ({
      ...product,
      totalMargin: product.totalRevenue - product.totalCost,
      averageMarginPercent:
        product.totalRevenue > 0
          ? ((product.totalRevenue - product.totalCost) / product.totalRevenue) * 100
          : 0,
    }));

    res.json({ margins: aggregated, details: marginData });
  } catch (error) {
    console.error('Get margin report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};


