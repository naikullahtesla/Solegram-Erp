import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { getDefaultPermissions } from '../src/shared/utils/permissions';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create master user
  const masterPassword = await bcrypt.hash('master123', 10);
  const master = await prisma.user.upsert({
    where: { email: 'master@soleglam.com' },
    update: {},
    create: {
      email: 'master@soleglam.com',
      passwordHash: masterPassword,
      firstName: 'Master',
      lastName: 'Admin',
      role: 'MASTER',
      isActive: true,
      permissions: getDefaultPermissions('MASTER'),
    },
  });
  console.log('Created master user:', master.email);

  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@soleglam.com' },
    update: {},
    create: {
      email: 'admin@soleglam.com',
      passwordHash: adminPassword,
      firstName: 'Admin',
      lastName: 'User',
      role: 'ADMIN',
      isActive: true,
      permissions: getDefaultPermissions('ADMIN'),
    },
  });
  console.log('Created admin user:', admin.email);

  // Create warehouse user
  const warehousePassword = await bcrypt.hash('warehouse123', 10);
  const warehouse = await prisma.user.upsert({
    where: { email: 'warehouse@soleglam.com' },
    update: {},
    create: {
      email: 'warehouse@soleglam.com',
      passwordHash: warehousePassword,
      firstName: 'Warehouse',
      lastName: 'Staff',
      role: 'WAREHOUSE',
      isActive: true,
      permissions: getDefaultPermissions('WAREHOUSE'),
    },
  });
  console.log('Created warehouse user:', warehouse.email);

  // Create default location
  const location = await prisma.location.upsert({
    where: { code: 'MAIN-WH' },
    update: {},
    create: {
      name: 'Main Warehouse',
      code: 'MAIN-WH',
      address: '123 Warehouse Street',
      city: 'Karachi',
      country: 'Pakistan',
      isActive: true,
      isDefault: true,
    },
  });
  console.log('Created location:', location.name);

  // Create categories
  const categories = [
    { name: 'Flats', slug: 'flats', description: 'Flat shoes' },
    { name: 'Heels', slug: 'heels', description: 'Heeled shoes' },
    { name: 'Bags', slug: 'bags', description: 'Handbags and purses' },
    { name: 'Sandals', slug: 'sandals', description: 'Sandals and slides' },
  ];

  for (const categoryData of categories) {
    const category = await prisma.category.upsert({
      where: { slug: categoryData.slug },
      update: {},
      create: categoryData,
    });
    console.log('Created category:', category.name);
  }

  // Create a sample supplier
  const supplier = await prisma.supplier.upsert({
    where: { code: 'SUP-001' },
    update: {},
    create: {
      name: 'Sample Supplier',
      code: 'SUP-001',
      contactName: 'John Doe',
      email: 'supplier@example.com',
      phone: '+92-300-1234567',
      address: '123 Supplier Street',
      city: 'Karachi',
      country: 'Pakistan',
      paymentTerms: 'NET_30',
      leadTimeDays: 14,
      currency: 'PKR',
      isActive: true,
    },
  });
  console.log('Created supplier:', supplier.name);

  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


