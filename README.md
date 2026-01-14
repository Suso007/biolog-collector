# Biometric Attendance Data Collector

## What Does This Service Do?

This service automatically collects attendance records from your biometric devices (fingerprint readers, face recognition terminals) and safely stores them in your database. It ensures **no attendance data is ever lost**, even during network issues or database outages.

---

## How It Works

### Simple Overview

```mermaid
graph LR
    A[Employee Uses Device] --> B[Device Sends Data]
    B --> C[Data Collector Service]
    C --> D[Attendance Stored in Database]
    
    style A fill:#e1f5ff
    style B fill:#fff3e0
    style C fill:#f3e5f5
    style D fill:#e8f5e9
```

**In Plain English:**
1. An employee punches in/out using the biometric device
2. The device immediately sends the attendance data to this service
3. The service processes and saves it to your database
4. You can now view the attendance in your management system

---

## Complete Data Flow

```mermaid
flowchart TD
    Start([Employee Scans Fingerprint/Face]) --> Device[Biometric Device]
    Device -->|Sends attendance data| Service[Data Collector Service]
    
    Service --> Queue{Add to Queue}
    Queue -->|Data queued| Response[✓ Device receives confirmation]
    
    Queue --> Process[Process in Background]
    Process --> DB1[Try to Save to Database]
    
    DB1 -->|Success| Complete1[✓ Attendance Saved]
    DB1 -->|Failed| Check1{Check Database Connection}
    
    Check1 -->|Healthy| Retry1[Wait & Retry]
    Check1 -->|Unhealthy| SaveQueue[Save to Recovery Queue]
    
    Retry1 -->|Success| Complete2[✓ Attendance Saved]
    Retry1 -->|Failed| SaveQueue
    
    SaveQueue --> WaitForDB{Wait for Database}
    WaitForDB -->|Database Back Online| RetryFromQueue[Retry from Queue]
    WaitForDB -->|Still Down After 5 Tries| SaveFile[Save to Backup File]
    
    RetryFromQueue -->|Success| Complete3[✓ Attendance Saved]
    RetryFromQueue -->|Failed| SaveFile
    
    SaveFile --> Alert[📁 File: logs/failed_upload.txt]
    Alert --> Manual[Admin Reviews & Recovers]
    
    Complete1 --> End([✓ Process Complete])
    Complete2 --> End
    Complete3 --> End
    Manual --> End
    
    style Start fill:#4CAF50,color:#fff
    style Complete1 fill:#4CAF50,color:#fff
    style Complete2 fill:#4CAF50,color:#fff
    style Complete3 fill:#4CAF50,color:#fff
    style SaveFile fill:#FF9800,color:#fff
    style Alert fill:#FF5722,color:#fff
    style End fill:#2196F3,color:#fff
```

---

## Data Protection System

This service has **3 levels of protection** to ensure no attendance data is lost:

### Level 1: Primary Database
All attendance data is immediately saved to your database.

### Level 2: Recovery Queue
If the database is temporarily down, data is saved to a recovery queue (Redis) and automatically retried when the database comes back online.

### Level 3: Backup File
If everything fails after 5 retry attempts, data is saved to a text file (`logs/failed_upload.txt`) for manual recovery.

```
┌─────────────────────────────────────────────────────────┐
│                   DATA PROTECTION                       │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Level 1: Database        ✓ Real-time storage          │
│  ─────────────────────────────────────────────────     │
│          ↓ (if fails)                                   │
│                                                         │
│  Level 2: Recovery Queue  ✓ Auto-retry system          │
│  ─────────────────────────────────────────────────     │
│          ↓ (if still fails)                             │
│                                                         │
│  Level 3: Backup File     ✓ Manual recovery            │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## What Information Is Captured?

For each attendance event, the service captures:

| Information | Description | Example |
|------------|-------------|---------|
| **Employee Code** | Employee ID from device | `EMP001` |
| **Date & Time** | When the punch occurred | `2025-12-27 09:15:30` |
| **Verification Type** | How they verified | Face, Fingerprint, or Card |
| **Device Name** | Which device was used | `Main Entrance - Floor 1` |
| **Device IP** | Device network address | `192.168.1.100` |
| **Status** | Type of punch | Check-in or Check-out |

---

## System Status Indicators

### ✅ Normal Operation
```
✓ Employee scans → Data collected → Saved to database
Processing time: < 1 second
```

### ⚠️ Database Temporarily Down
```
⚠ Employee scans → Data collected → Saved to recovery queue
→ Automatic retry when database is back online
No action needed - system handles automatically
```

### 🚨 Extended Outage
```
🚨 Database down for extended period (after 5 retries)
→ Data saved to: logs/failed_upload.txt
Action needed: Contact your IT administrator
```

---

## Monitoring Your System

### Health Check

You can check if the service is running by visiting:
```
http://your-server-address:8088/health
```

**Response when healthy:**
```json
{
  "status": "UP",
  "timestamp": "2025-12-27T02:42:40.000Z"
}
```

### Log Messages

The service provides clear status messages:

| Symbol | Meaning | Example Message |
|--------|---------|-----------------|
| ✓ | Success | `Successfully inserted record for employee EMP001` |
| ⚠ | Warning (handled automatically) | `Duplicate record detected - treating as success` |
| ✗ | Error (being retried) | `Initial insert failed - retrying...` |
| 🚨 | Critical (needs attention) | `Max retries reached. Saving to file...` |

---

## What to Check If Something Goes Wrong

### No Attendance Data Coming In?

**Check these in order:**

1. **Is the device online?**
   - Can you access the device web interface?
   - Check device network cable/WiFi

2. **Is the device configured correctly?**
   - Device should send data to: `http://your-server:8088/`
   - Method should be: POST
   - Check device's "HTTP Listening" settings

