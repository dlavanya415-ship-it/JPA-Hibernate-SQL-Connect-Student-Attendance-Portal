# Student Attendance Portal — Level 23 JPA Hibernate SQL Connect

A production-ready **Java 21 / Spring Boot 3.4 / JPA / Hibernate 6** Maven project demonstrating high-volume SQL batching (**55,000 records**, **1,000-row batch flush/clear**), parameterized JPQL search and department aggregation, Jakarta Bean Validation, structured error handling, CI timing budgets, and defensive input hygiene.

---

## Quick Start (One Command)

```bash
chmod +x run.sh
./run.sh
```

To run tests and package without starting the HTTP server:

```bash
./run.sh --no-run
```

To run against PostgreSQL with environment-injected credentials:

```bash
SPRING_PROFILES_ACTIVE=postgres \
DB_URL="jdbc:postgresql://localhost:5432/attendance" \
DB_USERNAME="attendance_app" \
DB_PASSWORD="your-secret-password" \
./run.sh
```

### API Smoke Tests

```bash
# Seed 55,000 records in 1,000-row JDBC batches
curl -X POST http://localhost:8080/api/v1/jpa/attendance/seed \
  -H "Content-Type: application/json" \
  -d '{"recordCount": 55000, "resetExisting": true}'

# Search, filter, sort, and paginate
curl "http://localhost:8080/api/v1/jpa/attendance?department=COMPUTER_SCIENCE&status=PRESENT&query=STU-001&page=0&size=25&sortBy=attendancePercent&direction=DESC"
```

---

## Architecture & Design Notes

1. **Externalized Configuration (`src/main/resources/application.yml` + `AttendancePortalProperties.java`)**
   - Bound via `@ConfigurationProperties(prefix = "attendance.portal")` and validated at startup with `@Validated`.
   - Externalizes datasource settings, Hikari pool bounds, Hibernate JDBC batch flags, `dataset-size` (`55000`), `batch-size` (`1000`), `default-page-size` (`25`), `max-page-size` (`100`), `max-page-index` (`10000`), `max-query-length` (`80`), `seed-budget-ms` (`15000`), `query-budget-ms` (`300`), and strict allow-lists (`allowed-departments`, `allowed-statuses`, `allowed-sort-fields`).
   - `spring.jpa.open-in-view: false` prevents lazy-loading queries from holding database connections open during JSON serialization.

2. **Entity Design & Batch-Safe ID Generation (`AttendanceRecord.java`)**
   - Uses `@SequenceGenerator(name = "attendance_seq_gen", sequenceName = "attendance_record_seq", allocationSize = 1000)`. Hibernate silently disables JDBC insert batching with `GenerationType.IDENTITY`; pooled `SEQUENCE` allocation enables true 1,000-row multi-value batch inserts.
   - Unique constraint: `uk_attendance_student_code (student_code)`.
   - Indexes:
     - `idx_attendance_dept_status_date (department, status, recorded_date)`
     - `idx_attendance_dept_pct (department, attendance_percent)`
     - `idx_attendance_recorded_date (recorded_date)`
     - `idx_attendance_student_name (student_name)`

3. **Custom Parameterized JPQL Queries (`AttendanceRecordRepository.java`)**
   - `searchRecords(...)`: Uses named parameters (`:department`, `:status`, `:searchPattern`), `ESCAPE '\'` for literal LIKE matching, and a lean explicit `countQuery`.
   - `averageAttendanceByDepartment(...)`: Returns a `DepartmentAttendanceAverage` constructor projection with average attendance percentage, total count, and count below the 75% threshold.

