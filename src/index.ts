import express from 'express';
import dotenv from 'dotenv';
import { parseMultipartData, mapEventToDb } from './services/parser';
import { logQueue } from './queue/logqueue';
import db from './db/knex';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Check database connection on startup
async function checkDatabaseConnection() {
  try {
    await db.raw('SELECT 1');
    console.log('✓ Database connection established');
    return true;
  } catch (error) {
    console.error('✗ Database connection failed:', error);
    return false;
  }
}

// Check Redis connection on startup
async function checkRedisConnection() {
  try {
    // Simply check if we can get queue counts (doesn't create jobs)
    await logQueue.getJobCounts();
    console.log('✓ Redis connection established');
    return true;
  } catch (error) {
    console.error('✗ Redis connection failed:', error);
    return false;
  }
}

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'UP', timestamp: new Date() });
});

// Main Listener Route
app.post('/', async (req, res) => {
  try {
    // 1. Parse Multipart (Async)
    const { json, hasImage } = await parseMultipartData(req);

    // 2. Map to clean DB Object
    const dbRecord = mapEventToDb(json);

    if (dbRecord) {
      // 3. Push to Queue (Fast response to device)
      await logQueue.add('process-log', {
        data: dbRecord,
        strategy: process.env.TABLE_STRATEGY
      });
      console.log(`[Log Received] User: ${dbRecord.employeeCode}`);
    } else {
      console.log('[Log Ignored] Invalid Event Type or Data');
    }

    // Always return 200 OK to the device so it clears its buffer
    res.status(200).send('OK');
  } catch (error) {
    console.error('Error processing request:', error);
    // Still send 200 or 500 depending on if you want the device to retry
    res.status(500).send('Error');
  }
});

// Startup with connection checks
async function startServer() {
  console.log('Starting InrecDataCollector...');

  const dbOk = await checkDatabaseConnection();
  const redisOk = await checkRedisConnection();

  if (!dbOk || !redisOk) {
    console.error('Failed to connect to required services. Exiting...');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`✓ InrecDataCollector running on port ${PORT}`);
    console.log(`Table Strategy: ${process.env.TABLE_STRATEGY}`);
    console.log(`Save Images: ${process.env.SAVE_IMAGES}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});