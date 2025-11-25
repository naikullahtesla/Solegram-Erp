import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';

// Load environment variables
dotenv.config();

// Import routes
import authRoutes from './modules/auth/routes';
import productRoutes from './modules/products/routes';
import inventoryRoutes from './modules/inventory/routes';
import orderRoutes from './modules/orders/routes';
import supplierRoutes from './modules/suppliers/routes';
import financeRoutes from './modules/finance/routes';
import reportRoutes from './modules/reports/routes';
import { shopifyRouter } from './modules/shopify/routes';
import userRoutes from './modules/users/routes';

// Import express types
import { Request, Response } from 'express';

// Import middleware
import { errorHandler } from './shared/middleware/errorHandler';
import { authenticate } from './shared/middleware/authenticate';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
});

const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Log route types to debug module interop issues
console.log('Route module types:', {
  auth: typeof authRoutes,
  products: typeof productRoutes,
  inventory: typeof inventoryRoutes,
  orders: typeof orderRoutes,
  suppliers: typeof supplierRoutes,
  finance: typeof financeRoutes,
  reports: typeof reportRoutes,
  shopify: typeof shopifyRouter,
  users: typeof userRoutes,
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', authenticate, productRoutes);
app.use('/api/inventory', authenticate, inventoryRoutes);
app.use('/api/orders', authenticate, orderRoutes);
app.use('/api/suppliers', authenticate, supplierRoutes);
app.use('/api/finance', authenticate, financeRoutes);
app.use('/api/reports', authenticate, reportRoutes);
app.use('/api/users', userRoutes);

// Shopify webhooks - need raw body for HMAC verification
// For production, set up express.raw() middleware specifically for this route
app.use('/api/shopify', shopifyRouter); // Webhooks don't require auth

// Socket.io for real-time updates
io.use((socket, next) => {
  // Add authentication for socket connections if needed
  next();
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Export io for use in other modules
export { io };

// Error handler (must be last)
app.use(errorHandler);

// Start server
httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;

