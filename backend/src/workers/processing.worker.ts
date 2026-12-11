import { retryPendingDeletions } from '../services/deletion.service.js';
import {
  cleanUpObsoleteVersions,
  processNextVersion,
  requeueInterruptedVersions,
} from '../services/processing.service.js';

const POLL_MS = 2_000;
const CLEANUP_MS = 60_000;

let stopped = true;
let running: Promise<void> | undefined;
let wakeUp: () => void = () => {};

/** Processes waiting documents now instead of at the next poll. */
export function wakeWorker(): void {
  wakeUp();
}

function pause(): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, POLL_MS);
    wakeUp = () => {
      clearTimeout(timer);
      resolve();
    };
  });
}

/** One failure must not stop the worker. */
async function attempt(work: () => Promise<unknown>): Promise<void> {
  try {
    await work();
  } catch (error) {
    console.error('Background work failed:', error instanceof Error ? error.message : error);
  }
}

async function run(): Promise<void> {
  await attempt(requeueInterruptedVersions);
  let nextCleanup = 0;

  while (!stopped) {
    let processed = false;
    await attempt(async () => {
      while (!stopped && (await processNextVersion())) processed = true;
    });

    if (!stopped && (processed || Date.now() >= nextCleanup)) {
      await attempt(cleanUpObsoleteVersions);
      await attempt(retryPendingDeletions);
      nextCleanup = Date.now() + CLEANUP_MS;
    }
    if (!stopped) await pause();
  }
}

/**
 * Runs inside the API process, with PostgreSQL as the queue. Run one API instance only:
 * at startup the worker requeues every interrupted version, including another instance's.
 */
export function startWorker(): void {
  stopped = false;
  running = run();
}

/** Resolves once the document being processed, if any, is finished. */
export async function stopWorker(): Promise<void> {
  stopped = true;
  wakeUp();
  await running;
}
