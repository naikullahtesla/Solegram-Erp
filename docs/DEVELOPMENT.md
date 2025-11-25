# Development Guide

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm or yarn

## Setup

### 1. Clone the repository

```bash
git clone <repository-url>
cd solegram
```

### 2. Install dependencies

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

### 3. Set up PostgreSQL database

Create a PostgreSQL database:

```sql
CREATE DATABASE soleglam;
```

### 4. Configure environment variables

#### Backend

Copy `backend/.env.example` to `backend/.env` and update the values:

```bash
cd backend
cp .env.example .env
```

Update the following:
- `DATABASE_URL`: Your PostgreSQL connection string
- `JWT_SECRET`: A random secret for JWT tokens
- `SHOPIFY_*`: Your Shopify API credentials

#### Frontend

Copy `frontend/.env.example` to `frontend/.env.local`:

```bash
cd frontend
cp .env.example .env.local
```

Update `NEXT_PUBLIC_API_URL` if your backend runs on a different port.

### 5. Run database migrations

```bash
cd backend
npx prisma migrate dev
npx prisma generate
```

### 6. Seed initial data (optional)

You can create a seed script to populate initial data like categories, locations, and an admin user.

### 7. Start development servers

#### Option 1: Run separately

```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev
```

#### Option 2: Run from root (if using concurrently)

```bash
npm run dev
```

### 8. Access the application

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- Prisma Studio: `cd backend && npx prisma studio`

## Project Structure

```
solegram/
├── backend/                 # Express API server
│   ├── src/
│   │   ├── modules/        # Feature modules
│   │   │   ├── auth/
│   │   │   ├── products/
│   │   │   ├── inventory/
│   │   │   ├── orders/
│   │   │   ├── suppliers/
│   │   │   ├── finance/
│   │   │   ├── reports/
│   │   │   └── shopify/
│   │   ├── shared/         # Shared utilities
│   │   │   ├── middleware/
│   │   │   └── utils/
│   │   └── index.ts        # Entry point
│   └── prisma/
│       └── schema.prisma   # Database schema
├── frontend/               # Next.js application
│   └── src/
│       ├── app/           # Next.js app router
│       ├── components/    # React components
│       └── lib/           # Utilities, API clients
└── docs/                  # Documentation
```

## Database Schema

The database schema is defined in `backend/prisma/schema.prisma`. After making changes:

```bash
cd backend
npx prisma migrate dev --name <migration-name>
npx prisma generate
```

## Adding New Modules

1. Create a new folder in `backend/src/modules/`
2. Create `routes.ts` and `controller.ts`
3. Add routes to `backend/src/index.ts`
4. Create corresponding frontend pages/components

## Testing

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

## Building for Production

```bash
# Backend
cd backend
npm run build

# Frontend
cd frontend
npm run build
```

## Deployment

See deployment documentation for instructions on deploying to AWS, DigitalOcean, or on-premises servers.

## Troubleshooting

### Database connection issues

- Verify PostgreSQL is running
- Check `DATABASE_URL` in `.env`
- Ensure database exists

### Port already in use

- Change `PORT` in backend `.env`
- Update `NEXT_PUBLIC_API_URL` in frontend `.env.local`

### Prisma client errors

```bash
cd backend
npx prisma generate
```

## Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request


