# SoleGlam ERP Deployment Guide

This guide covers deploying the SoleGlam ERP system to production using Docker.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Quick Start with Docker](#quick-start-with-docker)
- [Production Deployment](#production-deployment)
- [Environment Configuration](#environment-configuration)
- [Database Setup](#database-setup)
- [Deployment Options](#deployment-options)
- [Post-Deployment](#post-deployment)
- [Troubleshooting](#troubleshooting)

## Prerequisites

- Docker 20.10+ and Docker Compose 2.0+
- PostgreSQL 14+ (if not using Docker)
- Node.js 18+ (for local development)
- Git

## Quick Start with Docker

### 1. Clone and Setup

```bash
git clone <repository-url>
cd solegram
```

### 2. Configure Environment

Copy the example environment file and update with your values:

```bash
cp .env.example .env
```

Edit `.env` and update:
- Database credentials
- JWT secret (use a strong random string)
- API URLs
- Shopify credentials (if using)

### 3. Start Services

```bash
# Start all services (database, backend, frontend)
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### 4. Initialize Database

```bash
# Run migrations
docker-compose exec backend npx prisma migrate deploy

# Seed initial data (optional)
docker-compose exec backend npm run prisma:seed
```

### 5. Access Application

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- Health Check: http://localhost:3001/health

Default login credentials (from seed):
- Email: `admin@soleglam.com`
- Password: `admin123`

**⚠️ Change default credentials immediately in production!**

## Production Deployment

### Step 1: Prepare Production Environment

1. **Set up a production server** (AWS EC2, DigitalOcean, etc.)
2. **Install Docker and Docker Compose**
3. **Set up a reverse proxy** (Nginx, Traefik, or Cloudflare)

### Step 2: Configure Production Environment

Create a `.env` file with production values:

```bash
# Database - Use strong passwords!
POSTGRES_USER=soleglam_prod
POSTGRES_PASSWORD=<strong-random-password>
POSTGRES_DB=soleglam_prod

# Backend
BACKEND_PORT=3001
JWT_SECRET=<strong-random-secret-256-bits>

# Frontend
FRONTEND_PORT=3000
NEXT_PUBLIC_API_URL=https://api.yourdomain.com

# CORS - Update with your domain
CORS_ORIGIN=https://yourdomain.com

# Shopify
SHOPIFY_API_KEY=<your-production-key>
SHOPIFY_API_SECRET=<your-production-secret>
SHOPIFY_WEBHOOK_SECRET=<your-webhook-secret>
```

### Step 3: Build and Deploy

```bash
# Pull latest code
git pull origin main

# Build and start services
docker-compose up -d --build

# Run database migrations
docker-compose exec backend npx prisma migrate deploy

# Seed initial data (first time only)
docker-compose exec backend npm run prisma:seed
```

### Step 4: Set up Reverse Proxy (Nginx Example)

Create `/etc/nginx/sites-available/soleglam`:

```nginx
# Frontend
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

# Backend API
server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable and restart Nginx:

```bash
sudo ln -s /etc/nginx/sites-available/soleglam /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### Step 5: Set up SSL (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d api.yourdomain.com
```

## Environment Configuration

### Backend Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `DATABASE_URL` | PostgreSQL connection string | Yes | - |
| `PORT` | Backend server port | No | 3001 |
| `NODE_ENV` | Environment (development/production) | No | development |
| `JWT_SECRET` | Secret for JWT token signing | Yes | - |
| `JWT_EXPIRES_IN` | JWT token expiration | No | 7d |
| `CORS_ORIGIN` | Allowed CORS origin | Yes | - |
| `SHOPIFY_API_KEY` | Shopify API key | No | - |
| `SHOPIFY_API_SECRET` | Shopify API secret | No | - |
| `SHOPIFY_WEBHOOK_SECRET` | Shopify webhook secret | No | - |

### Frontend Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `NEXT_PUBLIC_API_URL` | Backend API URL | Yes | - |
| `NODE_ENV` | Environment | No | development |

## Database Setup

### Using Docker (Recommended)

The `docker-compose.yml` includes a PostgreSQL service. No additional setup needed.

### Using External Database

1. Update `DATABASE_URL` in `.env`:
   ```
   DATABASE_URL=postgresql://user:password@host:5432/soleglam?schema=public
   ```

2. Remove the `postgres` service from `docker-compose.yml`

3. Run migrations:
   ```bash
   docker-compose exec backend npx prisma migrate deploy
   ```

### Database Migrations

```bash
# Run migrations
docker-compose exec backend npx prisma migrate deploy

# Generate Prisma Client
docker-compose exec backend npx prisma generate

# Open Prisma Studio (for database management)
docker-compose exec backend npx prisma studio
```

### Database Backups

```bash
# Backup database
docker-compose exec postgres pg_dump -U soleglam soleglam > backup_$(date +%Y%m%d_%H%M%S).sql

# Restore database
docker-compose exec -T postgres psql -U soleglam soleglam < backup.sql
```

## Deployment Options

### Option 1: Docker Compose (Recommended for Small/Medium Scale)

- ✅ Simple setup
- ✅ All services in one place
- ✅ Easy backups
- ❌ Single server limitation

### Option 2: Kubernetes

For larger deployments, consider Kubernetes:

1. Create Kubernetes manifests
2. Use managed PostgreSQL (AWS RDS, DigitalOcean Managed DB)
3. Deploy backend and frontend as separate services
4. Use ingress for routing

### Option 3: Cloud Platforms

#### AWS
- EC2 for application servers
- RDS for PostgreSQL
- S3 for file storage
- CloudFront for CDN

#### DigitalOcean
- Droplets for application
- Managed PostgreSQL
- Spaces for file storage

#### Railway / Render
- One-click deployment
- Managed PostgreSQL
- Automatic SSL

## Post-Deployment

### 1. Verify Deployment

```bash
# Check all services are running
docker-compose ps

# Check backend health
curl http://localhost:3001/health

# Check frontend
curl http://localhost:3000
```

### 2. Set up Monitoring

- **Application Monitoring**: Consider Sentry, LogRocket, or similar
- **Server Monitoring**: Use tools like New Relic, Datadog, or Prometheus
- **Database Monitoring**: Enable PostgreSQL logging

### 3. Set up Backups

Create a backup script (`backup.sh`):

```bash
#!/bin/bash
BACKUP_DIR="/backups"
DATE=$(date +%Y%m%d_%H%M%S)

# Database backup
docker-compose exec -T postgres pg_dump -U soleglam soleglam | gzip > "$BACKUP_DIR/db_$DATE.sql.gz"

# Keep only last 7 days
find "$BACKUP_DIR" -name "db_*.sql.gz" -mtime +7 -delete
```

Add to crontab:

```bash
# Daily backup at 2 AM
0 2 * * * /path/to/backup.sh
```

### 4. Update Shopify Webhooks

1. Go to Shopify Admin → Settings → Notifications → Webhooks
2. Update webhook URLs to your production domain:
   - Orders: `https://api.yourdomain.com/api/shopify/webhooks/orders`
   - Products: `https://api.yourdomain.com/api/shopify/webhooks/products`
   - Inventory: `https://api.yourdomain.com/api/shopify/webhooks/inventory`

### 5. Security Checklist

- [ ] Changed default admin password
- [ ] Using strong JWT secret
- [ ] HTTPS enabled
- [ ] CORS configured correctly
- [ ] Database password is strong
- [ ] Environment variables secured
- [ ] Firewall configured
- [ ] Regular backups scheduled
- [ ] Monitoring set up

## Troubleshooting

### Services Won't Start

```bash
# Check logs
docker-compose logs backend
docker-compose logs frontend
docker-compose logs postgres

# Restart services
docker-compose restart
```

### Database Connection Issues

```bash
# Check database is running
docker-compose ps postgres

# Test connection
docker-compose exec backend npx prisma db pull

# Check database URL
docker-compose exec backend printenv DATABASE_URL
```

### Frontend Can't Connect to Backend

1. Check `NEXT_PUBLIC_API_URL` is correct
2. Verify backend is running: `curl http://localhost:3001/health`
3. Check CORS configuration
4. Verify network connectivity

### Migration Issues

```bash
# Reset database (⚠️ WARNING: Deletes all data)
docker-compose exec backend npx prisma migrate reset

# Check migration status
docker-compose exec backend npx prisma migrate status
```

### Performance Issues

1. **Database**: Add indexes, optimize queries
2. **Backend**: Enable caching, optimize API responses
3. **Frontend**: Enable Next.js caching, optimize images
4. **Infrastructure**: Scale up resources, use CDN

## Maintenance

### Updating the Application

```bash
# Pull latest code
git pull origin main

# Rebuild and restart
docker-compose up -d --build

# Run migrations if needed
docker-compose exec backend npx prisma migrate deploy
```

### Viewing Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
```

### Accessing Containers

```bash
# Backend shell
docker-compose exec backend sh

# Database shell
docker-compose exec postgres psql -U soleglam soleglam
```

## Support

For issues or questions:
1. Check logs: `docker-compose logs`
2. Review documentation in `/docs`
3. Check GitHub issues
4. Contact support team

---

**Last Updated**: 2024

