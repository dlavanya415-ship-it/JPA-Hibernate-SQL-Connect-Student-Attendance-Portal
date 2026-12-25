interface ArchitectureViewProps {
  onOpenSourceFile: (path: string) => void;
}

const CONFIG_ROWS = [
  { key: 'attendance.portal.dataset-size', value: '55,000', env: 'ATTENDANCE_DATASET_SIZE', purpose: 'Default number of rows seeded per batch run' },
  { key: 'attendance.portal.batch-size', value: '1,000', env: 'ATTENDANCE_BATCH_SIZE', purpose: 'Rows per flush() / clear() cycle' },
  { key: 'spring.jpa.properties.hibernate.jdbc.batch_size', value: '1,000', env: 'HIBERNATE_BATCH_SIZE', purpose: 'JDBC multi-row insert batch ceiling' },
  { key: 'attendance.portal.default-page-size', value: '25', env: 'ATTENDANCE_DEFAULT_PAGE_SIZE', purpose: 'Fallback size when query omits size' },
  { key: 'attendance.portal.max-page-size', value: '100', env: 'ATTENDANCE_MAX_PAGE_SIZE', purpose: 'Upper clamp bound for pagination size' },
  { key: 'attendance.portal.max-page-index', value: '10,000', env: 'ATTENDANCE_MAX_PAGE_INDEX', purpose: 'Upper clamp bound for page offset' },
  { key: 'attendance.portal.max-query-length', value: '80', env: 'ATTENDANCE_MAX_QUERY_LENGTH', purpose: 'Maximum sanitized search string length' },
  { key: 'attendance.portal.seed-budget-ms', value: '15,000 ms', env: 'ATTENDANCE_SEED_BUDGET_MS', purpose: 'Target wall-clock budget for 55k seed' },
  { key: 'attendance.portal.query-budget-ms', value: '300 ms', env: 'ATTENDANCE_QUERY_BUDGET_MS', purpose: 'Target budget for filtered page + dept avg' },
];

const INDEX_ROWS = [
  { name: 'uk_attendance_student_code', type: 'Unique Constraint', columns: 'student_code', benefit: 'Enforces business uniqueness across 55k+ rows and accelerates code lookups' },
  { name: 'idx_attendance_dept_status_date', type: 'Composite Index', columns: 'department, status, recorded_date', benefit: 'Covers primary dashboard filter and date sorting path' },
  { name: 'idx_attendance_dept_pct', type: 'Composite Index', columns: 'department, attendance_percent', benefit: 'Supports department aggregation and threshold comparisons' },
  { name: 'idx_attendance_recorded_date', type: 'Column Index', columns: 'recorded_date', benefit: 'Speeds chronological sorting and date-range scans' },
  { name: 'idx_attendance_student_name', type: 'Column Index', columns: 'student_name', benefit: 'Indexes student name lookups and ascending/descending sort' },
];

const ENDPOINTS = [
  {
    method: 'POST',
    path: '/api/v1/jpa/attendance/seed',
    status: '201 Created / 400 Bad Request',
    summary: 'Batch-seeds deterministic AttendanceRecord rows (defaults to 55,000) in 1,000-row flush/clear cycles and returns seedMs, flushCycles, and department averages.',
  },
  {
    method: 'GET',
    path: '/api/v1/jpa/attendance',
    status: '200 OK / 400 Bad Request',
    summary: 'Runs sanitized, allow-listed, clamped pagination over searchRecords plus averageAttendanceByDepartment with measured queryMs.',
  },
];

