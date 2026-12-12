const cluster = require('cluster');
const os = require('os');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables (path relative to server.js)
dotenv.config({ path: path.join(__dirname, '.env') });

const CLUSTER_ENABLED = String(process.env.CLUSTER_ENABLED || 'true').toLowerCase() !== 'false';

function getWorkerCount() {
  const requested = parseInt(process.env.CLUSTER_WORKERS, 10);
  if (Number.isInteger(requested) && requested > 0) {
    return requested;
  }
  const available = typeof os.availableParallelism === 'function'
    ? os.availableParallelism()
    : os.cpus().length;
  return Math.max(1, available);
}

if (cluster.isPrimary && CLUSTER_ENABLED) {
  const workerCount = getWorkerCount();
  let isShuttingDown = false;
  let rapidCrashCount = 0;
  let lastCrashAt = 0;

  console.log(
    `[Cluster] Primary PID ${process.pid} starting ${workerCount} worker(s) in ${process.env.NODE_ENV || 'development'} mode`
  );

  for (let i = 0; i < workerCount; i += 1) {
    cluster.fork();
  }

  cluster.on('online', (worker) => {
    console.log(`[Cluster] Worker #${worker.id} (PID ${worker.process.pid}) is online`);
  });

  cluster.on('exit', (worker, code, signal) => {
    if (isShuttingDown) {
      if (Object.keys(cluster.workers).length === 0) {
        console.log('[Cluster] All workers stopped. Primary exiting.');
        process.exit(0);
      }
      return;
    }

    console.warn(
      `[Cluster] Worker #${worker.id} (PID ${worker.process.pid}) exited unexpectedly (code=${code}, signal=${signal})`
    );

    const now = Date.now();
    if (now - lastCrashAt < 3000) {
      rapidCrashCount += 1;
    } else {
      rapidCrashCount = 1;
    }
    lastCrashAt = now;

    if (rapidCrashCount > workerCount * 2) {
      console.error('[Cluster] Too many rapid worker crashes. Halting respawn to prevent crash loop.');
      if (Object.keys(cluster.workers).length === 0) {
        process.exit(1);
      }
      return;
    }

    console.log('[Cluster] Forking replacement worker...');
    cluster.fork();
  });

  const shutdownPrimary = (signal, onComplete) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`[Cluster] Primary PID ${process.pid} received ${signal}. Shutting down workers gracefully...`);

    const workers = Object.values(cluster.workers || {}).filter(Boolean);
    if (workers.length === 0) {
      if (onComplete) onComplete();
      else process.exit(0);
      return;
    }

    for (const worker of workers) {
      try {
        if (worker.isConnected()) {
          worker.send('shutdown');
        }
        worker.disconnect();
      } catch (err) {
        // Ignore IPC errors for already-closing workers
      }
    }

    const forceTimer = setTimeout(() => {
      for (const worker of Object.values(cluster.workers || {}).filter(Boolean)) {
        try {
          worker.process.kill('SIGKILL');
        } catch (err) {
          // Ignore kill errors
        }
      }
      if (onComplete) onComplete();
      else process.exit(0);
    }, 5000);
    forceTimer.unref();
  };

  process.on('SIGINT', () => shutdownPrimary('SIGINT'));
  process.on('SIGTERM', () => shutdownPrimary('SIGTERM'));
  process.once('SIGUSR2', () => {
    shutdownPrimary('SIGUSR2', () => {
      process.kill(process.pid, 'SIGUSR2');
    });
  });
} else {
  startWorker();
}

function startWorker() {
  const express = require('express');
  const cors = require('cors');
  const morgan = require('morgan');
  const cookieParser = require('cookie-parser');
  const connectDB = require('./config/db');
  const { disconnectDB } = require('./config/db');
  const { initFirebase } = require('./config/firebase');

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
  const aiAssistRoute = require('./route/aiAssistRoute');
  const productRoute = require('./route/productRoute');
  const reviewRoute = require('./route/reviewRoute');
  const paymentGatewayRoute = require('./route/paymentGatewayRoute');
  const orderRoute = require('./route/orderRoute');
  const returnRoute = require('./route/returnRoute');
  const homepageRoute = require('./route/homepageRoute');
  const headerMenuRoute = require('./route/headerMenuRoute');
  const walletRoute = require('./route/walletRoute');
  const paymentEntryRoute = require('./route/paymentEntryRoute');
  const paymentRecordRoute = require('./route/paymentRecordRoute');
  const payoutRoute = require('./route/payoutRoute');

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
  app.use('/api/ai-assist', aiAssistRoute);
  app.use('/api/products', productRoute);
  app.use('/api/reviews', reviewRoute);
  app.use('/api/payment-gateways', paymentGatewayRoute);
  app.use('/api/orders', orderRoute);
  app.use('/api/returns', returnRoute);
  app.use('/api/homepages', homepageRoute);
  app.use('/api/header-menus', headerMenuRoute);
  app.use('/api/wallet', walletRoute);
  app.use('/api/payments', paymentEntryRoute);
  app.use('/api/payment-records', paymentRecordRoute);
  app.use('/api/payouts', payoutRoute);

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
  const server = app.listen(PORT, () => {
    const modeLabel = cluster.worker ? `Worker #${cluster.worker.id} (PID ${process.pid})` : `Single process (PID ${process.pid})`;
    console.log(`[Express] ${modeLabel} running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);

    // Cluster-safe daily partner payout eligibility sweep. Every worker starts
    // the timer, but a MongoDB lock guarantees the sweep runs once per day.
    try {
      const { startPayoutScheduler } = require('./utils/payoutScheduler');
      startPayoutScheduler();
    } catch (schedulerError) {
      console.error('[PayoutScheduler] Failed to start:', schedulerError.message);
    }
  });

  let workerShuttingDown = false;
  const shutdownWorker = async (signal) => {
    if (workerShuttingDown) return;
    workerShuttingDown = true;
    console.log(`[Express] Worker PID ${process.pid} closing on ${signal}...`);

    const forceExit = setTimeout(() => {
      process.exit(1);
    }, 4000);
    forceExit.unref();

    server.close(async () => {
      try {
        const { stopPayoutScheduler } = require('./utils/payoutScheduler');
        stopPayoutScheduler();
      } catch (err) {
        // Scheduler may not have been started.
      }
      try {
        await disconnectDB();
      } catch (err) {
        console.error(`[MongoDB] Worker PID ${process.pid} close error:`, err.message);
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdownWorker('SIGINT'));
  process.on('SIGTERM', () => shutdownWorker('SIGTERM'));
  process.on('message', (msg) => {
    if (msg === 'shutdown') {
      shutdownWorker('IPC shutdown');
    }
  });
}
