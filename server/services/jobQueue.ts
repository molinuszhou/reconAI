import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { getDb } from "../db";
import { asyncJobs, type AsyncJob } from "../../drizzle/schema";

export type AsyncJobType = AsyncJob["jobType"];

type JobHandler = (
  payload: Record<string, unknown>,
  reportProgress: (pct: number, stageLabel: string) => Promise<void>
) => Promise<Record<string, unknown>>;

const MAX_CONCURRENCY = Number(process.env.JOB_QUEUE_CONCURRENCY || 2);
const handlers = new Map<AsyncJobType, JobHandler>();
const pendingQueue: string[] = [];
let activeCount = 0;

// In-memory telemetry counters exposed to Prometheus /api/metrics
export const jobQueueMetrics = {
  enqueuedTotal: 0,
  completedTotal: 0,
  failedTotal: 0,
  activeWorkers: 0,
};

export function registerJobHandler(type: AsyncJobType, handler: JobHandler) {
  handlers.set(type, handler);
}

export async function enqueueAsyncJob(params: {
  jobType: AsyncJobType;
  payload: Record<string, unknown>;
  actorName?: string;
  organizationId?: number;
  stageLabel?: string;
  maxAttempts?: number;
}): Promise<{ jobKey: string; jobId: number }> {
  const db = await getDb();
  const jobKey = `JOB-${params.jobType.toUpperCase().slice(0, 6)}-${nanoid(8).toUpperCase()}`;
  let jobId = 0;

  if (db) {
    const inserted = await db.insert(asyncJobs).values({
      jobKey,
      jobType: params.jobType,
      status: "queued",
      progressPct: 0,
      stageLabel: params.stageLabel || "Queued for background worker",
      attempts: 0,
      maxAttempts: params.maxAttempts ?? 3,
      organizationId: params.organizationId ?? 1,
      actorName: params.actorName || "System",
      payloadJson: params.payload,
    });
    jobId = Number(inserted[0]?.insertId || 0);
  }

  jobQueueMetrics.enqueuedTotal += 1;
  pendingQueue.push(jobKey);
  void drainQueue();

  return { jobKey, jobId };
}

async function drainQueue() {
  while (activeCount < MAX_CONCURRENCY && pendingQueue.length > 0) {
    const jobKey = pendingQueue.shift();
    if (!jobKey) break;
    activeCount += 1;
    jobQueueMetrics.activeWorkers = activeCount;
    void runSingleJob(jobKey).finally(() => {
      activeCount -= 1;
      jobQueueMetrics.activeWorkers = activeCount;
      void drainQueue();
    });
  }
}

async function runSingleJob(jobKey: string) {
  const db = await getDb();
  if (!db) return;

  const rows = await db.select().from(asyncJobs).where(eq(asyncJobs.jobKey, jobKey)).limit(1);
  const job = rows[0];
  if (!job) return;

  const handler = handlers.get(job.jobType);
  if (!handler) {
    await db
      .update(asyncJobs)
      .set({
        status: "failed",
        stageLabel: "No registered handler",
        errorMessage: `No worker registered for jobType=${job.jobType}`,
      })
      .where(eq(asyncJobs.jobKey, jobKey));
    jobQueueMetrics.failedTotal += 1;
    return;
  }

  const nextAttempt = job.attempts + 1;
  await db
    .update(asyncJobs)
    .set({
      status: "running",
      attempts: nextAttempt,
      progressPct: 10,
      stageLabel: `Worker started (attempt ${nextAttempt}/${job.maxAttempts})`,
      errorMessage: null,
    })
    .where(eq(asyncJobs.jobKey, jobKey));

  const reportProgress = async (pct: number, stageLabel: string) => {
    const clamped = Math.max(0, Math.min(99, Math.round(pct)));
    await db
      .update(asyncJobs)
      .set({ progressPct: clamped, stageLabel })
      .where(eq(asyncJobs.jobKey, jobKey));
  };

  try {
    const result = await handler(job.payloadJson ?? {}, reportProgress);
    await db
      .update(asyncJobs)
      .set({
        status: "completed",
        progressPct: 100,
        stageLabel: "Completed",
        resultJson: result,
        completedAt: new Date(),
      })
      .where(eq(asyncJobs.jobKey, jobKey));
    jobQueueMetrics.completedTotal += 1;
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    if (nextAttempt < job.maxAttempts) {
      await db
        .update(asyncJobs)
        .set({
          status: "queued",
          stageLabel: `Retrying after error (attempt ${nextAttempt}/${job.maxAttempts})`,
          errorMessage: errMsg,
        })
        .where(eq(asyncJobs.jobKey, jobKey));
      setTimeout(() => {
        pendingQueue.push(jobKey);
        void drainQueue();
      }, 1500 * nextAttempt);
    } else {
      await db
        .update(asyncJobs)
        .set({
          status: "failed",
          stageLabel: "Failed after max retries",
          errorMessage: errMsg,
          completedAt: new Date(),
        })
        .where(eq(asyncJobs.jobKey, jobKey));
      jobQueueMetrics.failedTotal += 1;
    }
  }
}

export async function listAsyncJobs(limit = 30): Promise<AsyncJob[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(asyncJobs).orderBy(desc(asyncJobs.createdAt)).limit(limit);
}

export async function getAsyncJobByKey(jobKey: string): Promise<AsyncJob | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(asyncJobs).where(eq(asyncJobs.jobKey, jobKey)).limit(1);
  return rows[0] ?? null;
}

export async function retryAsyncJob(jobKey: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const job = await getAsyncJobByKey(jobKey);
  if (!job) return false;
  await db
    .update(asyncJobs)
    .set({
      status: "queued",
      attempts: 0,
      progressPct: 0,
      stageLabel: "Manually re-queued",
      errorMessage: null,
      completedAt: null,
    })
    .where(eq(asyncJobs.jobKey, jobKey));
  pendingQueue.push(jobKey);
  void drainQueue();
  return true;
}
