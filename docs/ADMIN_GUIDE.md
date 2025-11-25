# SoleGlam ERP Admin Guide

## System Administration

### User Management

#### Creating Users
1. Navigate to Users (Admin only)
2. Click "Create User"
3. Enter user details:
   - Email
   - Password
   - First Name
   - Last Name
   - Role (Admin, Warehouse, Sales, Finance)
4. Click "Save"

#### Managing Users
- View all users
- Edit user details
- Activate/deactivate users
- Reset passwords
- View user activity logs

### Configuration

#### System Settings
1. Navigate to Settings
2. Configure:
   - Default currency
   - Supported currencies
   - Date formats
   - Timezone
   - Email settings

#### Categories
1. Manage product categories
2. Create hierarchical categories
3. Set category attributes
4. Organize products

#### Locations
1. Add warehouse locations
2. Set default location
3. Manage location details
4. Track inventory by location

### Shopify Integration

#### Setup
1. Navigate to Settings > Shopify Integration
2. Enter Shopify credentials:
   - Shop Domain
   - API Key
   - API Secret
   - Webhook Secret
3. Configure webhooks in Shopify admin:
   - Orders: Create, Update, Paid, Cancelled
   - Products: Create, Update
   - Inventory: Update

#### Webhook Configuration
In Shopify Admin:
1. Go to Settings > Notifications
2. Add webhook endpoints:
   - `https://your-domain.com/api/shopify/webhooks`
3. Select events to subscribe to
4. Set format to JSON

#### Sync Settings
- Automatic sync: Enabled by default
- Manual sync: Available in Shopify module
- Sync frequency: Real-time via webhooks

### Database Management

#### Backups
1. Regular database backups are recommended
2. Use PostgreSQL backup tools
3. Schedule automated backups
4. Test restore procedures

#### Migrations
1. Database schema changes via Prisma migrations
2. Run migrations: `npx prisma migrate dev`
3. Generate Prisma client: `npx prisma generate`
4. View database: `npx prisma studio`

### Security

#### Authentication
- JWT tokens for API authentication
- Token expiration: 7 days (configurable)
- Password hashing: bcrypt

#### Authorization
- Role-based access control (RBAC)
- Permissions per module
- Audit logging for all actions

#### Best Practices
1. Use strong passwords
2. Rotate JWT secret regularly
3. Enable HTTPS in production
4. Regular security updates
5. Monitor audit logs

### Performance

#### Optimization
1. Database indexing on frequently queried fields
2. Pagination for large datasets
3. Caching for reports
4. Connection pooling

#### Monitoring
1. Monitor API response times
2. Track database query performance
3. Monitor server resources
4. Set up alerts for issues

### Troubleshooting

#### Common Issues

**Database Connection Errors**
- Check DATABASE_URL in .env
- Verify PostgreSQL is running
- Check network connectivity

**Webhook Errors**
- Verify webhook secret
- Check webhook endpoint is accessible
- Review webhook logs

**Sync Issues**
- Check Shopify API credentials
- Verify webhook configuration
- Manual sync if needed

#### Logs
- Application logs: Check server logs
- Audit logs: View in Audit Log module
- Error logs: Check console/error tracking

### Maintenance

#### Regular Tasks
1. Review and clean up old data
2. Update product information
3. Reconcile inventory
4. Review financial transactions
5. Backup database

#### Updates
1. Keep dependencies updated
2. Test updates in staging
3. Deploy updates during low traffic
4. Monitor after deployment

### Customization

#### Adding Custom Attributes
1. Use JSON fields for custom attributes
2. Add to product/variant schema
3. Update UI to display attributes

#### Workflows
1. Customize order workflow
2. Add approval steps
3. Configure notifications

#### Reports
1. Create custom reports
2. Export data for analysis
3. Schedule report generation

## Deployment

### Production Checklist
- [ ] Set strong JWT secret
- [ ] Configure HTTPS
- [ ] Set up database backups
- [ ] Configure Shopify webhooks
- [ ] Set up monitoring
- [ ] Test all modules
- [ ] Train users
- [ ] Document procedures

### Environment Variables
Ensure all environment variables are set:
- DATABASE_URL
- JWT_SECRET
- SHOPIFY_* credentials
- CORS_ORIGIN
- NODE_ENV=production

## Support

For technical support, refer to:
- Development documentation
- API documentation
- User guide
- GitHub issues (if applicable)


