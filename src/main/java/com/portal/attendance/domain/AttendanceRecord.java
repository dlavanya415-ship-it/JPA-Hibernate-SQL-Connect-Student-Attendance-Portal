package com.portal.attendance.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * JPA entity representing a student attendance record.
 * <p>
 * Uses a pooled {@code SEQUENCE} generator ({@code allocationSize = 1000}) so
 * Hibernate JDBC insert batching stays active (unlike {@code IDENTITY}, which
 * disables batch inserts in Hibernate).
 */
@Entity
@Table(
        name = "attendance_records",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_attendance_student_code", columnNames = "student_code")
        },
        indexes = {
                @Index(name = "idx_attendance_dept_status_date", columnList = "department, status, recorded_date"),
                @Index(name = "idx_attendance_dept_pct", columnList = "department, attendance_percent"),
                @Index(name = "idx_attendance_recorded_date", columnList = "recorded_date"),
                @Index(name = "idx_attendance_student_name", columnList = "student_name")
        }
)
public class AttendanceRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "attendance_seq_gen")
    @SequenceGenerator(
            name = "attendance_seq_gen",
            sequenceName = "attendance_record_seq",
            allocationSize = 1000
    )
    private Long id;

    @Column(name = "student_code", nullable = false, length = 32)
    private String studentCode;

    @Column(name = "student_name", nullable = false, length = 120)
    private String studentName;

    @Column(name = "department", nullable = false, length = 40)
    private String department;

    @Column(name = "semester", nullable = false)
    private int semester;

    @Column(name = "sessions_attended", nullable = false)
    private int sessionsAttended;

    @Column(name = "sessions_total", nullable = false)
    private int sessionsTotal;

    @Column(name = "attendance_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal attendancePercent;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 16)
    private AttendanceStatus status;

    @Column(name = "recorded_date", nullable = false)
    private LocalDate recordedDate;

    protected AttendanceRecord() {
        // Required by JPA
    }

    public AttendanceRecord(
            String studentCode,
            String studentName,
            String department,
            int semester,
            int sessionsAttended,
            int sessionsTotal,
            BigDecimal attendancePercent,
            AttendanceStatus status,
            LocalDate recordedDate
    ) {
        this.studentCode = studentCode;
        this.studentName = studentName;
        this.department = department;
        this.semester = semester;
        this.sessionsAttended = sessionsAttended;
        this.sessionsTotal = sessionsTotal;
        this.attendancePercent = attendancePercent;
        this.status = status;
        this.recordedDate = recordedDate;
    }

    public Long getId() {
        return id;
    }

    public String getStudentCode() {
        return studentCode;
    }

    public String getStudentName() {
        return studentName;
    }

    public String getDepartment() {
        return department;
    }

    public int getSemester() {
        return semester;
    }

    public int getSessionsAttended() {
        return sessionsAttended;
    }

    public int getSessionsTotal() {
        return sessionsTotal;
    }

    public BigDecimal getAttendancePercent() {
        return attendancePercent;
    }

    public AttendanceStatus getStatus() {
        return status;
    }

    public LocalDate getRecordedDate() {
        return recordedDate;
    }
}