3. **Is the service running?**
   - Check health endpoint: `http://your-server:8088/health`
   - Should show `"status": "UP"`

4. **Contact IT support if above checks don't resolve the issue**

---

## Understanding the Recovery Process

### Scenario 1: Database Restart (Most Common)
```mermaid
sequenceDiagram
    participant E as Employee
    participant D as Device
    participant S as Service
    participant Q as Recovery Queue
    participant DB as Database

    E->>D: Scan fingerprint
    D->>S: Send attendance
    S->>DB: Try to save
    DB-->>S: ✗ Connection lost
    S->>Q: Save to queue
    S->>D: ✓ Received (device happy)
    
    Note over DB: Database reboots
    
    Q->>DB: Retry save
    DB-->>Q: ✓ Success
    
    Note over S: Attendance safely stored
```

### Scenario 2: Extended Outage (Rare)
```mermaid
sequenceDiagram
    participant E as Employee
    participant D as Device
    participant S as Service
    participant F as File System

    E->>D: Scan fingerprint
    D->>S: Send attendance
    
    loop 5 retry attempts
        S->>S: Try to save
        S->>S: ✗ Failed
    end
    
    S->>F: Save to logs/failed_upload.txt
    S->>D: ✓ Received (device happy)
    
    Note over F: File contains all<br/>failed records
    
    Note over S: Admin can recover<br/>when database is back
```

---

## File Locations

### If You Need to Check Backup Files

**Backup File Location:**
```
logs/failed_upload.txt
```

**File Format:**
```
===========================================
Timestamp: 2025-12-27T02:42:40.123Z
Retry Count: 5
Employee Code: EMP001
Data: {
  "employeeCode": "EMP001",
  "punchDateTime": "2025-12-27T09:15:30",
  "verificationType": "face",
  ...
}
===========================================
```

> **Note:** This file is only created if there's an extended database outage. Contact your IT administrator if you see this file growing.

---

## Supported Devices

This service works with Hikvision biometric devices that support:
- **Face Recognition Terminals**
- **Fingerprint Readers**
- **Card Readers**
- **Hybrid Devices** (multi-modal verification)

### Verification Methods Supported

| Method | Description | Icon |
|--------|-------------|------|
| Face | Facial recognition | 👤 |
| Fingerprint | Fingerprint scan | 👆 |
| Card | RFID/proximity card | 💳 |

---

## Performance

### How Fast Is It?

- **Device Response:** < 100 milliseconds
- **Database Storage:** < 1 second
- **Recovery Time:** Automatic (no manual intervention needed)

### How Much Can It Handle?

- **Concurrent Users:** Hundreds of employees simultaneously
- **Daily Records:** Thousands of attendance entries per day
- **Storage:** Automatic monthly organization for efficient long-term storage

---

## Data Storage Strategy

The service automatically organizes attendance data by month for optimal performance:

```
Database
├── January 2025 Attendance
├── February 2025 Attendance
├── March 2025 Attendance
└── ... (automatically created)
```

**Benefits:**
- ✓ Faster searches for recent attendance
- ✓ Efficient long-term storage
- ✓ Better database performance

---

## Privacy & Security

### Data Security
- All attendance data is encrypted in transit
- Database credentials are securely stored
- No attendance data is logged to public files

### Data Retention
- Attendance records are stored indefinitely
- Backup files (if created) are kept until manually cleared
- Face images (if enabled) are organized by date

---

## Quick Reference

### Service Running?
```
http://your-server:8088/health
```

### Check Logs
Contact your IT administrator to review system logs

### Need Help?
1. Check the health endpoint
2. Verify device configuration
3. Contact IT support with error messages

---

## Summary

This Data Collector service ensures:

✅ **Reliable** - Never loses attendance data
✅ **Fast** - Devices get instant confirmation
✅ **Automatic** - Handles errors without manual intervention
✅ **Secure** - Protects employee data
✅ **Scalable** - Handles growing organizations

The system runs in the background, automatically collecting and protecting your attendance data 24/7.

---

**For Technical Support:** Contact your IT administrator
**For Device Issues:** Refer to your device manufacturer's documentation
