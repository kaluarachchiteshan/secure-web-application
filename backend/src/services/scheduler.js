import Website from '../models/Website.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { SCAN_INTERVALS } from '../utils/constants.js';
import { isScanInProgress, scanWebsite } from './scan.service.js';

const log = logger.child({ module: 'scheduler' });

const state = {
  timer: null,
  running: false,
  lastRunAt: null,
  lastRunScanned: 0,
};

/** Returns websites whose configured scan interval has elapsed. */
export const findDueWebsites = async (now = Date.now()) => {
  const conditions = Object.entries(SCAN_INTERVALS)
    .filter(([, ms]) => ms !== null)
    .map(([interval, ms]) => ({
      scanInterval: interval,
      $or: [{ lastScannedAt: null }, { lastScannedAt: { $lte: new Date(now - ms) } }],
    }));

  return Website.find({ $or: conditions }).sort({ lastScannedAt: 1 }).limit(100);
};

/** Runs `worker` over `items` with at most `concurrency` in flight. */
const runPool = async (items, concurrency, worker) => {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length > 0) {
      await worker(queue.shift());
    }
  });
  await Promise.all(workers);
};

export const runSchedulerTick = async () => {
  if (state.running) return 0;
  state.running = true;
  let scanned = 0;
  try {
    const due = (await findDueWebsites()).filter((site) => !isScanInProgress(site._id));
    if (due.length > 0) log.info({ count: due.length }, 'Running scheduled scans');

    await runPool(due, env.SCHEDULER_CONCURRENCY, async (site) => {
      try {
        const scan = await scanWebsite(site, { trigger: 'scheduled' });
        scanned += 1;
        log.info({ website: site.websiteURL, score: scan.securityScore }, 'Scheduled scan finished');
      } catch (err) {
        log.warn({ website: site.websiteURL, err: err.message }, 'Scheduled scan failed');
      }
    });
  } catch (err) {
    log.error({ err }, 'Scheduler tick failed');
  } finally {
    state.running = false;
    state.lastRunAt = new Date();
    state.lastRunScanned = scanned;
  }
  return scanned;
};

export const startScheduler = () => {
  if (!env.SCHEDULER_ENABLED || state.timer) return;
  const intervalMs = env.SCHEDULER_INTERVAL_MINUTES * 60 * 1000;
  log.info({ everyMinutes: env.SCHEDULER_INTERVAL_MINUTES }, 'Background scan scheduler started');
  setTimeout(runSchedulerTick, 15_000).unref();
  state.timer = setInterval(runSchedulerTick, intervalMs);
  state.timer.unref();
};

export const stopScheduler = () => {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
};

export const getSchedulerStatus = () => ({
  enabled: env.SCHEDULER_ENABLED,
  intervalMinutes: env.SCHEDULER_INTERVAL_MINUTES,
  running: state.running,
  lastRunAt: state.lastRunAt,
  lastRunScanned: state.lastRunScanned,
});
