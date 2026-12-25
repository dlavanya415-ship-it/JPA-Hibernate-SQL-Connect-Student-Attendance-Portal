package com.portal.attendance.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/**
 * Request payload for {@code POST /api/v1/jpa/attendance/seed}.
 * When {@code recordCount} is omitted, the service uses {@code attendance.portal.dataset-size} (55,000).
 */
public record SeedRequest(
        @Min(value = 1, message = "recordCount must be at least 1")
        @Max(value = 500_000, message = "recordCount must not exceed 500000")
        Integer recordCount,
        Boolean resetExisting
) {
    public boolean shouldResetExisting() {
        return resetExisting == null || resetExisting;
    }
}
