# Quick Start Guide

## Prerequisites

- Node.js 18+ installed
- PostgreSQL 14+ installed and running
- npm or yarn package manager

## Step 1: Install Dependencies

```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

## Step 2: Set Up Database

1. Create PostgreSQL database:
```sql
CREATE DATABASE soleglam;
```

2. Configure database connection in `backend/.env`:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/soleglam?schema=public"
```

## Step 3: Run Database Migrations

```bash
cd backend
npx prisma migrate dev
npx prisma generate
```

## Step 4: Seed Initial Data

```bash
cd backend
npm run prisma:seed
```

This creates:
- Admin user: `admin@soleglam.com` / `admin123`
- Warehouse user: `warehouse@soleglam.com` / `warehouse123`
- Default location: Main Warehouse
- Sample categories: Flats, Heels, Bags, Sandals
- Sample supplier: Sample Supplier

## Step 5: Configure Environment Variables

### Backend (`backend/.env`)
```env
DATABASE_URL="postgresql://user:password@localhost:5432/soleglam?schema=public"
PORT=3001
NODE_ENV=development
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_EXPIRES_IN="7d"
SHOPIFY_SHOP_DOMAIN="your-shop.myshopify.com"
SHOPIFY_API_KEY="your-shopify-api-key"
SHOPIFY_API_SECRET="your-shopify-api-secret"
SHOPIFY_WEBHOOK_SECRET="your-webhook-secret"
CORS_ORIGIN="http://localhost:3000"
DEFAULT_CURRENCY="PKR"
SUPPORTED_CURRENCIES="PKR,AED"
```

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

## Step 6: Start Development Servers

### Option 1: Run from root (recommended)
```bash
npm run dev
```

### Option 2: Run separately

Terminal 1 - Backend:
```bash
cd backend
npm run dev
```

Terminal 2 - Frontend:
```bash
cd frontend
npm run dev
```

## Step 7: Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **API Health Check**: http://localhost:3001/health
- **Prisma Studio**: `cd backend && npx prisma studio`

## Step 8: Login

Use the seeded admin account:
- Email: `admin@soleglam.com`
- Password: `admin123`

## Next Steps

1. **Configure Shopify Integration** (if using Shopify):
   - Set up Shopify API credentials
   - Configure webhooks in Shopify admin
   - Test order sync

2. **Add Products**:
   - Navigate to Products
   - Create product categories
   - Add products with variants

3. **Set Up Inventory**:
   - Configure warehouse locations
   - Set reorder points
   - Add initial stock

4. **Test Order Flow**:
   - Create a test order
   - Process through workflow
   - Test fulfillment

## Troubleshooting

### Database Connection Error
- Verify PostgreSQL is running
- Check DATABASE_URL in `.env`
- Ensure database exists

### Port Already in Use
- Change PORT in backend `.env`
- Update NEXT_PUBLIC_API_URL in frontend `.env.local`

### Prisma Client Errors
```bash
cd backend
npx prisma generate
```

### Module Not Found Errors
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

## Production Deployment

See `docs/DEPLOYMENT.md` for production deployment instructions.

## Need Help?

- Check `docs/DEVELOPMENT.md` for development guide
- Check `docs/API.md` for API documentation
- Check `docs/USER_GUIDE.md` for user guide
- Check `docs/ADMIN_GUIDE.md` for admin guide


