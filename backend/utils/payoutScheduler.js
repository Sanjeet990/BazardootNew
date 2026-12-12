const SchedulerLock = require('../models/SchedulerLock');
const { runPayoutEligibilitySweep } = require('./payoutService');

const LOCK_KEY = 'partner-payout-eligibility';
const TICK_MS = 60 * 1000; // check once a minute
const IST_TIMEZONE = 'Asia/Kolkata';

let intervalHandle = null;
let localRunning = false;

const getIstDateKey = (date = new Date()) => {
  // en-CA gives YYYY-MM-DD, which is a stable lexicographic day key.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

/**
 * Atomically claims today's run slot. Only one cluster worker can win; the
 * unique index on `key` makes the first-run/create race safe as well.
 */
async function claimDailyLock(dateKey) {
  const now = new Date();
  try {
    const claimed = await SchedulerLock.findOneAndUpdate(
      { key: LOCK_KEY, lastRunDate: { $ne: dateKey } },
      {
        $set: {
          lastRunDate: dateKey,
          lastRunAt: now,
          lastStatus: 'running',
          lastMessage: 'Eligibility sweep started',
        },
      },
      { new: true }
    );
    if (claimed) return claimed;
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }

  // No lock document yet (very first run) — create it atomically.
  try {
    return await SchedulerLock.create({
      key: LOCK_KEY,
      lastRunDate: dateKey,
      lastRunAt: now,
      lastStatus: 'running',
      lastMessage: 'Eligibility sweep started',
      runCount: 0,
    });
  } catch (error) {
    if (error?.code === 11000) return null;
    throw error;
  }
}

async function finishLock(lockId, summary) {
  await SchedulerLock.updateOne(
    { _id: lockId },
    {
      $set: {
        lastFinishedAt: new Date(),
        lastStatus: 'success',
        lastMessage: `Scanned ${summary.scanned} order(s); released ${summary.releasedEntries} payout(s).`,
        lastDurationMs: summary.durationMs,
      },
      $inc: { runCount: 1 },
    }
  ).catch(() => {});
}

async function failLock(lockId, error) {
  if (!lockId) return;
  await SchedulerLock.updateOne(
    { _id: lockId },
    {
      $set: {
        lastFinishedAt: new Date(),
        lastStatus: 'failed',
        lastMessage: String(error?.message || error).slice(0, 500),
      },
    }
  ).catch(() => {});
}

/**
 * Called once per worker at boot. Because the actual run is guarded by a
 * MongoDB lock keyed to the IST calendar date, the sweep executes exactly once
 * per day across all cluster workers, and also catches up automatically after
 * downtime (the first tick of a new day runs it).
 */
async function runSchedulerTick() {
  if (localRunning) return;
  localRunning = true;
  const dateKey = getIstDateKey();
  let lock = null;
  try {
    lock = await claimDailyLock(dateKey);
    if (!lock) return;

    console.log(`[PayoutScheduler] Running daily eligibility sweep for ${dateKey} (PID ${process.pid})`);
    const summary = await runPayoutEligibilitySweep({ trigger: 'scheduler' });
    await finishLock(lock._id, summary);
    console.log(
      `[PayoutScheduler] Sweep ${dateKey} done: scanned=${summary.scanned} eligible=${summary.eligibleOrders} released=${summary.releasedEntries} in ${summary.durationMs}ms`
    );
  } catch (error) {
    console.error('[PayoutScheduler] Sweep failed:', error.message);
    await failLock(lock?._id, error);
  } finally {
    localRunning = false;
  }
}

function startPayoutScheduler() {
  if (String(process.env.PAYOUT_SCHEDULER_ENABLED || 'true').toLowerCase() === 'false') {
    console.log('[PayoutScheduler] Disabled via PAYOUT_SCHEDULER_ENABLED=false');
    return null;
  }
  if (intervalHandle) return intervalHandle;

  // First tick shortly after boot (catch-up support), then once a minute.
  const bootTimer = setTimeout(() => runSchedulerTick().catch(() => {}), 8000);
  if (typeof bootTimer.unref === 'function') bootTimer.unref();

  intervalHandle = setInterval(() => runSchedulerTick().catch(() => {}), TICK_MS);
  if (typeof intervalHandle.unref === 'function') intervalHandle.unref();

  console.log('[PayoutScheduler] Partner payout scheduler started (cluster-safe daily lock)');
  return intervalHandle;
}

function stopPayoutScheduler() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

module.exports = {
  startPayoutScheduler,
  stopPayoutScheduler,
  runSchedulerTick,
  getIstDateKey,
};
