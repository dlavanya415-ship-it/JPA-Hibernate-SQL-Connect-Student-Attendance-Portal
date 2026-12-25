package com.portal.attendance.dto;

import java.time.Instant;
import java.util.Map;

/**
 * Uniform structured error response returned by {@link com.portal.attendance.exception.ApiExceptionHandler}.
 */
public record ApiErrorResponse(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path,
        Map<String, String> fieldErrors
) {
}