4. **Batch Processing, Timing & Input Hygiene (`AttendanceBatchService.java`)**
   - Measures `seedMs` and `queryMs` using monotonic `System.nanoTime()` and reports `withinSeedBudget` / `withinQueryBudget`.
   - Calls `entityManager.flush()` and `entityManager.clear()` every `batch-size` (1,000) inserts to bound first-level persistence-context heap memory (`55` flush cycles for `55,000` records).
   - Strips Unicode control/format characters (`[\p{Cc}\p{Cf}]`), collapses whitespace, trims, and truncates search terms to `max-query-length`.
   - Escapes `\`, `%`, and `_` before building LIKE patterns.
   - Normalizes and allow-list checks `department`, `status`, `sortBy`, and `direction`, and clamps `page` / `size` to configured ceilings with explicit `pageClamped` / `sizeClamped` flags.

5. **Validation & Structured Errors (`AttendanceJpaController.java`, `ApiExceptionHandler.java`)**
   - Exposes `POST /api/v1/jpa/attendance/seed` and `GET /api/v1/jpa/attendance`.
   - Validates JSON body fields (`@Valid`) and query parameters (`@Validated`, `@Min`, `@Max`, `@Size`).
   - Returns uniform `ApiErrorResponse` payloads with `timestamp`, `status`, `error`, `message`, `path`, and `fieldErrors` — never leaking stack traces or SQL statements.

---

## Measured Timings & Timing Budgets

| Metric | Configured Budget | Measurement Source |
| :--- | :--- | :--- |
| `seedMs` (55,000 rows, batch 1,000, 55 flush/clear cycles) | `<= 15,000 ms` | `System.nanoTime()` inside `AttendanceBatchService.seedDataset` and asserted in `AttendanceJpaRepositoryTest.batchSeeds55kRecordsWithinTimingBudgets` |
| `queryMs` (`searchRecords` + `averageAttendanceByDepartment`) | `<= 300 ms` | `System.nanoTime()` inside `AttendanceBatchService.queryRecords` and asserted in `AttendanceJpaRepositoryTest.batchSeeds55kRecordsWithinTimingBudgets` |

> **Environment Note:** This authoring sandbox runs Node.js/Vite and does not have Java 21 or Maven installed, so live JVM/H2 timing assertions were not executed inside this container. Run `./run.sh --no-run` (or push to GitHub Actions via `.github/workflows/ci.yml`) to record verified JVM timings for your target hardware and database engine.

| Target Environment | `seedMs` (55k rows) | `queryMs` (filtered page + dept avg) | Status |
| :--- | :--- | :--- | :--- |
| Local H2 (PostgreSQL mode) | Measure via `./run.sh --no-run` | Measure via `./run.sh --no-run` | Pending local JVM run |
| GitHub Actions (`ubuntu-latest`, Temurin 21) | Asserted in `ci.yml` (`<= 15,000 ms`) | Asserted in `ci.yml` (`<= 300 ms`) | Pending first push |
| PostgreSQL 16 (`reWriteBatchedInserts=true`) | Measure with `postgres` profile | Measure with `postgres` profile | Pending DB connection |

---

## Security Check

| Control | Implementation |
| :--- | :--- |
| **Parameterized JPQL** | All repository queries use named bind parameters (`@Param`); zero string concatenation into JPQL or SQL. |
| **LIKE Wildcard Escaping** | `escapeLikeWildcards` escapes `\`, `%`, and `_` with `ESCAPE '\'` so user input cannot trigger full-table wildcard scans. |
| **Control-Character Stripping** | `[\p{Cc}\p{Cf}]` removes null bytes, CR/LF injection sequences, tabs, and BiDi overrides before query execution. |
| **Allow-List Normalization** | `department`, `status`, `sortBy`, and `direction` must match `attendance.portal.*` allow-lists; arbitrary property names in `Sort.by(...)` are rejected with HTTP 400. |
| **Pagination & Query Bounds** | `max-query-length` (`80`), `max-page-size` (`100`), and `max-page-index` (`10,000`) prevent unbounded memory and offset-scan DoS. |
| **No Hardcoded Secrets** | `application-postgres.yml` requires `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` from the environment with no embedded credentials. `application.yml` defaults only to an ephemeral in-memory H2 database. |
| **Non-Leaking Errors** | `server.error.include-message: never`, `include-stacktrace: never`, and `ApiExceptionHandler` sanitize all exception payloads. |

---

## Trade-Offs Report

1. **`SEQUENCE` (allocationSize=1000) vs `IDENTITY`**
   - *Chosen:* `SEQUENCE` with `allocationSize = 1000`.
   - *Why:* Allows Hibernate to group inserts into JDBC batches (`55` round-trips vs `55,000`).
   - *Trade-off:* Sequence values can have gaps after rollbacks or restarts; acceptable for surrogate primary keys where `studentCode` is the business identifier.

2. **Offset Pagination (`PageRequest`) vs Keyset/Cursor Pagination**
   - *Chosen:* Offset pagination clamped to `max-page-size: 100` and `max-page-index: 10000`.
   - *Why:* Fits standard UI page numbers and arbitrary column sorting (`studentCode`, `attendancePercent`, `recordedDate`).
   - *Trade-off:* Deep offsets (`page > 500`) scan and discard preceding rows; for infinite-scroll or exports beyond 100k rows, migrate to keyset pagination on `(sortKey, id)`.

3. **Batch Size = 1,000 with Explicit `flush()` / `clear()`**
   - *Chosen:* `batch-size: 1000`.
   - *Why:* Balances JDBC round-trip overhead against persistence-context heap usage and dirty-checking cost.
   - *Trade-off:* Very large batches (`> 5,000`) increase GC pressure and rollback log size; very small batches (`< 100`) increase network latency.

4. **Embedded H2 (PostgreSQL Mode) Default vs Dedicated PostgreSQL**
   - *Chosen:* H2 default for zero-config CI/local tests; `postgres` profile with `reWriteBatchedInserts=true` for production.
   - *Why:* Guarantees deterministic push-time CI verification without external database containers.
   - *Trade-off:* H2 query plans and locking behavior differ from PostgreSQL; always run final load benchmarks against real PostgreSQL with `ddl-auto: validate` and Flyway/Liquibase migrations.

5. **Composite Index Overhead vs Read Speed**
   - *Chosen:* Two composite indexes plus two single-column indexes covering filter, sort, and aggregate paths.
   - *Why:* Accelerates department/status filtering and percentage aggregates across 55,000+ rows.
   - *Trade-off:* Additional B-tree maintenance slightly slows bulk inserts during seeding; write amplification remains low inside the 15-second budget.

---

## Project Structure

```text
.
├── .github/workflows/ci.yml
├── pom.xml
├── run.sh
├── README.md
└── src
    ├── main
    │   ├── java/com/portal/attendance
    │   │   ├── AttendancePortalApplication.java
    │   │   ├── config/AttendancePortalProperties.java
    │   │   ├── controller/AttendanceJpaController.java
    │   │   ├── domain
    │   │   │   ├── AttendanceRecord.java
    │   │   │   └── AttendanceStatus.java
    │   │   ├── dto
    │   │   │   ├── ApiErrorResponse.java
    │   │   │   ├── AttendancePageResponse.java
    │   │   │   ├── AttendanceRecordDto.java
    │   │   │   ├── DepartmentAttendanceAverage.java
    │   │   │   ├── SeedRequest.java
    │   │   │   └── SeedResponse.java
    │   │   ├── exception/ApiExceptionHandler.java
    │   │   ├── repository/AttendanceRecordRepository.java
    │   │   └── service/AttendanceBatchService.java
    │   └── resources
    │       ├── application.yml
    │       └── application-postgres.yml
    └── test
        ├── java/com/portal/attendance/AttendanceJpaRepositoryTest.java
        └── resources/application-test.yml
```