export function ArchitectureView({ onOpenSourceFile }: ArchitectureViewProps) {
  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5 space-y-1">
        <p className="text-xs font-medium text-slate-500">
          Schema · Batching · Configuration · REST Contract
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          JPA &amp; Hibernate Architecture
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Every requirement maps cleanly to a production Spring Boot layer with externalized
          settings, batch-compatible sequence allocation, parameterized JPQL, and validated HTTP
          boundaries.
        </p>
      </div>

      {/* Batching Lifecycle */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            01. High-Volume JDBC Batching Lifecycle
          </h2>
          <button
            type="button"
            onClick={() =>
              onOpenSourceFile(
                'src/main/java/com/portal/attendance/domain/AttendanceRecord.java'
              )
            }
            className="text-xs font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 cursor-pointer"
          >
            Inspect AttendanceRecord.java
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-1">
          <div className="space-y-1.5 border-t border-slate-200 pt-3">
            <div className="text-xs font-semibold text-slate-900">Pooled SEQUENCE IDs</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              <span className="font-mono text-slate-800">GenerationType.SEQUENCE</span> with{' '}
              <span className="font-mono text-slate-800">allocationSize = 1000</span> prevents
              Hibernate from silently disabling JDBC insert batching (which happens with{' '}
              <span className="font-mono text-slate-800">IDENTITY</span>).
            </p>
          </div>
          <div className="space-y-1.5 border-t border-slate-200 pt-3">
            <div className="text-xs font-semibold text-slate-900">Ordered JDBC Inserts</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              <span className="font-mono text-slate-800">order_inserts: true</span>,{' '}
              <span className="font-mono text-slate-800">batch_size: 1000</span>, and PostgreSQL{' '}
              <span className="font-mono text-slate-800">reWriteBatchedInserts=true</span> condense
              55,000 inserts into 55 network round-trips.
            </p>
          </div>
          <div className="space-y-1.5 border-t border-slate-200 pt-3">
            <div className="text-xs font-semibold text-slate-900">Bounded Persistence Context</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              <span className="font-mono text-slate-800">entityManager.flush()</span> and{' '}
              <span className="font-mono text-slate-800">entityManager.clear()</span> execute every
              1,000 rows so the first-level cache never holds all 55,000 managed entities in heap.
            </p>
          </div>
        </div>
      </section>

      {/* Externalized @ConfigurationProperties Table */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            02. Externalized Configuration (@ConfigurationProperties)
          </h2>
          <button
            type="button"
            onClick={() => onOpenSourceFile('src/main/resources/application.yml')}
            className="text-xs font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 cursor-pointer"
          >
            Inspect application.yml
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 font-semibold text-slate-600">
                <th className="px-6 py-2.5">Property Key</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Default</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Env Override</th>
                <th className="px-6 py-2.5">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {CONFIG_ROWS.map((row) => (
                <tr key={row.key} className="hover:bg-slate-50/70">
                  <td className="px-6 py-2.5 font-mono text-slate-900 whitespace-nowrap">
                    {row.key}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                    {row.value}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                    {row.env}
                  </td>
                  <td className="px-6 py-2.5 text-slate-600">{row.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Indexes & Uniqueness */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            03. Table Constraints &amp; Index Strategy (attendance_records)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 font-semibold text-slate-600">
                <th className="px-6 py-2.5">Constraint / Index Name</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Kind</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Columns</th>
                <th className="px-6 py-2.5">Query Benefit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {INDEX_ROWS.map((row) => (
                <tr key={row.name} className="hover:bg-slate-50/70">
                  <td className="px-6 py-2.5 font-mono text-slate-900 whitespace-nowrap">
                    {row.name}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">{row.type}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                    {row.columns}
                  </td>
                  <td className="px-6 py-2.5 text-slate-600">{row.benefit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* REST API Contract */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">04. REST API Contract</h2>
          <button
            type="button"
            onClick={() =>
              onOpenSourceFile(
                'src/main/java/com/portal/attendance/controller/AttendanceJpaController.java'
              )
            }
            className="text-xs font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 cursor-pointer"
          >
            Inspect AttendanceJpaController.java
          </button>
        </div>

        <div className="divide-y divide-slate-200">
          {ENDPOINTS.map((ep) => (
            <div key={ep.path} className="py-3.5 first:pt-1 last:pb-0 space-y-1">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono font-bold text-blue-800">{ep.method}</span>
                <span className="font-mono font-semibold text-slate-900">{ep.path}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600">{ep.status}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{ep.summary}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
