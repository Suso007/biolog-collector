import busboy from 'busboy';
import fs from 'fs'; // Import standard fs for createWriteStream
import fsPromises from 'fs/promises'; // Import promises for mkdir
import path from 'path';
import { Request } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { HikvisionPayload, DbBioLogRecord } from '../types';

interface ParsedResult {
  json: HikvisionPayload;
  hasImage: boolean;
}

export const parseMultipartData = (req: Request): Promise<ParsedResult> => {
  return new Promise((resolve, reject) => {
    const bb = busboy({ headers: req.headers });
    let jsonData: any = {};
    let hasImage = false;

    // 1. Handle File (Image)
    bb.on('file', async (name, file, info) => {
      const savePath = process.env.IMAGE_STORAGE_PATH || './images';

      // Use helper function to ensure directory exists safely
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      const dayFolder = path.join(savePath, today);

      try {
        // Use fsPromises for the async directory creation
        await fsPromises.mkdir(dayFolder, { recursive: true });

        const filename = `${Date.now()}_${uuidv4()}.jpg`;
        const fullPath = path.join(dayFolder, filename);

        if (process.env.SAVE_IMAGES === 'true') {
          hasImage = true;
          // Use standard fs for the write stream
          const stream = fs.createWriteStream(fullPath);
          file.pipe(stream);
        } else {
          file.resume(); // Drain stream if we don't save
        }
      } catch (err) {
        console.error("File saving error:", err);
        file.resume(); // Ensure stream drains even on error
      }
    });

    // 2. Handle Fields (The JSON/XML payload often comes as a field)
    bb.on('field', (name, val, info) => {
      try {
        if (val.includes('{') && val.includes('}')) {
          const parsed = JSON.parse(val);
          jsonData = { ...jsonData, ...parsed };
        }
      } catch (e) {
        // Not JSON, ignore
      }
    });

    bb.on('close', () => {
      resolve({ json: jsonData, hasImage });
    });

    bb.on('error', (err) => reject(err));

    req.pipe(bb);
  });
};

// Helper to map Hikvision JSON to our DB Schema
export const mapEventToDb = (rawEvent: HikvisionPayload): DbBioLogRecord | null => {
  // Check if it's an AlarmInfo event (AccessControllerEvent)
  if ('AccessControllerEvent' in rawEvent && rawEvent.AccessControllerEvent) {
    const evt = rawEvent.AccessControllerEvent;

    const validTypes = [1, 38, 75];
    if (evt.subEventType && !validTypes.includes(evt.subEventType)) {
      return null;
    }

    let verifyType = 'Other';
    if (evt.subEventType === 1) verifyType = 'Card';
    if (evt.subEventType === 38) verifyType = 'Finger';
    if (evt.subEventType === 75) verifyType = 'Face';

    return {
      employeeCode: evt.employeeNoString || evt.employeeNo?.toString() || 'UNKNOWN',
      punchDateTime: rawEvent.dateTime ? new Date(rawEvent.dateTime) : new Date(),
      cardNumber: evt.cardNo,
      deviceName: evt.deviceName,
      ipAddress: rawEvent.ipAddress,
      attendanceStatus: evt.attendanceStatus,
      subEventType: evt.subEventType,
      majorEventType: evt.majorEventType,
      verificationType: verifyType,
      deviceId: evt.deviceNo?.toString()
    };
  }

  // Check if it's a FaceTemperature event
  if ('FaceTemperatureMeasurementEvent' in rawEvent && rawEvent.FaceTemperatureMeasurementEvent) {
    const evt = rawEvent.FaceTemperatureMeasurementEvent;

    // Temperature events may not have subEventType
    return {
      employeeCode: 'TEMP_CHECK',
      punchDateTime: rawEvent.dateTime ? new Date(rawEvent.dateTime) : new Date(),
      deviceName: evt.deviceName,
      ipAddress: rawEvent.ipAddress,
      attendanceStatus: evt.isAbnomalTemperature ? 'ABNORMAL_TEMP' : 'NORMAL_TEMP',
      verificationType: 'Temperature',
      deviceId: evt.serialNo?.toString()
    };
  }

  return null;
};