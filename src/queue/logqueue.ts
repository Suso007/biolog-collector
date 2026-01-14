import { Queue, Worker } from 'bullmq';
import db from '../db/knex';
import { TableManager } from '../services/tablemanager';
import { DbBioLogRecord } from '../types';
import { promises as fs } from 'fs';
import path from 'path';

const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
};

export const logQueue = new Queue('device-logs', { connection: redisConfig });

// Dedicated queue for failed logs that need to be retried
export const failedLogsQueue = new Queue('failed-logs', { connection: redisConfig });

// Define job data structure
interface JobData {
  data: DbBioLogRecord;
  strategy: 'SINGLE' | 'PARTITIONED' | 'BOTH';
  retryCount?: number;
}

// Define failed log entry structure for file persistence
interface FailedLogEntry {
  timestamp: string;
  data: DbBioLogRecord;
  strategy: string;
  error: string;
  retryCount: number;
}

/**
 * Check if error is a duplicate key violation
 */
function isDuplicateKeyError(error: any): boolean {
  if (!error) return false;

  // PostgreSQL duplicate key error code
  const pgDuplicateCode = '23505';

  return (
    error.code === pgDuplicateCode ||
    (error.message && error.message.includes('duplicate key')) ||
    (error.message && error.message.includes('unique constraint'))
  );
}

/**
 * Check if database connection is healthy
 */
async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await db.raw('SELECT 1');
    return true;
  } catch (error) {
    console.error('Database connection check failed:', error);
    return false;
  }
}

/**
 * Save failed records to a text file as final fallback
 */
async function saveFailedRecordToFile(failedEntry: FailedLogEntry): Promise<void> {
  try {
    const logsDir = path.join(process.cwd(), 'logs');

    // Ensure logs directory exists
    await fs.mkdir(logsDir, { recursive: true });

    const logFilePath = path.join(logsDir, 'failed_upload.txt');

    // Format the entry as readable text
    const logEntry = `
===========================================
Timestamp: ${failedEntry.timestamp}
Retry Count: ${failedEntry.retryCount}
Strategy: ${failedEntry.strategy}
Error: ${failedEntry.error}
Data: ${JSON.stringify(failedEntry.data, null, 2)}
===========================================
`;

    // Append to file
    await fs.appendFile(logFilePath, logEntry, 'utf8');

    console.log(`Failed record saved to ${logFilePath}`);
  } catch (fileError) {
    console.error('CRITICAL: Failed to save record to file:', fileError);
    console.error('Lost data:', JSON.stringify(failedEntry, null, 2));
  }
}

/**
 * Add job to failed logs queue with error handling and file fallback
 */
async function addToFailedQueue(
  insertData: DbBioLogRecord & { id: string },
  strategy: string,
  retryCount: number,
  originalError: any
): Promise<void> {
  try {
    await failedLogsQueue.add(
      'retry-failed-log',
      {
        data: insertData,
        strategy,
        retryCount: retryCount + 1
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000
        },
        removeOnComplete: true,
        removeOnFail: false
      }
    );

    console.log(`✓ Record queued in failed-logs queue for retry (attempt ${retryCount + 1})`);
  } catch (queueError) {
    console.error('CRITICAL: Failed to add record to failed-logs queue:', queueError);
    console.error('Original DB error was:', originalError);
    console.error('Falling back to file due to queue failure...');

    // Immediate file fallback if we can't queue
    const failedEntry: FailedLogEntry = {
      timestamp: new Date().toISOString(),
      data: insertData,
      strategy,
      error: `Queue Error: ${queueError}; Original DB Error: ${originalError?.message || String(originalError)}`,
      retryCount
    };

    await saveFailedRecordToFile(failedEntry);
  }
}

/**
 * Attempt to insert data into database with error handling
 */
async function insertToDatabase(
  insertData: DbBioLogRecord & { id: string },
  punchDate: Date
): Promise<{ success: boolean; error?: any }> {
  try {
    // Ensure partition exists
    await TableManager.ensurePartitionExists(punchDate);

    // Insert into database
    await db('biolog').insert(insertData);

    return { success: true };
  } catch (error) {
    return { success: false, error };
  }
}

/**
 * Main worker for processing device logs
 */
