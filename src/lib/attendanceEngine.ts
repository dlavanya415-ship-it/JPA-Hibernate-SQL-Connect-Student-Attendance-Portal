export type AttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';

export interface AttendanceRecord {
  id: number;
  studentCode: string;
  studentName: string;
  department: string;
  semester: number;
  sessionsAttended: number;
  sessionsTotal: number;
  attendancePercent: number;
  status: AttendanceStatus;
  recordedDate: string;
}

export interface DepartmentAttendanceAverage {
  department: string;
  averageAttendancePercent: number;
  totalStudents: number;
  belowThresholdCount: number;
}

export interface SeedResponse {
  recordsSeeded: number;
  totalRecordsInDatabase: number;
  batchSize: number;
  flushCycles: number;
  seedMs: number;
  seedBudgetMs: number;
  withinSeedBudget: boolean;
  departmentAverages: DepartmentAttendanceAverage[];
}

export interface AttendancePageResponse {
  items: AttendanceRecord[];
  page: number;
  size: number;
  pageClamped: boolean;
  sizeClamped: boolean;
  totalElements: number;
  totalPages: number;
  normalizedQuery: string | null;
  normalizedDepartment: string | null;
  normalizedStatus: AttendanceStatus | null;
  sortBy: string;
  direction: 'ASC' | 'DESC';
  queryMs: number;
  queryBudgetMs: number;
  withinQueryBudget: boolean;
  departmentAverages: DepartmentAttendanceAverage[];
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  fieldErrors: Record<string, string>;
}

export const PORTAL_CONFIG = {
  datasetSize: 55_000,
  batchSize: 1_000,
  defaultPageSize: 25,
  maxPageSize: 100,
  maxPageIndex: 10_000,
  maxQueryLength: 80,
  seedBudgetMs: 15_000,
  queryBudgetMs: 300,
  allowedDepartments: [
    'COMPUTER_SCIENCE',
    'ELECTRONICS',
    'MECHANICAL',
    'CIVIL',
    'BIOTECHNOLOGY',
    'MATHEMATICS',
    'DATA_SCIENCE',
  ] as const,
  allowedStatuses: ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const,
  allowedSortFields: [
    'studentCode',
    'studentName',
    'department',
    'semester',
    'attendancePercent',
    'recordedDate',
  ] as const,
};

const FIRST_NAMES = [
  'Aarav', 'Ananya', 'Rohan', 'Priya', 'Vikram', 'Sneha',
  'Karthik', 'Divya', 'Arjun', 'Meera', 'Nikhil', 'Kavya',
  'Elena', 'Marcus', 'Hannah', 'David', 'Liam', 'Sophia',
  'Noah', 'Maya', 'Zara', 'Omar', 'Chloe', 'Daniel',
];

const LAST_NAMES = [
  'Sharma', 'Patel', 'Reddy', 'Nair', 'Iyer', 'Verma',
  'Kulkarni', 'Desai', 'Menon', 'Rao', 'Gupta', 'Bhat',
  'Collins', 'Bennett', 'Nguyen', 'Martinez', 'Kim', 'Haddad',
  'Novak', 'Lindqvist', 'Brooks', 'Sato', 'Foster', 'Alvarez',
];

// Mirrors Pattern.compile("[\\p{Cc}\\p{Cf}]") from AttendanceBatchService.java
const CONTROL_AND_FORMAT_CHARS = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;
const COLLAPSE_WHITESPACE = /\s+/g;

const BASE_UTC_MS = Date.UTC(2026, 0, 5);

export function sanitizeQuery(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const stripped = raw.replace(CONTROL_AND_FORMAT_CHARS, '');
  const collapsed = stripped.replace(COLLAPSE_WHITESPACE, ' ').trim();
  if (!collapsed) return null;
  if (collapsed.length > PORTAL_CONFIG.maxQueryLength) {
    return collapsed.slice(0, PORTAL_CONFIG.maxQueryLength).trim();
  }
  return collapsed;
}

