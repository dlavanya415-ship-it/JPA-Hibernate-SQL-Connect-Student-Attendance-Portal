package com.portal.attendance.dto;

import com.portal.attendance.domain.AttendanceRecord;
import com.portal.attendance.domain.AttendanceStatus;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * API view of {@link AttendanceRecord}, decoupled from the JPA entity.
 */
public record AttendanceRecordDto(
        Long id,
        String studentCode,
        String studentName,
        String department,
        int semester,
        int sessionsAttended,
        int sessionsTotal,
        BigDecimal attendancePercent,
        AttendanceStatus status,
        LocalDate recordedDate
) {
    public static AttendanceRecordDto from(AttendanceRecord entity) {
        return new AttendanceRecordDto(
                entity.getId(),
                entity.getStudentCode(),
                entity.getStudentName(),
                entity.getDepartment(),
                entity.getSemester(),
                entity.getSessionsAttended(),
                entity.getSessionsTotal(),
                entity.getAttendancePercent(),
                entity.getStatus(),
                entity.getRecordedDate()
        );
    }
}