const worker = new Worker<JobData>('device-logs', async (job) => {
  const { data, strategy, retryCount = 0 } = job.data;
  const punchDate = new Date(data.punchDateTime);

  // Generate UUID ONCE and only if not present - ensures consistency across retries
  const insertData = {
    id: data.id || crypto.randomUUID(),
    ...data
  };

  console.log(`Processing log for employee ${data.employeeCode} (ID: ${insertData.id}, retry: ${retryCount})`);

  // First attempt to insert
  const firstAttempt = await insertToDatabase(insertData, punchDate);

  if (firstAttempt.success) {
    console.log(`✓ Successfully inserted record for employee ${data.employeeCode}`);
    return;
  }

  // Check if this is a duplicate key error - if so, treat as success
  if (isDuplicateKeyError(firstAttempt.error)) {
    console.log(`⚠ Duplicate record detected for employee ${data.employeeCode} (ID: ${insertData.id}) - treating as success`);
    return;
  }

  // First attempt failed - log the error
  console.warn(`✗ Initial insert failed for employee ${data.employeeCode}:`, firstAttempt.error);

  // Check database connection
  const dbHealthy = await checkDatabaseConnection();

  if (!dbHealthy) {
    console.error('Database connection is unhealthy. Waiting before retry...');

    // Wait a bit for database to recover (exponential backoff based on retry count)
    const waitTime = Math.min(1000 * Math.pow(2, retryCount), 10000); // Max 10 seconds
    await new Promise(resolve => setTimeout(resolve, waitTime));

    // Recheck connection
    const dbHealthyAfterWait = await checkDatabaseConnection();

    if (!dbHealthyAfterWait) {
      console.error('Database still unhealthy after waiting. Moving to fallback queue...');

      // Add to failed logs queue with error handling
      await addToFailedQueue(insertData, strategy, retryCount, firstAttempt.error);
      return;
    }
  }

  // Retry insertion
  console.log(`Retrying insertion for employee ${data.employeeCode} (attempt ${retryCount + 2})...`);
  const secondAttempt = await insertToDatabase(insertData, punchDate);

  if (secondAttempt.success) {
    console.log(`✓ Successfully inserted record on retry for employee ${data.employeeCode}`);
    return;
  }

  // Check for duplicate on retry
  if (isDuplicateKeyError(secondAttempt.error)) {
    console.log(`⚠ Duplicate record detected on retry for employee ${data.employeeCode} (ID: ${insertData.id}) - treating as success`);
    return;
  }

  // Second attempt also failed
  console.error(`✗ Second insert attempt failed for employee ${data.employeeCode}:`, secondAttempt.error);

  // If we've already retried too many times, save to file
  const maxRetries = 5;
  if (retryCount >= maxRetries) {
    console.error(`Max retries (${maxRetries}) reached. Saving to file...`);

    const failedEntry: FailedLogEntry = {
      timestamp: new Date().toISOString(),
      data: insertData,
      strategy,
      error: secondAttempt.error?.message || String(secondAttempt.error),
      retryCount
    };

    await saveFailedRecordToFile(failedEntry);
    return;
  }

  // Add to failed logs queue with error handling
  await addToFailedQueue(insertData, strategy, retryCount, secondAttempt.error);

}, { connection: redisConfig });

/**
 * Worker for processing failed logs from the fallback queue
 */
const failedLogsWorker = new Worker<JobData>('failed-logs', async (job) => {
  const { data, strategy, retryCount = 0 } = job.data;
  const punchDate = new Date(data.punchDateTime);

  console.log(`Processing failed log from queue (retry ${retryCount}) for employee ${data.employeeCode}`);

  // CRITICAL: The data coming from the queue should already have an id from the main worker
  // We do NOT regenerate the UUID here to prevent duplicates
  if (!data.id) {
    console.error('CRITICAL: Record missing ID in failed queue - this should never happen');
    console.error('Data:', JSON.stringify(data, null, 2));

    const failedEntry: FailedLogEntry = {
      timestamp: new Date().toISOString(),
      data,
      strategy,
      error: 'Record missing ID in failed queue',
      retryCount
    };

    await saveFailedRecordToFile(failedEntry);
    return;
  }

  // Check database health before attempting
  const dbHealthy = await checkDatabaseConnection();

  if (!dbHealthy) {
    console.error('Database still unhealthy. Will retry later...');
    throw new Error('Database connection unhealthy'); // This will trigger BullMQ retry
  }

  // Use existing data with id - NO UUID regeneration to prevent duplicates
  const insertData = data as DbBioLogRecord & { id: string };

  console.log(`Attempting to insert failed record (ID: ${insertData.id}) for employee ${data.employeeCode}`);

  const result = await insertToDatabase(insertData, punchDate);

  if (result.success) {
    console.log(`✓ Successfully recovered and inserted failed record for employee ${data.employeeCode}`);
    return;
  }

  // Check for duplicate - treat as success
  if (isDuplicateKeyError(result.error)) {
    console.log(`⚠ Duplicate record detected in failed queue for employee ${data.employeeCode} (ID: ${insertData.id}) - treating as success`);
    return;
  }

  // Still failing
  console.error(`✗ Failed log retry unsuccessful for employee ${data.employeeCode}:`, result.error);

  // Check if we should save to file
  const maxRetries = 5;
  if (retryCount >= maxRetries) {
    console.warn(`Max retries (${maxRetries}) reached for failed queue. Saving to file...`);

    const failedEntry: FailedLogEntry = {
      timestamp: new Date().toISOString(),
      data: insertData,
      strategy,
      error: result.error?.message || String(result.error),
      retryCount
    };

    await saveFailedRecordToFile(failedEntry);
    return;
  }

  // Throw error to trigger BullMQ retry mechanism
  throw new Error(`Database insertion failed: ${result.error?.message || String(result.error)}`);

}, { connection: redisConfig });

// Event handlers for main worker
worker.on('completed', (job) => {
  console.log(`Job ${job.id} completed successfully`);
});

worker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed with error:`, err);
  console.error('This should not happen as errors are handled within the worker');
});

// Event handlers for failed logs worker
failedLogsWorker.on('completed', (job) => {
  console.log(`Failed log recovery job ${job.id} completed successfully`);
});

failedLogsWorker.on('failed', async (job, err) => {
  console.error(`Failed log recovery job ${job?.id} permanently failed:`, err);

  // Save to file as last resort
  if (job) {
    const { data, strategy, retryCount = 0 } = job.data;
    const failedEntry: FailedLogEntry = {
      timestamp: new Date().toISOString(),
      data,
      strategy,
      error: err.message || String(err),
      retryCount
    };

    await saveFailedRecordToFile(failedEntry);
  }
});