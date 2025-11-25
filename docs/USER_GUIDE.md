# SoleGlam ERP User Guide

## Getting Started

### Login

1. Navigate to the login page
2. Enter your email and password
3. Click "Sign in"

**Default Users:**
- Admin: `admin@soleglam.com` / `admin123`
- Warehouse: `warehouse@soleglam.com` / `warehouse123`

## Dashboard

The dashboard provides an overview of key metrics:
- Total Orders
- Total Revenue
- Pending Orders
- Low Stock Items
- Top Products

## Modules

### Products & Catalogue

#### Viewing Products
1. Navigate to Products
2. Use filters to search by category, SKU, or name
3. Click on a product to view details

#### Creating Products
1. Click "Create Product"
2. Fill in product details:
   - SKU (required)
   - Name (required)
   - Category
   - Cost Price
   - Retail Price
   - Description
3. Add variants (size, color, etc.)
4. Upload images
5. Click "Save"

#### Managing Categories
1. Navigate to Products > Categories
2. Create categories to organize products
3. Categories can be hierarchical (parent/child)

### Inventory

#### Viewing Inventory
1. Navigate to Inventory
2. View stock levels by location
3. Use filters to find specific items
4. Check low stock alerts

#### Updating Stock
1. Select an inventory item
2. Click "Update Stock"
3. Enter quantity change
4. Select movement type (Receipt, Sale, Adjustment, etc.)
5. Add notes if needed
6. Click "Save"

#### Stock Movements
- View history of all stock movements
- Filter by date, type, or product
- Track who made changes and when

### Orders

#### Viewing Orders
1. Navigate to Orders
2. View list of all orders
3. Filter by status, payment status, or customer
4. Click on an order to view details

#### Order Workflow
1. **Pending**: Order received from website
2. **Processing**: Order being prepared
3. **Picked**: Items picked from warehouse
4. **Packed**: Order packed for shipping
5. **Shipped**: Order dispatched
6. **Delivered**: Order delivered to customer

#### Creating Pick Lists
1. Open an order
2. Click "Create Pick List"
3. Assign picker
4. Warehouse staff picks items
5. Mark pick list as completed

#### Fulfillment
1. After picking, create fulfillment
2. Enter tracking number
3. Select carrier
4. Mark as shipped

#### Returns
1. Navigate to Orders > Returns
2. Create return for an order
3. Select items to return
4. Set return reason
5. Process refund if applicable

### Purchasing & Suppliers

#### Managing Suppliers
1. Navigate to Suppliers
2. View list of suppliers
3. Create new supplier with contact details
4. Set payment terms and lead times

#### Purchase Orders
1. Create a new purchase order
2. Select supplier
3. Add items with quantities and costs
4. Set expected delivery date
5. Issue PO to supplier

#### Goods Receipt
1. When goods arrive, create goods receipt
2. Select purchase order
3. Enter received quantities
4. Update inventory automatically
5. PO status updates to "Received"

### Finance

#### Financial Summary
1. Navigate to Finance > Summary
2. View revenue, costs, and profits
3. Filter by date range
4. View by currency (PKR, AED)

#### Transactions
1. View all financial transactions
2. Filter by type (Revenue, Cost, Expense)
3. Track payments and receipts
4. Export for accounting software

#### Margin Report
1. Navigate to Finance > Margins
2. View margin by product
3. Analyze profitability
4. Identify high/low margin items

### Reports

#### Sales Report
1. Navigate to Reports > Sales
2. View sales by category, channel, or date
3. Export data for analysis

#### Inventory Report
1. Navigate to Reports > Inventory
2. View stock levels and values
3. Identify slow-moving items
4. Check stock ageing

#### Supplier Performance
1. Navigate to Reports > Suppliers
2. View supplier metrics:
   - Fill rate
   - Average lead time
   - Total orders and value

#### Top Sellers
1. Navigate to Reports > Top Sellers
2. View best-selling products
3. Analyze sales trends

## User Roles

### Admin
- Full access to all modules
- User management
- System configuration
- All reports

### Warehouse
- Inventory management
- Stock movements
- Pick lists
- Goods receipt
- Low stock alerts

### Sales
- Order management
- Customer management
- Order processing
- Returns and exchanges

### Finance
- Financial transactions
- Reports
- Margin analysis
- Payment tracking

## Tips

1. **Stock Alerts**: Set reorder points for products to get alerts when stock is low
2. **Barcode Scanning**: Use barcode scanning for faster picking and packing
3. **Real-time Updates**: The system updates in real-time via WebSockets
4. **Export Data**: Most reports can be exported for external analysis
5. **Audit Trail**: All actions are logged for audit purposes

## Support

For technical support or questions, contact your system administrator.


