package com.portal.attendance.service;

import com.portal.attendance.config.AttendancePortalProperties;
import com.portal.attendance.domain.AttendanceRecord;
import com.portal.attendance.domain.AttendanceStatus;
import com.portal.attendance.dto.AttendancePageResponse;
import com.portal.attendance.dto.AttendanceRecordDto;
import com.portal.attendance.dto.DepartmentAttendanceAverage;
import com.portal.attendance.dto.SeedResponse;
import com.portal.attendance.repository.AttendanceRecordRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Core service handling high-volume JDBC batched seeding with explicit
 * {@code flush()} / {@code clear()} cycles, input hygiene (control-character
 * stripping, allow-list normalization, LIKE escaping), pagination clamping,
 * and {@code System.nanoTime()} latency measurements.
 */
@Service
public class AttendanceBatchService {

    private static final Pattern CONTROL_AND_FORMAT_CHARS = Pattern.compile("[\\p{Cc}\\p{Cf}]");
    private static final Pattern COLLAPSE_WHITESPACE = Pattern.compile("\\s+");
    private static final LocalDate BASE_DATE = LocalDate.of(2026, 1, 5);

    private static final String[] FIRST_NAMES = {
            "Aarav", "Ananya", "Rohan", "Priya", "Vikram", "Sneha",
            "Karthik", "Divya", "Arjun", "Meera", "Nikhil", "Kavya",
            "Elena", "Marcus", "Hannah", "David", "Liam", "Sophia",
            "Noah", "Maya", "Zara", "Omar", "Chloe", "Daniel"
    };

    private static final String[] LAST_NAMES = {
            "Sharma", "Patel", "Reddy", "Nair", "Iyer", "Verma",
            "Kulkarni", "Desai", "Menon", "Rao", "Gupta", "Bhat",
            "Collins", "Bennett", "Nguyen", "Martinez", "Kim", "Haddad",
            "Novak", "Lindqvist", "Brooks", "Sato", "Foster", "Alvarez"
    };

    private final AttendanceRecordRepository repository;
    private final AttendancePortalProperties properties;

    @PersistenceContext
    private EntityManager entityManager;

    public AttendanceBatchService(
            AttendanceRecordRepository repository,
            AttendancePortalProperties properties
    ) {
        this.repository = repository;
        this.properties = properties;
    }

    /**
     * Batch-seeds {@code requestedCount} (or {@code attendance.portal.dataset-size})
     * deterministic student attendance records using {@code flush()} and {@code clear()}
     * every {@code batchSize} records to keep persistence context memory bounded.
     */
    @Transactional
    public SeedResponse seedDataset(Integer requestedCount, boolean resetExisting) {
        int targetCount = requestedCount != null ? requestedCount : properties.getDatasetSize();
        int batchSize = properties.getBatchSize();

        if (targetCount < 1 || targetCount > 500_000) {
            throw new IllegalArgumentException("recordCount must be between 1 and 500000");
        }

        long startNanos = System.nanoTime();

        if (resetExisting) {
            repository.deleteAllRecordsBulk();
        }

        List<String> departments = properties.getAllowedDepartments();
        AttendanceStatus[] statuses = AttendanceStatus.values();
        int flushCycles = 0;

        for (int i = 1; i <= targetCount; i++) {
            AttendanceRecord record = buildDeterministicRecord(i, departments, statuses);
            entityManager.persist(record);

            if (i % batchSize == 0) {
                entityManager.flush();
                entityManager.clear();
                flushCycles++;
            }
        }

        if (targetCount % batchSize != 0) {
            entityManager.flush();
            entityManager.clear();
            flushCycles++;
        }

        double seedMs = elapsedMs(startNanos);
        long totalInDb = repository.count();
        List<DepartmentAttendanceAverage> averages = repository.averageAttendanceByDepartment(null);

        return new SeedResponse(
                targetCount,
                totalInDb,
                batchSize,
                flushCycles,
                seedMs,
                properties.getSeedBudgetMs(),
                seedMs <= properties.getSeedBudgetMs(),
                averages
        );
    }

