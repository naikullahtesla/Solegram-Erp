# SoleGlam ERP API Documentation

## Base URL
```
http://localhost:3001/api
```

## Authentication

Most endpoints require authentication via JWT token. Include the token in the Authorization header:

```
Authorization: Bearer <token>
```

## Endpoints

### Authentication

#### POST /api/auth/login
Login and get JWT token.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "token": "jwt-token-here",
  "user": {
    "id": "user-id",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "ADMIN"
  }
}
```

#### GET /api/auth/me
Get current user information.

**Headers:**
- Authorization: Bearer <token>

**Response:**
```json
{
  "user": {
    "id": "user-id",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "ADMIN"
  }
}
```

### Products

#### GET /api/products
Get list of products.

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50)
- `categoryId` (optional): Filter by category
- `search` (optional): Search in name, SKU, style code
- `isActive` (optional): Filter by active status
- `minPrice` (optional): Minimum price
- `maxPrice` (optional): Maximum price

**Response:**
```json
{
  "products": [...],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 100,
    "totalPages": 2
  }
}
```

#### GET /api/products/:id
Get product details.

#### POST /api/products
Create a new product.

#### PUT /api/products/:id
Update a product.

#### DELETE /api/products/:id
Delete a product (soft delete).

### Inventory

#### GET /api/inventory
Get inventory items.

**Query Parameters:**
- `page`, `limit`: Pagination
- `productId`: Filter by product
- `variantId`: Filter by variant
- `locationId`: Filter by location
- `lowStock`: Filter low stock items (true/false)

#### PUT /api/inventory/:id/stock
Update stock levels.

**Request Body:**
```json
{
  "quantity": 10,
  "type": "RECEIPT",
  "notes": "Stock received from supplier",
  "referenceType": "PURCHASE_ORDER",
  "referenceId": "po-id"
}
```

### Orders

#### GET /api/orders
Get list of orders.

**Query Parameters:**
- `page`, `limit`: Pagination
- `status`: Filter by status
- `paymentStatus`: Filter by payment status
- `customerId`: Filter by customer
- `channel`: Filter by channel

#### POST /api/orders
Create a new order.

#### PUT /api/orders/:id/status
Update order status.

### Suppliers

#### GET /api/suppliers
Get list of suppliers.

#### POST /api/suppliers
Create a new supplier.

#### GET /api/suppliers/purchase-orders
Get purchase orders.

#### POST /api/suppliers/purchase-orders
Create a purchase order.

#### POST /api/suppliers/goods-receipts
Create a goods receipt.

### Finance

#### GET /api/finance/summary
Get financial summary.

**Query Parameters:**
- `startDate`: Start date
- `endDate`: End date
- `currency`: Filter by currency

#### GET /api/finance/margins
Get margin report.

### Reports

#### GET /api/reports/dashboard
Get dashboard data.

#### GET /api/reports/sales
Get sales report.

#### GET /api/reports/inventory
Get inventory report.

#### GET /api/reports/top-sellers
Get top selling products.

### Shopify Integration

#### POST /api/shopify/webhooks
Webhook endpoint for Shopify events.

**Note:** This endpoint does not require authentication as it uses HMAC verification.

## Error Responses

All errors follow this format:

```json
{
  "error": "Error type",
  "message": "Error message"
}
```

**Status Codes:**
- `200`: Success
- `201`: Created
- `400`: Bad Request
- `401`: Unauthorized
- `403`: Forbidden
- `404`: Not Found
- `409`: Conflict
- `500`: Internal Server Error


