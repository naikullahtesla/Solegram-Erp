import { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../../shared/middleware/authenticate';
import { createAuditLog } from '../../shared/utils/auditLog';

const prisma = new PrismaClient();

export const getProducts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '50',
      categoryId,
      search,
      isActive,
      minPrice,
      maxPrice,
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    const where: any = {};
    if (categoryId) where.categoryId = categoryId as string;
    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { sku: { contains: search as string, mode: 'insensitive' } },
        { styleCode: { contains: search as string, mode: 'insensitive' } },
      ];
    }
    if (isActive !== undefined) where.isActive = isActive === 'true';
    if (minPrice || maxPrice) {
      where.retailPrice = {};
      if (minPrice) where.retailPrice.gte = parseFloat(minPrice as string);
      if (maxPrice) where.retailPrice.lte = parseFloat(maxPrice as string);
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take,
        include: {
          category: true,
          variants: true,
          images: {
            orderBy: { sortOrder: 'asc' },
          },
          _count: {
            select: { inventoryItems: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.product.count({ where }),
    ]);

    res.json({
      products,
      pagination: {
        page: parseInt(page as string),
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        variants: {
          include: {
            inventoryItems: {
              include: {
                location: true,
              },
            },
          },
        },
        images: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    res.json({ product });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const {
      sku,
      styleCode,
      name,
      description,
      categoryId,
      costPrice,
      retailPrice,
      currency,
      variants,
      images,
      tags,
      customAttributes,
    } = req.body;

    // Validate required fields
    if (!sku || !name || !categoryId || !retailPrice) {
      res.status(400).json({ error: 'Missing required fields' });
      return;
    }

    // Create product with variants and images
    const product = await prisma.product.create({
      data: {
        sku,
        styleCode,
        name,
        description,
        categoryId,
        costPrice: costPrice ? parseFloat(costPrice) : 0,
        retailPrice: parseFloat(retailPrice),
        currency: currency || 'PKR',
        tags: tags || [],
        customAttributes: customAttributes || {},
        variants: variants
          ? {
              create: variants.map((v: any) => ({
                sku: v.sku,
                size: v.size,
                color: v.color,
                material: v.material,
                style: v.style,
                priceOverride: v.priceOverride ? parseFloat(v.priceOverride) : null,
                barcode: v.barcode,
                customAttributes: v.customAttributes || {},
              })),
            }
          : undefined,
        images: images
          ? {
              create: images.map((img: any, index: number) => ({
                url: img.url,
                altText: img.altText,
                sortOrder: img.sortOrder ?? index,
                isPrimary: img.isPrimary ?? index === 0,
              })),
            }
          : undefined,
      },
      include: {
        category: true,
        variants: true,
        images: true,
      },
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'CREATE',
      entityType: 'Product',
      entityId: product.id,
      changes: { sku, name },
    });

    res.status(201).json({ product });
  } catch (error: any) {
    console.error('Create product error:', error);
    if (error.code === 'P2002') {
      res.status(409).json({ error: 'Product with this SKU already exists' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const updateData = req.body;

    // Get existing product for audit log
    const existingProduct = await prisma.product.findUnique({
      where: { id },
    });

    if (!existingProduct) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    // Update product
    const product = await prisma.product.update({
      where: { id },
      data: {
        ...updateData,
        costPrice: updateData.costPrice ? parseFloat(updateData.costPrice) : undefined,
        retailPrice: updateData.retailPrice ? parseFloat(updateData.retailPrice) : undefined,
      },
      include: {
        category: true,
        variants: true,
        images: true,
      },
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'UPDATE',
      entityType: 'Product',
      entityId: product.id,
      changes: { before: existingProduct, after: product },
    });

    res.json({ product });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    // Soft delete - set isActive to false
    await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });

    // Create audit log
    await createAuditLog({
      userId: req.user.id,
      action: 'DELETE',
      entityType: 'Product',
      entityId: id,
      changes: { sku: product.sku },
    });

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getCategories = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      include: {
        _count: {
          select: { products: true },
        },
        children: {
          where: { isActive: true },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    res.json({ categories });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createCategory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { name, slug, description, parentId, sortOrder } = req.body;

    if (!name || !slug) {
      res.status(400).json({ error: 'Name and slug are required' });
      return;
    }

    const category = await prisma.category.create({
      data: {
        name,
        slug,
        description,
        parentId,
        sortOrder: sortOrder || 0,
      },
    });

    res.status(201).json({ category });
  } catch (error: any) {
    console.error('Create category error:', error);
    if (error.code === 'P2002') {
      res.status(409).json({ error: 'Category with this slug already exists' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateCategory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;
    const updateData = req.body;

    const category = await prisma.category.update({
      where: { id },
      data: updateData,
    });

    res.json({ category });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteCategory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { id } = req.params;

    // Soft delete
    await prisma.category.update({
      where: { id },
      data: { isActive: false },
    });

    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};


