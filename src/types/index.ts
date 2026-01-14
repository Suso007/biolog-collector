// src/types/HikvisionTypes.ts

// Database record structure for biolog table
export interface DbBioLogRecord {
    id?: string;
    employeeCode: string;
    punchDateTime: Date;
    cardNumber?: string;
    deviceName?: string;
    ipAddress?: string;
    attendanceStatus?: string;
    subEventType?: number;
    majorEventType?: number;
    verificationType: string;
    deviceId?: string;
}

export interface RegionCoordinates {
    positionX: number;
    positionY: number;
}

export interface AccessControllerEvent {
    attendanceStatus?: string; // Internal in C# but usually comes in JSON
    deviceName?: string;
    majorEventType: number;
    subEventType: number;
    netUser?: string;
    remoteHostAddr?: string;
    cardNo?: string;
    cardType?: number;
    whiteListNo?: number;
    reportChannel?: number;
    cardReaderKind?: number;
    cardReaderNo?: number;
    doorNo?: number;
    verifyNo?: number;
    alarmInNo?: number;
    alarmOutNo?: number;
    caseSensorNo?: number;
    RS485No?: number;
    multiCardGroupNo?: number;
    accessChannel?: number;
    deviceNo?: number;
    distractControlNo?: number;
    employeeNo?: number;
    employeeNoString?: string;
    localControllerID?: number;
    InternetAccess?: number;
    type?: number;
    MACAddr?: string;
    swipeCardType?: number;
    serialNo?: number;
    channelControllerID?: number;
    channelControllerLampID?: number;
    channelControllerIRAdaptorID?: number;
    channelControllerIREmitterID?: number;
    userType?: string;
    currentVerifyMode?: string;
    currentEvent?: string;
    frontSerialNo?: number;
    picturesNumber?: number;
    remoteCheck?: boolean;
    currTemperature?: number;
    isAbnomalTemperature?: string; // Note: C# defined this as string here
    mask?: string;
    name?: string;
}

export interface FaceTemperatureMeasurementEvent {
    deviceName?: string;
    serialNo?: number;
    thermometryUnit?: string;
    currTemperature: number;
    isAbnomalTemperature?: boolean; // Note: C# defined this as bool here
    RegionCoordinates?: RegionCoordinates;
    remoteCheck?: boolean;
    mask?: string;
    picturesNumber?: number;
}

export interface AlarmInfo {
    ipAddress: string;
    ipv6Address?: string;
    portNo?: number;
    protocol?: string;
    macAddress?: string;
    channelID?: string;
    dateTime: string;
    activePostCount?: number;
    eventType: string;
    eventState?: string;
    eventDescription?: string;
    AccessControllerEvent?: AccessControllerEvent;
}

export interface FaceTemperature {
    ipAddress: string;
    ipv6Address?: string;
    portNo?: number;
    protocol?: string;
    macAddress?: string;
    channelID?: number;
    dateTime: string;
    activePostCount?: number;
    eventType: string;
    eventState?: string;
    eventDescription?: string;
    FaceTemperatureMeasurementEvent?: FaceTemperatureMeasurementEvent;
}

// Union Type: The payload can be EITHER an AlarmInfo OR a FaceTemperature event
export type HikvisionPayload = AlarmInfo | FaceTemperature;