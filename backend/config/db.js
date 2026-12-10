const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const maxPoolSize = parseInt(process.env.MONGO_MAX_POOL_SIZE, 10) || 10;
    const conn = await mongoose.connect(
      process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/bdnewdev',
      { maxPoolSize }
    );
    console.log(`[MongoDB] Worker ${process.pid} connected: ${conn.connection.host}/${conn.connection.name} (maxPoolSize=${maxPoolSize})`);
    return conn;
  } catch (error) {
    console.error(`[MongoDB Error] Worker ${process.pid} connection failed: ${error.message}`);
    // Do not exit process in dev if mongo isn't started yet, allow server to run and log warnings
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
    return null;
  }
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};

module.exports = connectDB;
module.exports.disconnectDB = disconnectDB;
