const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const cookieParser = require('cookie-parser');
const path = require('path');
const connectDB = require('./config/db');
const { initFirebase } = require('./config/firebase');

// Load environment variables (path relative to server.js)
dotenv.config({ path: path.join(__dirname, '.env') });

// Connect to Database
connectDB();

// Initialize Firebase Admin SDK
initFirebase();

const app = express();

// Middleware
// Enable credentials for HttpOnly SameSite cookie support across web and Capacitor
app.use(
  cors({
    origin: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'capacitor://localhost',
      'http://localhost',
    ],
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Routes
// User specification requires:
// - Routes in /route folder
// - Controllers in /controller folder
// - Models in /models folder
const healthRoute = require('./route/healthRoute');
const authRoute = require('./route/authRoute');
const userRoute = require('./route/userRoute');
const roleRoute = require('./route/roleRoute');
const siteSettingRoute = require('./route/siteSettingRoute');
const pageRoute = require('./route/pageRoute');
const documentTypeRoute = require('./route/documentTypeRoute');
const stateRoute = require('./route/stateRoute');
const ticketRoute = require('./route/ticketRoute');
const notificationRoute = require('./route/notificationRoute');
const hubRoute = require('./route/hubRoute');
const shippingModeRoute = require('./route/shippingModeRoute');
const unitRoute = require('./route/unitRoute');
const categoryRoute = require('./route/categoryRoute');
const commissionRoute = require('./route/commissionRoute');
const gstRoute = require('./route/gstRoute');
const offerRoute = require('./route/offerRoute');
const couponRoute = require('./route/couponRoute');
const mediaRoute = require('./route/mediaRoute');
const aiConfigRoute = require('./route/aiConfigRoute');
const productRoute = require('./route/productRoute');
const reviewRoute = require('./route/reviewRoute');
const paymentGatewayRoute = require('./route/paymentGatewayRoute');
const orderRoute = require('./route/orderRoute');
const returnRoute = require('./route/returnRoute');
const homepageRoute = require('./route/homepageRoute');
const headerMenuRoute = require('./route/headerMenuRoute');

app.use('/api/health', healthRoute);
app.use('/api/auth', authRoute);
app.use('/api/users', userRoute);
app.use('/api/roles', roleRoute);
app.use('/api/site-settings', siteSettingRoute);
app.use('/api/pages', pageRoute);
app.use('/api/document-types', documentTypeRoute);
app.use('/api/states', stateRoute);
app.use('/api/tickets', ticketRoute);
app.use('/api/notifications', notificationRoute);
app.use('/api/hubs', hubRoute);
app.use('/api/shipping-modes', shippingModeRoute);
app.use('/api/units', unitRoute);
app.use('/api/categories', categoryRoute);
app.use('/api/commissions', commissionRoute);
app.use('/api/gst', gstRoute);
app.use('/api/offers', offerRoute);
app.use('/api/coupons', couponRoute);
app.use('/api/media', mediaRoute);
app.use('/api/ai-config', aiConfigRoute);
app.use('/api/products', productRoute);
app.use('/api/reviews', reviewRoute);
app.use('/api/payment-gateways', paymentGatewayRoute);
app.use('/api/orders', orderRoute);
app.use('/api/returns', returnRoute);
app.use('/api/homepages', homepageRoute);
app.use('/api/header-menus', headerMenuRoute);

// Root API route
app.get('/api', (req, res) => {
  res.json({
    message: 'Welcome to Bazardoot Ecommerce API',
    healthCheck: '/api/health',
    authEndpoints: '/api/auth',
  });
});

// Production: Serve Frontend Static Assets
if (process.env.NODE_ENV === 'production') {
  const frontendDist = path.join(__dirname, '../frontend/dist');
  app.use(express.static(frontendDist));

  app.get('*', (req, res) => {
    res.sendFile(path.resolve(frontendDist, 'index.html'));
  });
} else {
  // Development root fallback
  app.get('/', (req, res) => {
    res.json({
      message: 'Bazardoot API server is running in development mode',
      frontendDevServer: 'http://localhost:3000',
      healthCheck: '/api/health',
    });
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    status: 'error',
    error: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`[Express] Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
});
