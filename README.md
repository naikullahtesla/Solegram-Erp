# SoleGlam ERP System

A comprehensive Enterprise Resource Planning (ERP) system for SoleGlam footwear & bags e-commerce brand.

## Overview

SoleGlam ERP integrates with the Shopify website to manage:
- Product & Catalogue Management
- Inventory & Warehouse Operations
- Order Processing & Sales
- Purchasing & Supplier Management
- Finance & Accounting
- Reporting & Dashboards

## Tech Stack

### Backend
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Authentication**: JWT with role-based access control
- **Real-time**: Socket.io (WebSockets)

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **UI Library**: Tailwind CSS + shadcn/ui
- **State Management**: React Query (TanStack Query)
- **Forms**: React Hook Form + Zod

### Integration
- **E-commerce**: Shopify REST/GraphQL API
- **Webhooks**: Real-time order and inventory sync

## Project Structure

```
solegram/
├── backend/           # Express API server
│   ├── src/
│   │   ├── modules/   # Feature modules (products, inventory, orders, etc.)
│   │   ├── shared/    # Shared utilities, middleware, types
│   │   └── config/    # Configuration files
│   └── prisma/        # Database schema and migrations
├── frontend/          # Next.js application
│   └── src/
│       ├── app/       # Next.js app router pages
│       ├── components/# React components
│       └── lib/       # Utilities, API clients
└── shared/            # Shared types and utilities
```

## Features

### Core Modules
- ✅ Product & Catalogue Management with variants (size, color)
- ✅ Inventory tracking with multi-location support
- ✅ Order processing workflow (creation → picking → packing → dispatch)
- ✅ Purchasing & supplier management
- ✅ Finance tracking (costs, revenue, margins)
- ✅ Reporting & dashboards
- ✅ User roles & permissions (Admin, Warehouse, Sales, Finance)

### Integrations
- ✅ Shopify order sync (real-time via webhooks)
- ✅ Shopify inventory sync (bidirectional)
- ✅ Multi-currency support (PKR, AED)

### Customization
- ✅ Modular architecture (add/remove modules)
- ✅ Configurable attributes and workflows
- ✅ Custom report builder
- ✅ API for future extensions

## Quick Start

See [Quick Start Guide](./docs/QUICK_START.md) for detailed setup instructions.

### Prerequisites
- Node.js 18+ 
- PostgreSQL 14+
- npm or yarn

### Quick Setup

1. **Install dependencies**
```bash
npm install
cd backend && npm install
cd ../frontend && npm install
```

2. **Set up database**
```bash
# Create database
createdb soleglam

# Run migrations
cd backend
npx prisma migrate dev
npx prisma generate

# Seed initial data
npm run prisma:seed
```

3. **Configure environment**
- Copy `backend/.env.example` to `backend/.env` and update values
- Copy `frontend/.env.example` to `frontend/.env.local` and update values

4. **Start servers**
```bash
# From root directory
npm run dev
```

5. **Access application**
- Frontend: http://localhost:3000
- Backend: http://localhost:3001
- Login: `admin@soleglam.com` / `admin123`
- Master user (manages other users): `master@soleglam.com` / `master123`

## Deployment

### Quick Deploy with Docker

The easiest way to deploy is using Docker Compose:

```bash
# 1. Copy environment file
cp .env.example .env
# Edit .env with your production values

# 2. Deploy (Linux/Mac)
chmod +x deploy.sh
./deploy.sh

# Or on Windows
.\deploy.ps1

# 3. Or manually
docker-compose up -d --build
docker-compose exec backend npx prisma migrate deploy
```

### Deployment Options

The system can be deployed on:
- **Docker** (Recommended) - See [Deployment Guide](./docs/DEPLOYMENT.md)
- AWS (EC2, RDS, S3)
- DigitalOcean (Droplets, Managed PostgreSQL)
- Railway / Render (One-click deployment)
- On-premises servers

📖 **See [Deployment Guide](./docs/DEPLOYMENT.md) for detailed instructions.**

## Documentation

- [API Documentation](./docs/API.md)
- [User Guide](./docs/USER_GUIDE.md)
- [Admin Guide](./docs/ADMIN_GUIDE.md)
- [Development Guide](./docs/DEVELOPMENT.md)

## License

Proprietary - SoleGlam

