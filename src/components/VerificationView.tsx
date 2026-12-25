interface VerificationViewProps {
  onOpenSourceFile: (path: string) => void;
}

const SECURITY_CONTROLS = [
  {
    control: 'Parameterized JPQL',
    status: 'Implemented',
    detail:
      'All repository queries use named @Param bindings in AttendanceRecordRepository.java. Zero string concatenation into JPQL or SQL.',
  },
  {
    control: 'LIKE Wildcard Escaping',
    status: 'Implemented',
    detail:
      'escapeLikeWildcards escapes backslash, %, and _ paired with ESCAPE \'\\\' so user terms are matched strictly as literals.',
  },
  {
    control: 'Control-Character Stripping',
    status: 'Implemented',
    detail:
      'Strips Unicode [\\p{Cc}\\p{Cf}] (null bytes, CR/LF, tabs, BiDi overrides), collapses whitespace, trims, and truncates to maxQueryLength (80).',
  },
  {
    control: 'Allow-List Normalization',
    status: 'Implemented',
    detail:
      'department, status, sortBy, and direction must belong to configured allow-lists. Arbitrary Sort property injection returns HTTP 400.',
  },
  {
    control: 'Pagination Clamping',
    status: 'Implemented',
    detail:
      'Clamps page to [0, 10,000] and size to [1, 100] with explicit pageClamped / sizeClamped response flags to prevent memory exhaustion.',
  },
  {
    control: 'No Hardcoded Secrets',
    status: 'Implemented',
    detail:
      'application-postgres.yml requires DB_URL, DB_USERNAME, and DB_PASSWORD from environment variables with zero default credentials.',
  },
  {
    control: 'Non-Leaking Error Envelope',
    status: 'Implemented',
    detail:
      'server.error.include-stacktrace: never and ApiExceptionHandler return clean ApiErrorResponse JSON without SQL or stack traces.',
  },
];

const TRADEOFFS = [
  {
    decision: 'SEQUENCE (allocationSize=1000) vs IDENTITY',
    chosen: 'SEQUENCE',
    rationale: 'Keeps Hibernate JDBC insert batching active (55 round-trips instead of 55,000).',
    caveat: 'Sequence numbers can gap after rollbacks; studentCode remains the stable business key.',
  },
  {
    decision: 'Offset vs Keyset Pagination',
    chosen: 'Clamped Offset',
    rationale: 'Supports page numbers and arbitrary allow-listed column sorting for portal UIs.',
    caveat: 'Deep offsets scan skipped rows; switch to keyset cursors for exports over 100k rows.',
  },
  {
    decision: 'Batch Size = 1,000 with flush/clear',
    chosen: '1,000 rows',
    rationale: 'Balances JDBC round-trips against first-level persistence context heap overhead.',
    caveat: 'Batches above 5,000 inflate undo logs and GC pauses during bulk seeding.',
  },
  {
    decision: 'H2 (PostgreSQL mode) vs Dedicated PostgreSQL',
    chosen: 'Dual Profile',
    rationale: 'H2 guarantees zero-config push-time CI verification; postgres profile targets production.',
    caveat: 'Final load testing should always run against PostgreSQL with ddl-auto: validate.',
  },
  {
    decision: 'Composite Indexes vs Insert Throughput',
    chosen: '2 Composite + 2 Single',
    rationale: 'Accelerates department/status filtering, sorting, and average aggregates across 55k rows.',
    caveat: 'Extra B-tree updates add slight write overhead during bulk seeding.',
  },
];

export function VerificationView({ onOpenSourceFile }: VerificationViewProps) {
  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5 space-y-1">
        <p className="text-xs font-medium text-slate-500">
          Security Check · Timing Budgets · Trade-Offs · CI Workflow
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Verification &amp; Trade-Offs
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Documents security hygiene, architectural trade-offs, the push-triggered GitHub Actions
          pipeline, and the one-command local execution workflow.
        </p>
      </div>

      {/* Timing Budgets & Environment Note */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            01. Timing Budgets &amp; Execution Status
          </h2>
          <button
            type="button"
            onClick={() =>
              onOpenSourceFile(
                'src/test/java/com/portal/attendance/AttendanceJpaRepositoryTest.java'
              )
            }
            className="text-xs font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 cursor-pointer"
          >
            Inspect JUnit 5 Test Suite
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          This web environment runs Node.js/Vite and does not include Java 21 or Maven, so JVM/H2
          benchmarks were not executed inside this container. Both timing budgets are enforced by
          automated assertions in{' '}
          <span className="font-mono text-slate-800">AttendanceJpaRepositoryTest</span> and run on
          every <span className="font-mono text-slate-800">git push</span> via{' '}
          <button
            type="button"
            onClick={() => onOpenSourceFile('.github/workflows/ci.yml')}
            className="font-mono text-blue-700 underline underline-offset-2 hover:text-blue-800 cursor-pointer"
          >
            .github/workflows/ci.yml
          </button>
          .
        </p>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 font-semibold text-slate-600">
                <th className="px-4 py-2.5">Metric</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Configured Budget</th>
                <th className="px-4 py-2.5">Local / CI Command</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Status in Sandbox</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2.5 font-mono text-slate-900">
                  seedMs (55,000 rows, batch 1,000)
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                  ≤ 15,000 ms
                </td>
                <td className="px-4 py-2.5 font-mono text-slate-700">./run.sh --no-run</td>
                <td className="px-4 py-2.5 text-slate-600">Pending local / CI JVM run</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-slate-900">
                  queryMs (searchRecords + dept avg)
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                  ≤ 300 ms
                </td>
                <td className="px-4 py-2.5 font-mono text-slate-700">mvn -B verify</td>
                <td className="px-4 py-2.5 text-slate-600">Pending local / CI JVM run</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="rounded-md bg-slate-950 p-4 font-mono text-xs text-slate-200 overflow-x-auto">
          <div className="text-slate-400 mb-1"># Extract the downloaded ZIP, then run:</div>
          <div>chmod +x run.sh &amp;&amp; ./run.sh</div>
        </div>
      </section>

      {/* Security Check */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">02. Security Check</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 font-semibold text-slate-600">
                <th className="px-6 py-2.5 whitespace-nowrap">Control</th>
                <th className="px-4 py-2.5 whitespace-nowrap">State</th>
                <th className="px-6 py-2.5">Implementation Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SECURITY_CONTROLS.map((row) => (
                <tr key={row.control} className="hover:bg-slate-50/70">
                  <td className="px-6 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                    {row.control}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-emerald-700 whitespace-nowrap">
                    {row.status}
                  </td>
                  <td className="px-6 py-2.5 text-slate-600">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Trade-Offs Report */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">03. Trade-Offs Report</h2>
          <button
            type="button"
            onClick={() => onOpenSourceFile('README.md')}
            className="text-xs font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 cursor-pointer"
          >
            Read Full README.md
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 font-semibold text-slate-600">
                <th className="px-6 py-2.5 whitespace-nowrap">Decision</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Chosen</th>
                <th className="px-4 py-2.5">Why</th>
                <th className="px-6 py-2.5">Accepted Trade-Off</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {TRADEOFFS.map((row) => (
                <tr key={row.decision} className="hover:bg-slate-50/70">
                  <td className="px-6 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                    {row.decision}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-blue-800 whitespace-nowrap">
                    {row.chosen}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{row.rationale}</td>
                  <td className="px-6 py-2.5 text-slate-600">{row.caveat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