export function normalizeDepartment(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const cleaned = raw.replace(CONTROL_AND_FORMAT_CHARS, '').trim();
  if (!cleaned || cleaned.toUpperCase() === 'ALL') return null;
  const normalized = cleaned.toUpperCase().replace(/[-\s]/g, '_');
  if (!(PORTAL_CONFIG.allowedDepartments as readonly string[]).includes(normalized)) {
    throw new Error(
      `Unsupported department '${normalized}'. Allowed: [${PORTAL_CONFIG.allowedDepartments.join(', ')}]`
    );
  }
  return normalized;
}

export function normalizeStatus(raw: string | null | undefined): AttendanceStatus | null {
  if (raw == null) return null;
  const cleaned = raw.replace(CONTROL_AND_FORMAT_CHARS, '').trim();
  if (!cleaned || cleaned.toUpperCase() === 'ALL') return null;
  const normalized = cleaned.toUpperCase();
  if (!(PORTAL_CONFIG.allowedStatuses as readonly string[]).includes(normalized)) {
    throw new Error(
      `Unsupported status '${normalized}'. Allowed: [${PORTAL_CONFIG.allowedStatuses.join(', ')}]`
    );
  }
  return normalized as AttendanceStatus;
}

export function normalizeSortField(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) return 'studentCode';
  const cleaned = raw.replace(CONTROL_AND_FORMAT_CHARS, '').trim();
  if (!(PORTAL_CONFIG.allowedSortFields as readonly string[]).includes(cleaned)) {
    throw new Error(
      `Unsupported sortBy field '${cleaned}'. Allowed: [${PORTAL_CONFIG.allowedSortFields.join(', ')}]`
    );
  }
  return cleaned;
}

export function normalizeDirection(raw: string | null | undefined): 'ASC' | 'DESC' {
  if (!raw || !raw.trim()) return 'ASC';
  const normalized = raw.replace(CONTROL_AND_FORMAT_CHARS, '').trim().toUpperCase();
  if (normalized !== 'ASC' && normalized !== 'DESC') {
    throw new Error('direction must be ASC or DESC');
  }
  return normalized;
}

function formatDate(dayOffset: number): string {
  const date = new Date(BASE_UTC_MS + dayOffset * 86_400_000);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatDepartmentLabel(dept: string): string {
  return dept
    .split('_')
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ');
}

export function buildRecord(index: number): AttendanceRecord {
  const departments = PORTAL_CONFIG.allowedDepartments;
  const statuses = PORTAL_CONFIG.allowedStatuses;

  const studentCode = `STU-${String(index).padStart(6, '0')}`;
  const firstName = FIRST_NAMES[(index * 7) % FIRST_NAMES.length];
  const lastName = LAST_NAMES[(index * 13 + Math.floor(index / 24)) % LAST_NAMES.length];
  const deptIdx = index % departments.length;
  const department = departments[deptIdx];
  const semester = (index % 8) + 1;
  const sessionsTotal = 60 + (index % 31);

  const seedHash = (Math.imul(index, 1103515245) + 12345) & 0x7fffffff;
  const deptBias = deptIdx % 3 === 0 ? 4 : deptIdx % 3 === 1 ? 0 : -5;
  const rawPct = 58 + (seedHash % 41) + deptBias;
  const clampedPct = Math.max(42, Math.min(100, rawPct));
  const sessionsAttended = Math.round((clampedPct / 100) * sessionsTotal);
  const attendancePercent = round2((sessionsAttended * 100) / sessionsTotal);

  let status: AttendanceStatus;
  if (attendancePercent >= 85) {
    status = statuses[seedHash % 10 < 8 ? 0 : 1];
  } else if (attendancePercent >= 72) {
    status = statuses[seedHash % 10 < 5 ? 0 : seedHash % 10 < 8 ? 1 : 3];
  } else {
    status = statuses[seedHash % 10 < 6 ? 2 : seedHash % 10 < 8 ? 1 : 3];
  }

  return {
    id: index,
    studentCode,
    studentName: `${firstName} ${lastName}`,
    department,
    semester,
    sessionsAttended,
    sessionsTotal,
    attendancePercent,
    status,
    recordedDate: formatDate(index % 180),
  };
}

function computeDepartmentAverages(
  records: AttendanceRecord[],
  statusFilter: AttendanceStatus | null
): DepartmentAttendanceAverage[] {
  const buckets = new Map<string, { sum: number; count: number; below: number }>();
  for (const dept of PORTAL_CONFIG.allowedDepartments) {
    buckets.set(dept, { sum: 0, count: 0, below: 0 });
  }

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (statusFilter && r.status !== statusFilter) continue;
    const b = buckets.get(r.department);
    if (!b) continue;
    b.sum += r.attendancePercent;
    b.count += 1;
    if (r.attendancePercent < 75) b.below += 1;
  }

  const results: DepartmentAttendanceAverage[] = [];
  buckets.forEach((b, dept) => {
    if (b.count > 0) {
      results.push({
        department: dept,
        averageAttendancePercent: round2(b.sum / b.count),
        totalStudents: b.count,
        belowThresholdCount: b.below,
      });
    }
  });

  results.sort((a, b) => b.averageAttendancePercent - a.averageAttendancePercent);
  return results;
}

