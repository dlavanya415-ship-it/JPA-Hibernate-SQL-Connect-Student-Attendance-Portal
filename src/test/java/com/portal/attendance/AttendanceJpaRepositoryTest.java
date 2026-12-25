package com.portal.attendance;

import com.portal.attendance.config.AttendancePortalProperties;
import com.portal.attendance.domain.AttendanceRecord;
import com.portal.attendance.domain.AttendanceStatus;
import com.portal.attendance.dto.AttendancePageResponse;
import com.portal.attendance.dto.DepartmentAttendanceAverage;
import com.portal.attendance.dto.SeedResponse;
import com.portal.attendance.repository.AttendanceRecordRepository;
import com.portal.attendance.service.AttendanceBatchService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AttendanceJpaRepositoryTest {

    @Autowired
    private AttendanceBatchService batchService;

    @Autowired
    private AttendanceRecordRepository repository;

    @Autowired
    private AttendancePortalProperties properties;

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("Seeds 55,000 records in 1,000-row flush/clear batches and satisfies seed and query timing budgets")
    void batchSeeds55kRecordsWithinTimingBudgets() {
        SeedResponse seed = batchService.seedDataset(properties.getDatasetSize(), true);

        assertThat(seed.recordsSeeded()).isEqualTo(55_000);
        assertThat(seed.totalRecordsInDatabase()).isEqualTo(55_000L);
        assertThat(seed.batchSize()).isEqualTo(1_000);
        assertThat(seed.flushCycles()).isEqualTo(55);
        assertThat(seed.seedMs()).isPositive();
        assertThat(seed.seedMs())
                .as("seedMs=%.2fms must stay within seedBudgetMs=%dms", seed.seedMs(), properties.getSeedBudgetMs())
                .isLessThanOrEqualTo(properties.getSeedBudgetMs());
        assertThat(seed.departmentAverages()).hasSize(properties.getAllowedDepartments().size());

        AttendancePageResponse page = batchService.queryRecords(
                "STU-001",
                "COMPUTER_SCIENCE",
                "PRESENT",
                0,
                25,
                "studentCode",
                "ASC"
        );

        assertThat(page.queryMs()).isPositive();
        assertThat(page.queryMs())
                .as("queryMs=%.2fms must stay within queryBudgetMs=%dms", page.queryMs(), properties.getQueryBudgetMs())
                .isLessThanOrEqualTo(properties.getQueryBudgetMs());
        assertThat(page.totalElements()).isGreaterThan(0);
        assertThat(page.items()).allMatch(r -> "COMPUTER_SCIENCE".equals(r.department()));
        assertThat(page.items()).allMatch(r -> AttendanceStatus.PRESENT.equals(r.status()));
    }

    @Test
    @DisplayName("Strips control/format characters, collapses whitespace, and caps query length")
    void sanitizesControlCharactersAndBoundsQueryLength() {
        String hostile = "\u0000\u0007  STU-0001\r\n\t   " + "X".repeat(120) + "\u202E";
        String sanitized = batchService.sanitizeQuery(hostile);

        assertThat(sanitized).isNotNull();
        assertThat(sanitized).doesNotContain("\u0000", "\u0007", "\r", "\n", "\t", "\u202E");
        assertThat(sanitized.length()).isLessThanOrEqualTo(properties.getMaxQueryLength());
        assertThat(sanitized).startsWith("STU-0001 ");

        assertThat(batchService.sanitizeQuery("  \u0000\u001F\r\n  ")).isNull();
    }

    @Test
    @DisplayName("Escapes SQL LIKE wildcards so literal percent and underscore do not act as wildcards")
    void escapesLikeWildcardsSafely() {
        batchService.seedDataset(200, true);

        AttendancePageResponse wildcardSearch = batchService.queryRecords(
                "%_%",
                null,
                null,
                0,
                25,
                "studentCode",
                "ASC"
        );
        assertThat(wildcardSearch.totalElements()).isZero();

        AttendancePageResponse sqlInjectionAttempt = batchService.queryRecords(
                "' OR '1'='1",
                null,
                null,
                0,
                25,
                "studentCode",
                "ASC"
        );
        assertThat(sqlInjectionAttempt.totalElements()).isZero();
    }

    @Test
    @DisplayName("Clamps oversized page size and excessive page index according to externalized properties")
    void clampsPaginationParameters() {
        batchService.seedDataset(250, true);

        AttendancePageResponse response = batchService.queryRecords(
                null,
                null,
                null,
                properties.getMaxPageIndex() + 50,
                properties.getMaxPageSize() + 500,
                "attendancePercent",
                "DESC"
        );

        assertThat(response.size()).isEqualTo(properties.getMaxPageSize());
        assertThat(response.sizeClamped()).isTrue();
        assertThat(response.page()).isEqualTo(properties.getMaxPageIndex());
        assertThat(response.pageClamped()).isTrue();
        assertThat(response.items()).isEmpty();
    }

    @Test
    @DisplayName("Normalizes valid allow-list tokens and rejects unsupported department, status, or sortBy")
    void enforcesAllowListNormalization() {
        assertThat(batchService.normalizeDepartment(" computer science ")).isEqualTo("COMPUTER_SCIENCE");
        assertThat(batchService.normalizeDepartment("data-science")).isEqualTo("DATA_SCIENCE");
        assertThat(batchService.normalizeStatus("late")).isEqualTo(AttendanceStatus.LATE);

        assertThatThrownBy(() -> batchService.normalizeDepartment("ASTROLOGY"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Unsupported department");

        assertThatThrownBy(() -> batchService.normalizeStatus("UNKNOWN"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Unsupported status");

        assertThatThrownBy(() -> batchService.normalizeSortField("id; DROP TABLE attendance_records"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Unsupported sortBy");
    }

    @Test
    @DisplayName("Enforces unique constraint on studentCode")
    void enforcesUniqueStudentCodeConstraint() {
        repository.deleteAllRecordsBulk();

        AttendanceRecord first = new AttendanceRecord(
                "STU-999999",
                "Alice Bennett",
                "COMPUTER_SCIENCE",
                4,
                72,
                80,
                BigDecimal.valueOf(90.00),
                AttendanceStatus.PRESENT,
                LocalDate.of(2026, 2, 10)
        );
        AttendanceRecord duplicate = new AttendanceRecord(
                "STU-999999",
                "Bob Collins",
                "ELECTRONICS",
                3,
                60,
                80,
                BigDecimal.valueOf(75.00),
                AttendanceStatus.LATE,
                LocalDate.of(2026, 2, 11)
        );

        repository.saveAndFlush(first);
        assertThatThrownBy(() -> repository.saveAndFlush(duplicate))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    @DisplayName("Aggregates average attendance by department via JPQL projection")
    void computesAverageAttendanceByDepartment() {
        batchService.seedDataset(700, true);

        List<DepartmentAttendanceAverage> averages = repository.averageAttendanceByDepartment(null);
        assertThat(averages).hasSize(properties.getAllowedDepartments().size());
        assertThat(averages)
                .allSatisfy(avg -> {
                    assertThat(avg.department()).isNotBlank();
                    assertThat(avg.totalStudents()).isEqualTo(100L);
                    assertThat(avg.averageAttendancePercent()).isBetween(0.0, 100.0);
                    assertThat(avg.belowThresholdCount()).isBetween(0L, 100L);
                });
    }

    @Test
    @DisplayName("REST API returns structured 400 validation errors via ApiExceptionHandler")
    void restEndpointsReturnStructuredValidationErrors() throws Exception {
        mockMvc.perform(post("/api/v1/jpa/attendance/seed")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recordCount\": 0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.recordCount").exists())
                .andExpect(jsonPath("$.path").value("/api/v1/jpa/attendance/seed"));

        mockMvc.perform(get("/api/v1/jpa/attendance")
                        .param("department", "INVALID_DEPT")
                        .param("page", "0")
                        .param("size", "25"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Unsupported department")));

        mockMvc.perform(get("/api/v1/jpa/attendance")
                        .param("page", "-1")
                        .param("size", "10"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.page").exists());
    }
}
