# Quick Deployment Guide

## Prerequisites
- Docker & Docker Compose installed
- Git repository cloned

## Steps

### 1. Configure Environment
```bash
cp .env.example .env
# Edit .env with your values (especially passwords and secrets!)
```

### 2. Deploy
```bash
# Linux/Mac
./deploy.sh

# Windows
.\deploy.ps1

# Or manually
docker-compose up -d --build
docker-compose exec backend npx prisma migrate deploy
```

### 3. Access
- Frontend: http://localhost:3000
- Backend: http://localhost:3001
- Health: http://localhost:3001/health

### 4. Initial Setup
```bash
# Seed database (first time only)
docker-compose exec backend npm run prisma:seed

# Default login: admin@soleglam.com / admin123
# ⚠️ Change this immediately in production!
```

## Common Commands

```bash
# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Restart services
docker-compose restart

# Update application
git pull
docker-compose up -d --build
docker-compose exec backend npx prisma migrate deploy
```

## Production Checklist

- [ ] Changed default passwords
- [ ] Set strong JWT_SECRET
- [ ] Configured CORS_ORIGIN
- [ ] Set up HTTPS/SSL
- [ ] Configured reverse proxy (Nginx)
- [ ] Set up backups
- [ ] Updated Shopify webhooks
- [ ] Set up monitoring

See [Full Deployment Guide](./docs/DEPLOYMENT.md) for details.