export class InMemoryAttendanceEngine {
  private records: AttendanceRecord[] = [];
  private lastSeedMs = 0;

  get count(): number {
    return this.records.length;
  }

  get seedMs(): number {
    return this.lastSeedMs;
  }

  seed(
    recordCount: number = PORTAL_CONFIG.datasetSize,
    resetExisting = true,
    batchSize: number = PORTAL_CONFIG.batchSize
  ): SeedResponse | ApiErrorResponse {
    if (!Number.isInteger(recordCount) || recordCount < 1 || recordCount > 500_000) {
      return {
        timestamp: new Date().toISOString(),
        status: 400,
        error: 'Bad Request',
        message: 'Request body validation failed',
        path: '/api/v1/jpa/attendance/seed',
        fieldErrors: {
          recordCount: 'recordCount must be between 1 and 500000',
        },
      };
    }

    const start = performance.now();
    const startId = resetExisting ? 1 : this.records.length + 1;
    const nextRecords: AttendanceRecord[] = resetExisting ? new Array(recordCount) : [...this.records];

    let flushCycles = 0;
    for (let i = 0; i < recordCount; i++) {
      const rec = buildRecord(startId + i);
      if (resetExisting) {
        nextRecords[i] = rec;
      } else {
        nextRecords.push(rec);
      }
      if ((i + 1) % batchSize === 0) {
        flushCycles++;
      }
    }
    if (recordCount % batchSize !== 0) {
      flushCycles++;
    }

    this.records = nextRecords;
    const averages = computeDepartmentAverages(this.records, null);
    const seedMs = round2(performance.now() - start);
    this.lastSeedMs = seedMs;

    return {
      recordsSeeded: recordCount,
      totalRecordsInDatabase: this.records.length,
      batchSize,
      flushCycles,
      seedMs,
      seedBudgetMs: PORTAL_CONFIG.seedBudgetMs,
      withinSeedBudget: seedMs <= PORTAL_CONFIG.seedBudgetMs,
      departmentAverages: averages,
    };
  }

