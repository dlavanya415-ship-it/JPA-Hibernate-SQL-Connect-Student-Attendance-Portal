package com.portal.attendance.controller;

import com.portal.attendance.dto.AttendancePageResponse;
import com.portal.attendance.dto.SeedRequest;
import com.portal.attendance.dto.SeedResponse;
import com.portal.attendance.service.AttendanceBatchService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST controller exposing batched seed and parameterized JPQL search endpoints
 * with Jakarta Bean Validation.
 */
@Validated
@RestController
@RequestMapping("/api/v1/jpa/attendance")
public class AttendanceJpaController {

    private final AttendanceBatchService batchService;

    public AttendanceJpaController(AttendanceBatchService batchService) {
        this.batchService = batchService;
    }

    @PostMapping("/seed")
    public ResponseEntity<SeedResponse> seed(
            @Valid @RequestBody(required = false) SeedRequest request
    ) {
        Integer recordCount = request != null ? request.recordCount() : null;
        boolean resetExisting = request == null || request.shouldResetExisting();
        SeedResponse response = batchService.seedDataset(recordCount, resetExisting);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<AttendancePageResponse> listAttendance(
            @RequestParam(name = "query", required = false)
            @Size(max = 200, message = "query must not exceed 200 raw characters")
            String query,

            @RequestParam(name = "department", required = false)
            @Size(max = 40, message = "department must not exceed 40 characters")
            String department,

            @RequestParam(name = "status", required = false)
            @Size(max = 20, message = "status must not exceed 20 characters")
            String status,

            @RequestParam(name = "page", required = false, defaultValue = "0")
            @Min(value = 0, message = "page must be 0 or greater")
            @Max(value = 100_000, message = "page must not exceed 100000")
            Integer page,

            @RequestParam(name = "size", required = false)
            @Min(value = 1, message = "size must be at least 1")
            @Max(value = 1_000, message = "size must not exceed 1000")
            Integer size,

            @RequestParam(name = "sortBy", required = false, defaultValue = "studentCode")
            @Size(max = 32, message = "sortBy must not exceed 32 characters")
            String sortBy,

            @RequestParam(name = "direction", required = false, defaultValue = "ASC")
            @Size(max = 8, message = "direction must not exceed 8 characters")
            String direction
    ) {
        AttendancePageResponse response = batchService.queryRecords(
                query,
                department,
                status,
                page,
                size,
                sortBy,
                direction
        );
        return ResponseEntity.ok(response);
    }
}
