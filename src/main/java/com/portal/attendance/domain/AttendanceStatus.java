package com.portal.attendance.domain;

/**
 * Allow-listed student attendance status values persisted as strings for
 * schema readability and safe evolution.
 */
public enum AttendanceStatus {
    PRESENT,
    LATE,
    ABSENT,
    EXCUSED
}
