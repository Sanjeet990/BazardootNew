const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const path = require('path');
const connectDB = require('./config/db');

// Load environment variables
dotenv.config();

// Connect to Database
connectDB();

const app = express();

// Middleware
app.use(cors());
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

app.use('/api/health', healthRoute);

// Root API route
app.get('/api', (req, res) => {
  res.json({
    message: 'Welcome to Bazardoot Ecommerce API',
    healthCheck: '/api/health'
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
      healthCheck: '/api/health'
    });
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`[Express] Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
});
