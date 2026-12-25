package com.portal.attendance.dto;

/**
 * JPQL constructor projection for department-level attendance aggregates.
 * Uses boxed numeric types for strict Hibernate 6 constructor resolution
 * across both H2 and PostgreSQL dialects.
 */
public record DepartmentAttendanceAverage(
        String department,
        Double averageAttendancePercent,
        Long totalStudents,
        Long belowThresholdCount
) {
}
