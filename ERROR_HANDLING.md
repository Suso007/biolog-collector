# Error Handling System Documentation

## Overview

The Data Collector now implements a robust multi-tier error handling system for database insertion failures. This ensures no data is lost even during database outages or connection issues.

## Architecture

### Three-Tier Fallback System

```
┌─────────────┐
│ Primary DB  │
│  Insertion  │
└──────┬──────┘
       │ Failed
       ↓
┌─────────────┐
│   Retry     │
│ with DB     │
│ Health Check│
└──────┬──────┘
       │ Failed
       ↓
┌─────────────┐
│   Redis     │
│  Failed     │
│    Queue    │
└──────┬──────┘
       │ Failed after
       │ max retries
       ↓
┌─────────────┐
│ File System │
│   /logs/    │
│failed_upload│
│    .txt     │
└─────────────┘
```

## Components

### 1. Primary Database Insert

- First attempt to insert data into the database
- Uses `insertToDatabase()` helper function
- Automatically ensures partition exists for the punch date

### 2. Retry Mechanism

When the first insert fails:

1. **Database Health Check**: Runs `SELECT 1` query to verify connection
2. **Exponential Backoff**: Waits before retry (1s, 2s, 4s, 8s, up to 10s max)
3. **Connection Re-verification**: Checks database health again after waiting
4. **Second Attempt**: Retries the insertion if database is healthy

### 3. Redis Failed Logs Queue

If retries fail, records are queued in a dedicated `failed-logs` Redis queue:

- **Queue Name**: `failed-logs`
- **Purpose**: Persistent storage for failed records
- **Retry Strategy**: 
  - Exponential backoff (5 seconds initial delay)
  - Up to 3 attempts per job
  - Max 5 total retry cycles before giving up

**Configuration**:
```javascript
{
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 5000
  },
  removeOnComplete: true,
  removeOnFail: false
}
```

### 4. File System Fallback

When max retries (5) are reached, the system saves the failed record to:

**Location**: `<project-root>/logs/failed_upload.txt`

**Format**:
```
===========================================
Timestamp: 2025-12-27T02:42:40.123Z
Retry Count: 5
Strategy: SINGLE
Error: connection timeout
Data: {
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "employeeCode": "EMP001",
  "punchDateTime": "2025-12-27T02:30:00.000Z",
  ...
}
===========================================
```

## Workers

### Main Worker (`device-logs`)

Processes incoming device logs from the primary queue.

**Responsibilities**:
- Initial database insertion attempts
- Database health checks
- Retry logic with exponential backoff
- Queuing failed records to `failed-logs` queue

### Failed Logs Worker (`failed-logs`)

Processes records that failed initial insertion attempts.

**Responsibilities**:
- Database health verification before retry
- Retry insertion attempts
- Final file system fallback after max retries
- Automatic cleanup on successful recovery

## Error Scenarios

### Scenario 1: Temporary Network Glitch
1. First insert fails
2. DB health check passes
3. Retry succeeds
4. ✅ Record saved successfully

### Scenario 2: Database Restart
1. First insert fails
2. DB health check fails
3. Wait with exponential backoff
4. DB health check passes after wait
5. Retry succeeds
6. ✅ Record saved successfully

### Scenario 3: Extended Database Outage
1. First insert fails
2. DB health checks fail
3. Record queued to `failed-logs`
4. `failed-logs` worker retries when DB recovers
5. ✅ Record saved successfully

### Scenario 4: Persistent Database Issue
1. All retries exhausted (5 cycles)
2. Record saved to `/logs/failed_upload.txt`
3. ⚠️ Manual intervention required

## Monitoring

### Log Messages

**Success**:
```
Successfully inserted record for employee EMP001
```

**Retry**:
```
Initial insert failed for employee EMP001: <error>
Retrying insertion for employee EMP001 (attempt 2)...
```

**Queue Fallback**:
```
Database still unhealthy after waiting. Moving to fallback queue...
Record queued in failed-logs queue for retry (attempt 1)
```

**File Fallback**:
```
Max retries (5) reached. Saving to file...
Failed record saved to /path/to/logs/failed_upload.txt
```

**Critical**:
```
CRITICAL: Failed to save record to file: <error>
Lost data: <json>
```

### Event Handlers

Monitor worker events for operational insights:

```javascript
worker.on('completed', (job) => {
  console.log(`Job ${job.id} completed successfully`);
});

worker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed with error:`, err);
});

failedLogsWorker.on('completed', (job) => {
  console.log(`Failed log recovery job ${job.id} completed`);
});

failedLogsWorker.on('failed', async (job, err) => {
  console.error(`Failed log recovery job ${job?.id} permanently failed`);
  // Triggers file system fallback
});
```

## Configuration

### Environment Variables

```env
# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379

# Database Configuration
DATABASE_URL=postgresql://user:password@localhost:5432/database
```

### Retry Configuration

Adjust retry behavior by modifying constants in `logqueue.ts`:

```javascript
const maxRetries = 5; // Maximum retry cycles before file fallback
const waitTime = Math.min(1000 * Math.pow(2, retryCount), 10000); // Max 10 seconds
```

## Recovery Procedures

### Manual Recovery from Failed Upload File

If records are saved to `failed_upload.txt`, you can manually recover them:

1. **Review the file**:
   ```bash
   cat logs/failed_upload.txt
   ```

2. **Extract the JSON data** for each failed entry

3. **Create a recovery script** (example):
   ```javascript
   // recovery.js
   const records = [/* extracted JSON data */];
   
   for (const record of records) {
     await logQueue.add('device-logs', {
       data: record,
       strategy: 'SINGLE',
       retryCount: 0
     });
   }
   ```

4. **Run the recovery script** when database is healthy

### Monitoring Redis Queue

Check the failed logs queue status:

```bash
# Using Redis CLI
redis-cli
> LLEN bull:failed-logs:wait
> LRANGE bull:failed-logs:wait 0 -1
```

Or use BullMQ Board for visual monitoring.

## Best Practices

1. **Monitor the logs directory**: Set up alerts if `failed_upload.txt` grows
2. **Regular queue checks**: Monitor Redis queue depths
3. **Database health**: Set up database monitoring to prevent extended outages
4. **Cleanup**: Periodically archive old `failed_upload.txt` entries after recovery
5. **Retention**: Configure Redis persistence to survive Redis restarts

## Troubleshooting

### Records not being retried

- **Check Redis connection**: Ensure Redis is running
- **Verify workers**: Confirm both workers are running
- **Check logs**: Look for worker startup messages

### High failure rate

- **Database connectivity**: Check network/firewall rules
- **Database load**: Monitor database CPU/memory usage
- **Partition creation**: Verify partition creation is working

### File system writes failing

- **Disk space**: Ensure sufficient disk space
- **Permissions**: Verify write permissions for `/logs` directory
- **Directory creation**: The system auto-creates the directory, but check for errors

## Performance Considerations

- **Exponential backoff** prevents overwhelming a struggling database
- **Separate workers** prevent failed logs from blocking new insertions
- **Queue-based retry** allows the system to handle large volumes of failures
- **File-based fallback** ensures zero data loss scenarios

## Future Enhancements

Potential improvements to consider:

1. **Email/Slack alerts** when records reach file system fallback
2. **Automatic recovery script** that processes `failed_upload.txt`
3. **Metrics dashboard** for monitoring failure rates
4. **Configurable retry strategies** per error type
5. **Dead letter queue** analytics for pattern detection
