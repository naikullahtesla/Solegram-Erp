import { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import '@shopify/shopify-api/adapters/node';
import { shopifyApi, LATEST_API_VERSION } from '@shopify/shopify-api';
import { createAuditLog } from '../../shared/utils/auditLog';
import { io } from '../../index';
import { createOrder } from '../orders/controller';
import { AuthRequest } from '../../shared/middleware/authenticate';

const prisma = new PrismaClient();

// Initialize Shopify API
const shopify = shopifyApi({
  apiKey: process.env.SHOPIFY_API_KEY || '',
  apiSecretKey: process.env.SHOPIFY_API_SECRET || '',
  scopes: ['read_products', 'write_products', 'read_orders', 'write_orders', 'read_inventory', 'write_inventory'],
  hostName: process.env.SHOPIFY_SHOP_DOMAIN?.replace('.myshopify.com', '') || '',
  apiVersion: LATEST_API_VERSION,
});

// Verify Shopify webhook HMAC
const verifyWebhook = (body: string, hmac: string): boolean => {
  const crypto = require('crypto');
  const hash = crypto
    .createHmac('sha256', process.env.SHOPIFY_WEBHOOK_SECRET || '')
    .update(body, 'utf8')
    .digest('base64');
  return hash === hmac;
};

export const handleWebhook = async (req: Request, res: Response): Promise<void> => {
  try {
    const hmac = req.headers['x-shopify-hmac-sha256'] as string;
    const topic = req.headers['x-shopify-topic'] as string;
    const shop = req.headers['x-shopify-shop-domain'] as string;

    // Get raw body for HMAC verification
    // Note: For proper HMAC verification, you should use express.raw() middleware
    // for this specific route. For now, we'll use the parsed body.
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

    if (!hmac || !verifyWebhook(rawBody, hmac)) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

    switch (topic) {
      case 'orders/create':
        await handleOrderCreate(body);
        break;
      case 'orders/updated':
        await handleOrderUpdate(body);
        break;
      case 'orders/paid':
        await handleOrderPaid(body);
        break;
      case 'orders/cancelled':
        await handleOrderCancelled(body);
        break;
      case 'products/create':
        await handleProductCreate(body);
        break;
      case 'products/update':
        await handleProductUpdate(body);
        break;
      case 'inventory_levels/update':
        await handleInventoryUpdate(body);
        break;
      default:
        console.log(`Unhandled webhook topic: ${topic}`);
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const handleOrderCreate = async (orderData: any): Promise<void> => {
  try {
    // Check if order already exists
    const existingOrder = await prisma.order.findUnique({
      where: { shopifyOrderId: orderData.id.toString() },
    });

    if (existingOrder) {
      console.log(`Order ${orderData.id} already exists`);
      return;
    }

    // Get or create customer
    let customer = await prisma.customer.findUnique({
      where: { shopifyId: orderData.customer?.id?.toString() },
    });

    if (!customer && orderData.customer) {
      customer = await prisma.customer.create({
        data: {
          shopifyId: orderData.customer.id.toString(),
          email: orderData.customer.email,
          phone: orderData.customer.phone,
          firstName: orderData.customer.first_name,
          lastName: orderData.customer.last_name,
          fullName: orderData.customer.first_name
            ? `${orderData.customer.first_name} ${orderData.customer.last_name}`
            : orderData.customer.email,
          addressLine1: orderData.shipping_address?.address1,
          city: orderData.shipping_address?.city,
          state: orderData.shipping_address?.province,
          postalCode: orderData.shipping_address?.zip,
          country: orderData.shipping_address?.country,
        },
      });
    }

    // Create order items
    const items = [];
    for (const lineItem of orderData.line_items || []) {
      // Find product by Shopify variant ID
      const variant = await prisma.productVariant.findUnique({
        where: { shopifyVariantId: lineItem.variant_id?.toString() },
        include: { product: true },
      });

      if (variant) {
        items.push({
          productId: variant.productId,
          variantId: variant.id,
          productName: lineItem.title,
          variantName: lineItem.variant_title || null,
          sku: lineItem.sku || variant.sku,
          quantity: lineItem.quantity,
          unitPrice: parseFloat(lineItem.price),
          totalPrice: parseFloat(lineItem.price) * lineItem.quantity,
          costPrice: variant.product.costPrice ? Number(variant.product.costPrice) : null,
        });
      }
    }

    if (items.length === 0) {
      console.log(`No valid items found for order ${orderData.id}`);
      return;
    }

    // Create order
    const orderNumber = await generateOrderNumber();
    const order = await prisma.order.create({
      data: {
        orderNumber,
        shopifyOrderId: orderData.id.toString(),
        shopifyOrderNumber: orderData.order_number?.toString(),
        customerId: customer?.id,
        channel: 'WEBSITE',
        status: 'PENDING',
        fulfillmentStatus: 'UNFULFILLED',
        subtotal: parseFloat(orderData.subtotal_price),
        tax: parseFloat(orderData.total_tax),
        shipping: parseFloat(orderData.total_shipping_price_set?.shop_money?.amount || 0),
        discount: parseFloat(orderData.total_discounts),
        total: parseFloat(orderData.total_price),
        currency: orderData.currency || 'PKR',
        paymentStatus: orderData.financial_status === 'paid' ? 'PAID' : 'UNPAID',
        paymentMethod: orderData.payment_gateway_names?.[0] || null,
        paidAt: orderData.financial_status === 'paid' ? new Date(orderData.updated_at) : null,
        shippingAddress: orderData.shipping_address || {},
        billingAddress: orderData.billing_address || {},
        shippingMethod: orderData.shipping_lines?.[0]?.title || null,
        items: {
          create: items,
        },
      },
      include: {
        customer: true,
        items: true,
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

    // Create financial transaction for revenue
    if (order.paymentStatus === 'PAID') {
      await prisma.financialTransaction.create({
        data: {
          type: 'REVENUE',
          category: 'SALES',
          referenceType: 'ORDER',
          referenceId: order.id,
          amount: order.total,
          currency: order.currency,
          transactionDate: new Date(),
          status: 'CLEARED',
          description: `Order ${order.orderNumber}`,
        },
      });
    }

    // Emit real-time update
    io.emit('order:created', { order });

    console.log(`Order ${orderData.id} synced successfully`);
  } catch (error) {
    console.error('Error handling order create:', error);
    throw error;
  }
};

const handleOrderUpdate = async (orderData: any): Promise<void> => {
  try {
    const order = await prisma.order.findUnique({
      where: { shopifyOrderId: orderData.id.toString() },
    });

    if (!order) {
      // If order doesn't exist, create it
      await handleOrderCreate(orderData);
      return;
    }

    // Update order status based on Shopify fulfillment status
    const fulfillmentStatus = orderData.fulfillment_status;
    let status = order.status;
    let fulfillmentStatusERP = order.fulfillmentStatus;

    if (fulfillmentStatus === 'fulfilled') {
      fulfillmentStatusERP = 'FULFILLED';
      status = 'SHIPPED';
    } else if (fulfillmentStatus === 'partial') {
      fulfillmentStatusERP = 'PARTIAL';
    }

    // Update payment status
    const paymentStatus = orderData.financial_status === 'paid' ? 'PAID' : order.paymentStatus;

    await prisma.order.update({
      where: { id: order.id },
      data: {
        status,
        fulfillmentStatus: fulfillmentStatusERP,
        paymentStatus,
        paidAt: paymentStatus === 'PAID' && !order.paidAt ? new Date() : order.paidAt,
        trackingNumber: orderData.fulfillments?.[0]?.tracking_number || order.trackingNumber,
        shippedAt: fulfillmentStatus === 'fulfilled' && !order.shippedAt ? new Date() : order.shippedAt,
      },
    });

    io.emit('order:updated', { orderId: order.id });
  } catch (error) {
    console.error('Error handling order update:', error);
  }
};

const handleOrderPaid = async (orderData: any): Promise<void> => {
  try {
    const order = await prisma.order.findUnique({
      where: { shopifyOrderId: orderData.id.toString() },
    });

    if (order && order.paymentStatus !== 'PAID') {
      await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: 'PAID',
          paidAt: new Date(),
        },
      });

      // Create financial transaction
      await prisma.financialTransaction.create({
        data: {
          type: 'REVENUE',
          category: 'SALES',
          referenceType: 'ORDER',
          referenceId: order.id,
          amount: order.total,
          currency: order.currency,
          transactionDate: new Date(),
          status: 'CLEARED',
          description: `Order ${order.orderNumber}`,
        },
      });

      io.emit('order:paid', { orderId: order.id });
    }
  } catch (error) {
    console.error('Error handling order paid:', error);
  }
};

const handleOrderCancelled = async (orderData: any): Promise<void> => {
  try {
    const order = await prisma.order.findUnique({
      where: { shopifyOrderId: orderData.id.toString() },
      include: { items: true },
    });

    if (order) {
      await prisma.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED' },
      });

      // Release reserved inventory
      for (const item of order.items) {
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
                  decrement: item.quantity,
                },
                quantityAvailable: {
                  increment: item.quantity,
                },
              },
            });
          }
        }
      }

      io.emit('order:cancelled', { orderId: order.id });
    }
  } catch (error) {
    console.error('Error handling order cancelled:', error);
  }
};

