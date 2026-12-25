package com.portal.attendance.repository;

import com.portal.attendance.domain.AttendanceRecord;
import com.portal.attendance.domain.AttendanceStatus;
import com.portal.attendance.dto.DepartmentAttendanceAverage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA repository using strictly parameterized JPQL queries.
 * Wildcard characters in {@code :searchPattern} are escaped by the service layer.
 */
public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, Long> {

    Optional<AttendanceRecord> findByStudentCode(String studentCode);

    @Query(
            value = """
                    SELECT r
                    FROM AttendanceRecord r
                    WHERE (:department IS NULL OR r.department = :department)
                      AND (:status IS NULL OR r.status = :status)
                      AND (
                            :searchPattern IS NULL
                            OR LOWER(r.studentCode) LIKE :searchPattern ESCAPE '\\'
                            OR LOWER(r.studentName) LIKE :searchPattern ESCAPE '\\'
                          )
                    """,
            countQuery = """
                    SELECT COUNT(r)
                    FROM AttendanceRecord r
                    WHERE (:department IS NULL OR r.department = :department)
                      AND (:status IS NULL OR r.status = :status)
                      AND (
                            :searchPattern IS NULL
                            OR LOWER(r.studentCode) LIKE :searchPattern ESCAPE '\\'
                            OR LOWER(r.studentName) LIKE :searchPattern ESCAPE '\\'
                          )
                    """
    )
    Page<AttendanceRecord> searchRecords(
            @Param("department") String department,
            @Param("status") AttendanceStatus status,
            @Param("searchPattern") String searchPattern,
            Pageable pageable
    );

    @Query("""
            SELECT new com.portal.attendance.dto.DepartmentAttendanceAverage(
                r.department,
                ROUND(AVG(r.attendancePercent), 2),
                COUNT(r),
                SUM(CASE WHEN r.attendancePercent < 75.00 THEN 1L ELSE 0L END)
            )
            FROM AttendanceRecord r
            WHERE (:status IS NULL OR r.status = :status)
            GROUP BY r.department
            ORDER BY AVG(r.attendancePercent) DESC
            """)
    List<DepartmentAttendanceAverage> averageAttendanceByDepartment(
            @Param("status") AttendanceStatus status
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM AttendanceRecord")
    int deleteAllRecordsBulk();
}
