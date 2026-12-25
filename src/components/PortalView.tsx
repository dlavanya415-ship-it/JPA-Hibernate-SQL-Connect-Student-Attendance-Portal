import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Database,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  type ApiErrorResponse,
  type AttendancePageResponse,
  InMemoryAttendanceEngine,
  isApiError,
  PORTAL_CONFIG,
  type SeedResponse,
  formatDepartmentLabel,
} from '../lib/attendanceEngine';

interface PortalViewProps {
  onOpenSourceFile: (path: string) => void;
}

const STATUS_TEXT_STYLES: Record<string, string> = {
  PRESENT: 'text-emerald-700 font-medium',
  LATE: 'text-amber-700 font-medium',
  ABSENT: 'text-rose-700 font-medium',
  EXCUSED: 'text-slate-600 font-medium',
};

export function PortalView({ onOpenSourceFile }: PortalViewProps) {
  const engineRef = useRef<InMemoryAttendanceEngine>(new InMemoryAttendanceEngine());

  const [datasetSize, setDatasetSize] = useState<number>(PORTAL_CONFIG.datasetSize);
  const [seedInfo, setSeedInfo] = useState<SeedResponse | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [rawQuery, setRawQuery] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [sortBy, setSortBy] = useState<string>('studentCode');
  const [direction, setDirection] = useState<'ASC' | 'DESC'>('ASC');
  const [page, setPage] = useState(0);
  const [pageSizeInput, setPageSizeInput] = useState(String(PORTAL_CONFIG.defaultPageSize));

  const [pageResponse, setPageResponse] = useState<AttendancePageResponse | null>(null);
  const [errorResponse, setErrorResponse] = useState<ApiErrorResponse | null>(null);
  const [lastPayloadKind, setLastPayloadKind] = useState<'query' | 'seed' | 'error'>('query');
  const [showInspector, setShowInspector] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const runQuery = useCallback(
    (overrides?: {
      query?: string;
      department?: string;
      status?: string;
      sortBy?: string;
      direction?: 'ASC' | 'DESC';
      page?: number;
      size?: number;
    }) => {
      const parsedSize = Number.parseInt(pageSizeInput, 10);
      const effectiveSize =
        overrides?.size ?? (Number.isFinite(parsedSize) ? parsedSize : PORTAL_CONFIG.defaultPageSize);

      const res = engineRef.current.query({
        query: overrides?.query ?? rawQuery,
        department: overrides?.department ?? department,
        status: overrides?.status ?? status,
        sortBy: overrides?.sortBy ?? sortBy,
        direction: overrides?.direction ?? direction,
        page: overrides?.page ?? page,
        size: effectiveSize,
      });

      if (isApiError(res)) {
        setErrorResponse(res);
        setLastPayloadKind('error');
      } else {
        setErrorResponse(null);
        setPageResponse(res);
        setLastPayloadKind('query');
      }
    },
    [rawQuery, department, status, sortBy, direction, page, pageSizeInput]
  );

  const handleSeed = useCallback(
    (targetSize: number) => {
      setSeeding(true);
      setErrorResponse(null);
      window.setTimeout(() => {
        const res = engineRef.current.seed(targetSize, true, PORTAL_CONFIG.batchSize);
        if (isApiError(res)) {
          setErrorResponse(res);
          setLastPayloadKind('error');
        } else {
          setSeedInfo(res);
          setPage(0);
          setLastPayloadKind('seed');
          const queryRes = engineRef.current.query({
            query: rawQuery,
            department,
            status,
            sortBy,
            direction,
            page: 0,
            size: Number.parseInt(pageSizeInput, 10) || PORTAL_CONFIG.defaultPageSize,
          });
          if (!isApiError(queryRes)) {
            setPageResponse(queryRes);
          }
        }
        setSeeding(false);
      }, 20);
    },
    [rawQuery, department, status, sortBy, direction, pageSizeInput]
  );

  // Initial seed of 55,000 deterministic records on first mount
  useEffect(() => {
    const res = engineRef.current.seed(PORTAL_CONFIG.datasetSize, true, PORTAL_CONFIG.batchSize);
    if (!isApiError(res)) {
      setSeedInfo(res);
      const q = engineRef.current.query({
        page: 0,
        size: PORTAL_CONFIG.defaultPageSize,
        sortBy: 'studentCode',
        direction: 'ASC',
      });
      if (!isApiError(q)) {
        setPageResponse(q);
      }
    }
  }, []);

  // Re-run query when filter/sort/page controls change after initial seed
  useEffect(() => {
    if (!seedInfo) return;
    runQuery();
  }, [rawQuery, department, status, sortBy, direction, page, pageSizeInput, seedInfo, runQuery]);

  const handleSortHeader = (field: string) => {
    if (sortBy === field) {
      setDirection((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'));
    } else {
      setSortBy(field);
      setDirection('ASC');
    }
    setPage(0);
  };

  const handleSimulateValidationError = () => {
    const res = engineRef.current.query({
      department: 'ASTROLOGY',
      page: 0,
      size: 25,
    });
    if (isApiError(res)) {
      setErrorResponse(res);
      setLastPayloadKind('error');
      setShowInspector(true);
    }
  };

  const handleSimulateClamping = () => {
    setPageSizeInput('250');
    setPage(0);
    setShowInspector(true);
  };

  const handleResetFilters = () => {
    setRawQuery('');
    setDepartment('ALL');
    setStatus('ALL');
    setSortBy('studentCode');
    setDirection('ASC');
    setPage(0);
    setPageSizeInput(String(PORTAL_CONFIG.defaultPageSize));
    setErrorResponse(null);
    setLastPayloadKind('query');
  };

  const overallAverage = useMemo(() => {
    const avgs = pageResponse?.departmentAverages ?? seedInfo?.departmentAverages ?? [];
    if (avgs.length === 0) return 0;
    let totalWeighted = 0;
    let totalCount = 0;
    for (const a of avgs) {
      totalWeighted += a.averageAttendancePercent * a.totalStudents;
      totalCount += a.totalStudents;
    }
    return totalCount > 0 ? Math.round((totalWeighted / totalCount) * 100) / 100 : 0;
  }, [pageResponse, seedInfo]);

  const activeJsonPayload = useMemo(() => {
    if (lastPayloadKind === 'error' && errorResponse) return errorResponse;
    if (lastPayloadKind === 'seed' && seedInfo) return seedInfo;
    if (pageResponse) {
      return {
        ...pageResponse,
        items: pageResponse.items.slice(0, 3),
        note:
          pageResponse.items.length > 3
            ? `Showing first 3 of ${pageResponse.items.length} records in this preview`
            : undefined,
      };
    }
    return null;
  }, [lastPayloadKind, errorResponse, seedInfo, pageResponse]);

  const handleCopyJson = async () => {
    if (!activeJsonPayload) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(activeJsonPayload, null, 2));
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      // Clipboard may be restricted in headless contexts
    }
  };

  const totalPages = pageResponse?.totalPages ?? 0;

  return (
    <div className="space-y-8">
      {/* Header & Seed Controls */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            Interactive In-Browser Preview · Java 21 · Spring Boot 3.4 · Hibernate 6
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Student Attendance Portal
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Exercises the exact 55,000-record dataset generator, control-character sanitization,
            allow-list normalization, pagination clamping, and structured validation responses
            implemented in{' '}
            <button
              type="button"
              onClick={() =>
                onOpenSourceFile(
                  'src/main/java/com/portal/attendance/service/AttendanceBatchService.java'
                )
              }
              className="font-mono text-xs text-blue-700 underline underline-offset-2 hover:text-blue-800 cursor-pointer"
            >
              AttendanceBatchService.java
            </button>
            . Browser timings illustrate client-side execution; run{' '}
            <span className="font-mono text-xs text-slate-800">./run.sh</span> locally for real
            JVM/SQL measurements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span className="whitespace-nowrap">Dataset</span>
            <select
              value={datasetSize}
              onChange={(e) => setDatasetSize(Number(e.target.value))}
              className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value={10000}>10,000 rows</option>
              <option value={55000}>55,000 rows</option>
            </select>
          </label>

          <button
            type="button"
            disabled={seeding}
            onClick={() => handleSeed(datasetSize)}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-blue-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${seeding ? 'animate-spin' : ''}`} />
            {seeding ? 'Seeding...' : 'Seed Dataset'}
          </button>

          <button
            type="button"
            onClick={handleSimulateValidationError}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            Test 400 Error
          </button>
        </div>
      </div>

      {/* 4-column Hairline KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Seeded Records</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {seedInfo ? seedInfo.totalRecordsInDatabase.toLocaleString() : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {seedInfo ? `${seedInfo.flushCycles} flush/clear cycles · batch ${seedInfo.batchSize.toLocaleString()}` : 'Initializing'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Preview Seed Time</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {seedInfo ? `${seedInfo.seedMs.toFixed(1)} ms` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            JVM budget ≤ {PORTAL_CONFIG.seedBudgetMs.toLocaleString()} ms
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Preview Query Time</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {pageResponse ? `${pageResponse.queryMs.toFixed(1)} ms` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            JVM budget ≤ {PORTAL_CONFIG.queryBudgetMs.toLocaleString()} ms
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Average Attendance</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {pageResponse ? `${overallAverage.toFixed(2)}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {pageResponse ? `${pageResponse.totalElements.toLocaleString()} matching rows` : 'Calculating'}
          </div>
        </div>
      </section>

      {/* Structured Error Banner (ApiExceptionHandler) */}
      {errorResponse && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-rose-200 bg-rose-50/70 p-4 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-rose-700 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-rose-900">
                HTTP {errorResponse.status} {errorResponse.error} · {errorResponse.path}
              </div>
              <div className="text-xs text-rose-800">{errorResponse.message}</div>
              {Object.keys(errorResponse.fieldErrors).length > 0 && (
                <div className="text-xs font-mono text-rose-800">
                  {Object.entries(errorResponse.fieldErrors)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(' · ')}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorResponse(null);
              setLastPayloadKind('query');
            }}
            className="text-xs font-medium text-rose-800 underline underline-offset-2 hover:text-rose-950 shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Department Averages Projection */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Average Attendance by Department
            </h2>
            <p className="text-xs text-slate-500">
              Mirrors JPQL constructor projection{' '}
              <span className="font-mono text-slate-700">averageAttendanceByDepartment</span>
              {status !== 'ALL' ? ` filtered by ${status}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenSourceFile(
                'src/main/java/com/portal/attendance/repository/AttendanceRecordRepository.java'
              )
            }
            className="text-xs font-medium text-blue-700 hover:text-blue-800 underline underline-offset-2 cursor-pointer self-start sm:self-auto"
          >
            View JPQL Query
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {(pageResponse?.departmentAverages ?? []).map((dept) => {
            const isSelected = department === dept.department;
            const widthPct = Math.max(0, Math.min(100, dept.averageAttendancePercent));
            return (
              <button
                key={dept.department}
                type="button"
                onClick={() => {
                  setDepartment(isSelected ? 'ALL' : dept.department);
                  setPage(0);
                }}
                className={`group grid grid-cols-12 items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors cursor-pointer ${
                  isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="col-span-4 sm:col-span-3 truncate text-xs font-medium text-slate-800">
                  {formatDepartmentLabel(dept.department)}
                </div>
                <div className="col-span-5 sm:col-span-6 h-2.5 rounded-sm bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-sm transition-all duration-200 ${
                      isSelected ? 'bg-blue-700' : 'bg-slate-700 group-hover:bg-blue-600'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div className="col-span-3 flex items-center justify-end gap-3 font-mono text-xs tabular-nums">
                  <span className="font-semibold text-slate-900">
                    {dept.averageAttendancePercent.toFixed(2)}%
                  </span>
                  <span className="hidden sm:inline text-slate-500">
                    {dept.totalStudents.toLocaleString()} rows
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Query Toolbar & Data Grid */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={rawQuery}
                onChange={(e) => {
                  setRawQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Search studentCode or name (max 80 chars)"
                aria-label="Search student records"
                className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setPage(0);
                }}
                aria-label="Filter by department"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="ALL">All Departments</option>
                {PORTAL_CONFIG.allowedDepartments.map((d) => (
                  <option key={d} value={d}>
                    {formatDepartmentLabel(d)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
                aria-label="Filter by status"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="ALL">All Statuses</option>
                {PORTAL_CONFIG.allowedStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="flex h-9 items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-600">
                <span className="whitespace-nowrap">Size</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={pageSizeInput}
                  onChange={(e) => {
                    setPageSizeInput(e.target.value);
                    setPage(0);
                  }}
                  aria-label="Page size"
                  className="w-14 text-right font-mono text-xs text-slate-900 focus:outline-none tabular-nums"
                />
              </label>
            </div>

            <div className="md:col-span-1 flex justify-end">
              <button
                type="button"
                onClick={handleResetFilters}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                Normalized query:{' '}
                <span className="font-mono text-slate-700">
                  {pageResponse?.normalizedQuery ?? 'null'}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Effective page size:{' '}
                <span className="font-mono text-slate-700 tabular-nums">
                  {pageResponse?.size ?? PORTAL_CONFIG.defaultPageSize}
                </span>
                {pageResponse?.sizeClamped ? ' (clamped to max 100)' : ''}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleSimulateClamping}
                className="text-xs text-slate-600 underline underline-offset-2 hover:text-slate-900 cursor-pointer"
              >
                Test size=250 clamping
              </button>
              <button
                type="button"
                onClick={() => setShowInspector((prev) => !prev)}
                className="text-xs font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 cursor-pointer"
              >
                {showInspector ? 'Hide JSON Response' : 'Inspect JSON Response'}
              </button>
            </div>
          </div>
        </div>

        {/* Optional API JSON Inspector */}
        {showInspector && activeJsonPayload && (
          <div className="border-b border-slate-200 bg-slate-950 text-slate-100 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-slate-300">
                {lastPayloadKind === 'error'
                  ? 'GET /api/v1/jpa/attendance?department=ASTROLOGY → 400 Bad Request'
                  : lastPayloadKind === 'seed'
                    ? 'POST /api/v1/jpa/attendance/seed → 201 Created'
                    : `GET /api/v1/jpa/attendance?page=${pageResponse?.page ?? 0}&size=${pageResponse?.size ?? 25} → 200 OK`}
              </span>
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                {copiedPayload ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedPayload ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="max-h-64 overflow-auto text-xs leading-relaxed font-mono text-slate-200">
              {JSON.stringify(activeJsonPayload, null, 2)}
            </pre>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                {[
                  { key: 'studentCode', label: 'Student Code', align: 'left' },
                  { key: 'studentName', label: 'Student Name', align: 'left' },
                  { key: 'department', label: 'Department', align: 'left' },
                  { key: 'semester', label: 'Sem', align: 'right' },
                  { key: 'attendancePercent', label: 'Attendance', align: 'right' },
                  { key: 'status', label: 'Status', align: 'left', nosort: true },
                  { key: 'recordedDate', label: 'Recorded Date', align: 'right' },
                ].map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 py-2.5 whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.nosort ? (
                      col.label
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSortHeader(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.label}</span>
                        {sortBy === col.key &&
                          (direction === 'ASC' ? (
                            <ArrowUp className="h-3 w-3 text-blue-700" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-blue-700" />
                          ))}
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pageResponse && pageResponse.items.length > 0 ? (
                pageResponse.items.map((row) => (
                  <tr key={row.id} className="h-10 hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 font-mono text-slate-800 whitespace-nowrap tabular-nums">
                      {row.studentCode}
                    </td>
                    <td className="px-4 font-medium text-slate-900 whitespace-nowrap">
                      {row.studentName}
                    </td>
                    <td className="px-4 text-slate-600 whitespace-nowrap">
                      {formatDepartmentLabel(row.department)}
                    </td>
                    <td className="px-4 text-right font-mono text-slate-700 tabular-nums">
                      {row.semester}
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {row.attendancePercent.toFixed(2)}%
                      </span>
                      <span className="ml-2 text-slate-400">
                        {row.sessionsAttended}/{row.sessionsTotal}
                      </span>
                    </td>
                    <td className={`px-4 whitespace-nowrap ${STATUS_TEXT_STYLES[row.status]}`}>
                      {row.status}
                    </td>
                    <td className="px-4 text-right font-mono text-slate-600 whitespace-nowrap tabular-nums">
                      {row.recordedDate}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 text-slate-500">
                      <Database className="h-5 w-5 text-slate-400" />
                      <div className="text-sm font-medium text-slate-800">
                        No matching attendance records
                      </div>
                      <p className="text-xs">
                        Adjust your search query, department, or status filter — or reset filters to
                        view all seeded records.
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-2 h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-600">
          <div className="tabular-nums">
            {pageResponse && pageResponse.totalElements > 0
              ? `Showing ${(pageResponse.page * pageResponse.size + 1).toLocaleString()}–${Math.min(
                  (pageResponse.page + 1) * pageResponse.size,
                  pageResponse.totalElements
                ).toLocaleString()} of ${pageResponse.totalElements.toLocaleString()} records`
              : '0 records'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="px-2 font-mono tabular-nums text-slate-700">
              Page {totalPages > 0 ? page + 1 : 0} / {totalPages.toLocaleString()}
            </span>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