    /**
     * Searches and paginates attendance records with control-character stripping,
     * allow-list validation, pagination clamping, and {@code System.nanoTime()} timing.
     */
    @Transactional(readOnly = true)
    public AttendancePageResponse queryRecords(
            String rawQuery,
            String rawDepartment,
            String rawStatus,
            Integer requestedPage,
            Integer requestedSize,
            String rawSortBy,
            String rawDirection
    ) {
        String normalizedQuery = sanitizeQuery(rawQuery);
        String searchPattern = normalizedQuery != null
                ? "%" + escapeLikeWildcards(normalizedQuery.toLowerCase(Locale.ROOT)) + "%"
                : null;

        String normalizedDepartment = normalizeDepartment(rawDepartment);
        AttendanceStatus normalizedStatus = normalizeStatus(rawStatus);
        String sortBy = normalizeSortField(rawSortBy);
        String direction = normalizeDirection(rawDirection);

        int rawPage = requestedPage != null ? requestedPage : 0;
        int rawSize = requestedSize != null ? requestedSize : properties.getDefaultPageSize();

        int clampedPage = Math.max(0, Math.min(rawPage, properties.getMaxPageIndex()));
        int clampedSize = Math.max(1, Math.min(rawSize, properties.getMaxPageSize()));
        boolean pageClamped = clampedPage != rawPage;
        boolean sizeClamped = clampedSize != rawSize;

        Sort.Direction sortDir = "DESC".equals(direction) ? Sort.Direction.DESC : Sort.Direction.ASC;
        Sort sort = Sort.by(sortDir, sortBy).and(Sort.by(Sort.Direction.ASC, "id"));
        PageRequest pageable = PageRequest.of(clampedPage, clampedSize, sort);

        long startNanos = System.nanoTime();
        Page<AttendanceRecord> pageResult = repository.searchRecords(
                normalizedDepartment,
                normalizedStatus,
                searchPattern,
                pageable
        );
        List<DepartmentAttendanceAverage> averages = repository.averageAttendanceByDepartment(normalizedStatus);
        double queryMs = elapsedMs(startNanos);

        List<AttendanceRecordDto> items = pageResult.getContent().stream()
                .map(AttendanceRecordDto::from)
                .toList();

        return new AttendancePageResponse(
                items,
                clampedPage,
                clampedSize,
                pageClamped,
                sizeClamped,
                pageResult.getTotalElements(),
                pageResult.getTotalPages(),
                normalizedQuery,
                normalizedDepartment,
                normalizedStatus != null ? normalizedStatus.name() : null,
                sortBy,
                direction,
                queryMs,
                properties.getQueryBudgetMs(),
                queryMs <= properties.getQueryBudgetMs(),
                averages
        );
    }

    /**
     * Strips Unicode control/format characters (including null bytes, newlines,
     * and BiDi overrides), collapses whitespace, trims, and bounds length.
     */
    public String sanitizeQuery(String raw) {
        if (raw == null) {
            return null;
        }
        String stripped = CONTROL_AND_FORMAT_CHARS.matcher(raw).replaceAll("");
        String collapsed = COLLAPSE_WHITESPACE.matcher(stripped).replaceAll(" ").trim();
        if (collapsed.isEmpty()) {
            return null;
        }
        int maxLen = properties.getMaxQueryLength();
        if (collapsed.length() > maxLen) {
            return collapsed.substring(0, maxLen).trim();
        }
        return collapsed;
    }

    /**
     * Escapes LIKE metacharacters so user input is treated as literal text.
     */
    public String escapeLikeWildcards(String literal) {
        return literal
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }

    public String normalizeDepartment(String raw) {
        if (raw == null) {
            return null;
        }
        String cleaned = CONTROL_AND_FORMAT_CHARS.matcher(raw).replaceAll("").trim();
        if (cleaned.isEmpty() || "ALL".equalsIgnoreCase(cleaned)) {
            return null;
        }
        String normalized = cleaned.toUpperCase(Locale.ROOT).replace('-', '_').replace(' ', '_');
        Set<String> allowed = properties.normalizedDepartments();
        if (!allowed.contains(normalized)) {
            throw new IllegalArgumentException(
                    "Unsupported department '" + normalized + "'. Allowed: " + allowed
            );
        }
        return normalized;
    }

