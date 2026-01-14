-- CreateTable - Partitioned by punchDateTime
CREATE TABLE "biolog" (
    "id" TEXT NOT NULL,
    "employeeCode" TEXT NOT NULL,
    "punchDateTime" TIMESTAMP(3) NOT NULL,
    "downloadDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cardNumber" TEXT,
    "deviceName" TEXT,
    "ipAddress" TEXT,
    "attendanceStatus" TEXT,
    "subEventType" INTEGER,
    "majorEventType" INTEGER,
    "verificationType" TEXT,
    "deviceId" TEXT,

    -- Composite primary key including partition column
    CONSTRAINT "biolog_pkey" PRIMARY KEY ("id", "punchDateTime")
) PARTITION BY RANGE ("punchDateTime");

-- Create indexes for better query performance
CREATE INDEX "biolog_employeeCode_idx" ON "biolog"("employeeCode");
CREATE INDEX "biolog_punchDateTime_idx" ON "biolog"("punchDateTime");
