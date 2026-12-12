const mongoose = require('mongoose');

/**
 * Cluster-wide distributed lock used by the midnight payout eligibility sweep.
 *
 * Every worker boots the scheduler, but only the worker that atomically claims
 * today's lock runs the sweep. This keeps the job single-fire even with N
 * worker processes, without keeping mutable state in process memory.
 */
const SchedulerLockSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    lastRunDate: { type: String, trim: true, default: '' },
    lastRunAt: { type: Date, default: null },
    lastFinishedAt: { type: Date, default: null },
    lastStatus: { type: String, trim: true, default: '' },
    lastMessage: { type: String, trim: true, default: '' },
    lastDurationMs: { type: Number, default: 0 },
    runCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SchedulerLock', SchedulerLockSchema);
