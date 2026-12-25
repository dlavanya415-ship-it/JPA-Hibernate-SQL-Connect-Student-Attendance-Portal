package com.portal.attendance.config;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Strongly typed externalized configuration bound from {@code attendance.portal.*}.
 * Controls dataset sizing, JDBC batch flushing, pagination clamping, input limits,
 * allow-lists, and seed/query timing budgets.
 */
@Validated
@ConfigurationProperties(prefix = "attendance.portal")
public class AttendancePortalProperties {

    @Min(1)
    @Max(500_000)
    private int datasetSize = 55_000;

    @Min(1)
    @Max(5_000)
    private int batchSize = 1_000;

    @Min(1)
    @Max(100)
    private int defaultPageSize = 25;

    @Min(1)
    @Max(500)
    private int maxPageSize = 100;

    @Min(1)
    @Max(100_000)
    private int maxPageIndex = 10_000;

    @Min(1)
    @Max(256)
    private int maxQueryLength = 80;

    @Min(100)
    private long seedBudgetMs = 15_000L;

    @Min(10)
    private long queryBudgetMs = 300L;

    @NotEmpty
    private List<String> allowedDepartments = List.of(
            "COMPUTER_SCIENCE",
            "ELECTRONICS",
            "MECHANICAL",
            "CIVIL",
            "BIOTECHNOLOGY",
            "MATHEMATICS",
            "DATA_SCIENCE"
    );

    @NotEmpty
    private List<String> allowedStatuses = List.of(
            "PRESENT",
            "LATE",
            "ABSENT",
            "EXCUSED"
    );

    @NotEmpty
    private List<String> allowedSortFields = List.of(
            "studentCode",
            "studentName",
            "department",
            "semester",
            "attendancePercent",
            "recordedDate"
    );

    public int getDatasetSize() {
        return datasetSize;
    }

    public void setDatasetSize(int datasetSize) {
        this.datasetSize = datasetSize;
    }

    public int getBatchSize() {
        return batchSize;
    }

    public void setBatchSize(int batchSize) {
        this.batchSize = batchSize;
    }

    public int getDefaultPageSize() {
        return defaultPageSize;
    }

    public void setDefaultPageSize(int defaultPageSize) {
        this.defaultPageSize = defaultPageSize;
    }

    public int getMaxPageSize() {
        return maxPageSize;
    }

    public void setMaxPageSize(int maxPageSize) {
        this.maxPageSize = maxPageSize;
    }

    public int getMaxPageIndex() {
        return maxPageIndex;
    }

    public void setMaxPageIndex(int maxPageIndex) {
        this.maxPageIndex = maxPageIndex;
    }

    public int getMaxQueryLength() {
        return maxQueryLength;
    }

    public void setMaxQueryLength(int maxQueryLength) {
        this.maxQueryLength = maxQueryLength;
    }

    public long getSeedBudgetMs() {
        return seedBudgetMs;
    }

    public void setSeedBudgetMs(long seedBudgetMs) {
        this.seedBudgetMs = seedBudgetMs;
    }

    public long getQueryBudgetMs() {
        return queryBudgetMs;
    }

    public void setQueryBudgetMs(long queryBudgetMs) {
        this.queryBudgetMs = queryBudgetMs;
    }

    public List<String> getAllowedDepartments() {
        return allowedDepartments;
    }

    public void setAllowedDepartments(List<String> allowedDepartments) {
        this.allowedDepartments = allowedDepartments;
    }

    public List<String> getAllowedStatuses() {
        return allowedStatuses;
    }

    public void setAllowedStatuses(List<String> allowedStatuses) {
        this.allowedStatuses = allowedStatuses;
    }

    public List<String> getAllowedSortFields() {
        return allowedSortFields;
    }

    public void setAllowedSortFields(List<String> allowedSortFields) {
        this.allowedSortFields = allowedSortFields;
    }

    public Set<String> normalizedDepartments() {
        return allowedDepartments.stream()
                .map(s -> s.trim().toUpperCase())
                .collect(Collectors.toUnmodifiableSet());
    }

    public Set<String> normalizedStatuses() {
        return allowedStatuses.stream()
                .map(s -> s.trim().toUpperCase())
                .collect(Collectors.toUnmodifiableSet());
    }

    public Set<String> allowedSortFieldSet() {
        return Set.copyOf(allowedSortFields);
    }
}
