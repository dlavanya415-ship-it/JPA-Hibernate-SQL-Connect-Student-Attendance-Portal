package com.portal.attendance.dto;

import java.util.List;

/**
 * Response payload for {@code POST /api/v1/jpa/attendance/seed}.
 */
public record SeedResponse(
        int recordsSeeded,
        long totalRecordsInDatabase,
        int batchSize,
        int flushCycles,
        double seedMs,
        long seedBudgetMs,
        boolean withinSeedBudget,
        List<DepartmentAttendanceAverage> departmentAverages
) {
}
