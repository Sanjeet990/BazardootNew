const cluster = require('cluster');
const mongoose = require('mongoose');

// @desc    Check API & Database Health
// @route   GET /api/health
// @access  Public
const getHealthStatus = async (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.status(200).json({
    status: 'ok',
    message: 'Bazardoot API server is running',
    environment: process.env.NODE_ENV || 'development',
    worker: {
      pid: process.pid,
      id: cluster.worker ? cluster.worker.id : 'single',
    },
    database: {
      status: dbStatus,
      name: mongoose.connection.name || 'bdnewdev'
    },
    timestamp: new Date().toISOString()
  });
};

module.exports = {
  getHealthStatus
};