  query(params: {
    query?: string;
    department?: string;
    status?: string;
    page?: number;
    size?: number;
    sortBy?: string;
    direction?: string;
  }): AttendancePageResponse | ApiErrorResponse {
    if (params.query && params.query.length > 200) {
      return {
        timestamp: new Date().toISOString(),
        status: 400,
        error: 'Bad Request',
        message: 'Query parameter validation failed',
        path: '/api/v1/jpa/attendance',
        fieldErrors: { query: 'query must not exceed 200 raw characters' },
      };
    }

    if (params.page !== undefined && params.page < 0) {
      return {
        timestamp: new Date().toISOString(),
        status: 400,
        error: 'Bad Request',
        message: 'Query parameter validation failed',
        path: '/api/v1/jpa/attendance',
        fieldErrors: { page: 'page must be 0 or greater' },
      };
    }

    if (params.size !== undefined && params.size < 1) {
      return {
        timestamp: new Date().toISOString(),
        status: 400,
        error: 'Bad Request',
        message: 'Query parameter validation failed',
        path: '/api/v1/jpa/attendance',
        fieldErrors: { size: 'size must be at least 1' },
      };
    }

    let normalizedDepartment: string | null;
    let normalizedStatus: AttendanceStatus | null;
    let sortBy: string;
    let direction: 'ASC' | 'DESC';

    try {
      normalizedDepartment = normalizeDepartment(params.department);
      normalizedStatus = normalizeStatus(params.status);
      sortBy = normalizeSortField(params.sortBy);
      direction = normalizeDirection(params.direction);
    } catch (err) {
      return {
        timestamp: new Date().toISOString(),
        status: 400,
        error: 'Bad Request',
        message: err instanceof Error ? err.message : 'Invalid parameter',
        path: '/api/v1/jpa/attendance',
        fieldErrors: {},
      };
    }

    const normalizedQuery = sanitizeQuery(params.query);
    const needle = normalizedQuery ? normalizedQuery.toLowerCase() : null;

    const rawPage = params.page ?? 0;
    const rawSize = params.size ?? PORTAL_CONFIG.defaultPageSize;
    const clampedPage = Math.max(0, Math.min(rawPage, PORTAL_CONFIG.maxPageIndex));
    const clampedSize = Math.max(1, Math.min(rawSize, PORTAL_CONFIG.maxPageSize));

    const start = performance.now();

    const filtered: AttendanceRecord[] = [];
    for (let i = 0; i < this.records.length; i++) {
      const r = this.records[i];
      if (normalizedDepartment && r.department !== normalizedDepartment) continue;
      if (normalizedStatus && r.status !== normalizedStatus) continue;
      if (needle) {
        if (
          !r.studentCode.toLowerCase().includes(needle) &&
          !r.studentName.toLowerCase().includes(needle)
        ) {
          continue;
        }
      }
      filtered.push(r);
    }

    const dirMultiplier = direction === 'DESC' ? -1 : 1;
    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case 'studentName':
          cmp = a.studentName.localeCompare(b.studentName);
          break;
        case 'department':
          cmp = a.department.localeCompare(b.department);
          break;
        case 'semester':
          cmp = a.semester - b.semester;
          break;
        case 'attendancePercent':
          cmp = a.attendancePercent - b.attendancePercent;
          break;
        case 'recordedDate':
          cmp = a.recordedDate.localeCompare(b.recordedDate);
          break;
        case 'studentCode':
        default:
          cmp = a.studentCode.localeCompare(b.studentCode);
          break;
      }
      if (cmp !== 0) return cmp * dirMultiplier;
      return a.id - b.id;
    });

    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / clampedSize);
    const offset = clampedPage * clampedSize;
    const items = filtered.slice(offset, offset + clampedSize);
    const departmentAverages = computeDepartmentAverages(this.records, normalizedStatus);
    const queryMs = round2(performance.now() - start);

    return {
      items,
      page: clampedPage,
      size: clampedSize,
      pageClamped: clampedPage !== rawPage,
      sizeClamped: clampedSize !== rawSize,
      totalElements,
      totalPages,
      normalizedQuery,
      normalizedDepartment,
      normalizedStatus,
      sortBy,
      direction,
      queryMs,
      queryBudgetMs: PORTAL_CONFIG.queryBudgetMs,
      withinQueryBudget: queryMs <= PORTAL_CONFIG.queryBudgetMs,
      departmentAverages,
    };
  }
}

export function isApiError(value: unknown): value is ApiErrorResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'fieldErrors' in value &&
    'status' in value &&
    'error' in value
  );
}