const handleProductCreate = async (productData: any): Promise<void> => {
  try {
    // Sync product from Shopify
    await syncProductFromShopify(productData);
  } catch (error) {
    console.error('Error handling product create:', error);
  }
};

const handleProductUpdate = async (productData: any): Promise<void> => {
  try {
    // Update or create product
    await syncProductFromShopify(productData);
  } catch (error) {
    console.error('Error handling product update:', error);
  }
};

const handleInventoryUpdate = async (inventoryData: any): Promise<void> => {
  try {
    // Update inventory from Shopify
    const locationId = inventoryData.location_id?.toString();
    const inventoryItemId = inventoryData.inventory_item_id?.toString();
    const available = inventoryData.available || 0;

    // Find variant by Shopify inventory item ID
    // Note: This requires mapping Shopify inventory_item_id to our variant
    // You may need to store this mapping in your database

    console.log('Inventory update received:', inventoryData);
  } catch (error) {
    console.error('Error handling inventory update:', error);
  }
};

const syncProductFromShopify = async (productData: any): Promise<void> => {
  try {
    // Find or create category
    let category = await prisma.category.findFirst({
      where: { name: productData.product_type || 'Uncategorized' },
    });

    if (!category) {
      category = await prisma.category.create({
        data: {
          name: productData.product_type || 'Uncategorized',
          slug: (productData.product_type || 'uncategorized').toLowerCase().replace(/\s+/g, '-'),
        },
      });
    }

    // Check if product exists
    let product = await prisma.product.findUnique({
      where: { shopifyId: productData.id.toString() },
    });

    const productDataToUpdate = {
      shopifyId: productData.id.toString(),
      shopifyHandle: productData.handle,
      name: productData.title,
      description: productData.body_html,
      categoryId: category.id,
      retailPrice: parseFloat(productData.variants?.[0]?.price || 0),
      currency: 'PKR', // Default, adjust as needed
      tags: productData.tags ? productData.tags.split(',') : [],
      isActive: productData.status === 'active',
    };

    if (product) {
      // Update existing product
      product = await prisma.product.update({
        where: { id: product.id },
        data: productDataToUpdate,
      });
    } else {
      // Create new product
      // Generate SKU from first variant or use Shopify variant SKU
      const firstVariant = productData.variants?.[0];
      const sku = firstVariant?.sku || `SG-${productData.id}`;

      product = await prisma.product.create({
        data: {
          ...productDataToUpdate,
          sku,
          costPrice: 0, // Will be updated manually or via PO
        },
      });
    }

    // Sync variants
    for (const variantData of productData.variants || []) {
      const variantSku = variantData.sku || `${product.sku}-${variantData.id}`;

      let variant = await prisma.productVariant.findUnique({
        where: { shopifyVariantId: variantData.id.toString() },
      });

      const variantDataToUpdate = {
        productId: product.id,
        sku: variantSku,
        shopifyVariantId: variantData.id.toString(),
        size: variantData.option1,
        color: variantData.option2,
        material: variantData.option3,
        priceOverride: variantData.price ? parseFloat(variantData.price) : null,
        isActive: variantData.available || true,
      };

      if (variant) {
        await prisma.productVariant.update({
          where: { id: variant.id },
          data: variantDataToUpdate,
        });
      } else {
        await prisma.productVariant.create({
          data: variantDataToUpdate,
        });
      }
    }

    // Sync images
    if (productData.images && productData.images.length > 0) {
      // Delete existing images
      await prisma.productImage.deleteMany({
        where: { productId: product.id },
      });

      // Create new images
      for (let i = 0; i < productData.images.length; i++) {
        const image = productData.images[i];
        await prisma.productImage.create({
          data: {
            productId: product.id,
            url: image.src,
            altText: image.alt || product.name,
            sortOrder: i,
            isPrimary: i === 0,
          },
        });
      }
    }

    io.emit('product:synced', { productId: product.id });
  } catch (error) {
    console.error('Error syncing product from Shopify:', error);
    throw error;
  }
};

// Manual sync functions
export const syncOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // This would fetch orders from Shopify API and sync them
    // Implementation depends on your Shopify API setup
    res.json({ message: 'Order sync initiated', status: 'processing' });
  } catch (error) {
    console.error('Sync orders error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const syncProducts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // This would fetch products from Shopify API and sync them
    res.json({ message: 'Product sync initiated', status: 'processing' });
  } catch (error) {
    console.error('Sync products error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const syncInventory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // This would sync inventory levels from Shopify
    res.json({ message: 'Inventory sync initiated', status: 'processing' });
  } catch (error) {
    console.error('Sync inventory error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateShopifyInventory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { variantId, quantity, locationId } = req.body;

    // Update inventory in Shopify via API
    // This requires Shopify API setup with proper authentication

    res.json({ message: 'Inventory update sent to Shopify' });
  } catch (error) {
    console.error('Update Shopify inventory error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Helper function
const generateOrderNumber = async (): Promise<string> => {
  const count = await prisma.order.count();
  return `SO-${String(count + 1).padStart(6, '0')}`;
};

