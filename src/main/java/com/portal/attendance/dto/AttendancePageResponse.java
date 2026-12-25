package com.portal.attendance.dto;

import java.util.List;

/**
 * Paginated query response for {@code GET /api/v1/jpa/attendance}.
 */
public record AttendancePageResponse(
        List<AttendanceRecordDto> items,
        int page,
        int size,
        boolean pageClamped,
        boolean sizeClamped,
        long totalElements,
        int totalPages,
        String normalizedQuery,
        String normalizedDepartment,
        String normalizedStatus,
        String sortBy,
        String direction,
        double queryMs,
        long queryBudgetMs,
        boolean withinQueryBudget,
        List<DepartmentAttendanceAverage> departmentAverages
) {
}