    public AttendanceStatus normalizeStatus(String raw) {
        if (raw == null) {
            return null;
        }
        String cleaned = CONTROL_AND_FORMAT_CHARS.matcher(raw).replaceAll("").trim();
        if (cleaned.isEmpty() || "ALL".equalsIgnoreCase(cleaned)) {
            return null;
        }
        String normalized = cleaned.toUpperCase(Locale.ROOT);
        Set<String> allowed = properties.normalizedStatuses();
        if (!allowed.contains(normalized)) {
            throw new IllegalArgumentException(
                    "Unsupported status '" + normalized + "'. Allowed: " + allowed
            );
        }
        return AttendanceStatus.valueOf(normalized);
    }

    public String normalizeSortField(String raw) {
        if (raw == null || raw.isBlank()) {
            return "studentCode";
        }
        String cleaned = CONTROL_AND_FORMAT_CHARS.matcher(raw).replaceAll("").trim();
        Set<String> allowed = properties.allowedSortFieldSet();
        if (!allowed.contains(cleaned)) {
            throw new IllegalArgumentException(
                    "Unsupported sortBy field '" + cleaned + "'. Allowed: " + allowed
            );
        }
        return cleaned;
    }

    public String normalizeDirection(String raw) {
        if (raw == null || raw.isBlank()) {
            return "ASC";
        }
        String normalized = CONTROL_AND_FORMAT_CHARS.matcher(raw).replaceAll("").trim().toUpperCase(Locale.ROOT);
        if (!"ASC".equals(normalized) && !"DESC".equals(normalized)) {
            throw new IllegalArgumentException("direction must be ASC or DESC");
        }
        return normalized;
    }

    private AttendanceRecord buildDeterministicRecord(
            int index,
            List<String> departments,
            AttendanceStatus[] statuses
    ) {
        String studentCode = String.format("STU-%06d", index);
        String firstName = FIRST_NAMES[(index * 7) % FIRST_NAMES.length];
        String lastName = LAST_NAMES[(index * 13 + index / 24) % LAST_NAMES.length];
        String studentName = firstName + " " + lastName;

        int deptIdx = index % departments.size();
        String department = departments.get(deptIdx);
        int semester = (index % 8) + 1;
        int sessionsTotal = 60 + (index % 31);

        // Create realistic department variation and status distribution
        int seedHash = (index * 1103515245 + 12345) & 0x7fffffff;
        int deptBias = (deptIdx % 3 == 0) ? 4 : (deptIdx % 3 == 1 ? 0 : -5);
        int rawPct = 58 + (seedHash % 41) + deptBias;
        int clampedPct = Math.max(42, Math.min(100, rawPct));
        int sessionsAttended = Math.round((clampedPct / 100.0f) * sessionsTotal);
        BigDecimal attendancePercent = BigDecimal.valueOf(sessionsAttended)
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(sessionsTotal), 2, RoundingMode.HALF_UP);

        AttendanceStatus status;
        if (attendancePercent.compareTo(BigDecimal.valueOf(85)) >= 0) {
            status = statuses[seedHash % 10 < 8 ? 0 : 1]; // mostly PRESENT, occasionally LATE
        } else if (attendancePercent.compareTo(BigDecimal.valueOf(72)) >= 0) {
            status = statuses[seedHash % 10 < 5 ? 0 : (seedHash % 10 < 8 ? 1 : 3)];
        } else {
            status = statuses[seedHash % 10 < 6 ? 2 : (seedHash % 10 < 8 ? 1 : 3)];
        }

        LocalDate recordedDate = BASE_DATE.plusDays(index % 180);

        return new AttendanceRecord(
                studentCode,
                studentName,
                department,
                semester,
                sessionsAttended,
                sessionsTotal,
                attendancePercent,
                status,
                recordedDate
        );
    }

    private static double elapsedMs(long startNanos) {
        long elapsedNanos = System.nanoTime() - startNanos;
        return Math.round((elapsedNanos / 1_000_000.0) * 100.0) / 100.0;
    }
}
