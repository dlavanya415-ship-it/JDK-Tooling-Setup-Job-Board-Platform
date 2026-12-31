const TRADE_OFFS = [
  {
    dimension: 'Startup & Setup',
    inMemory: 'Zero external dependencies; runs immediately with JDK 21 and Maven.',
    sqlJpa: 'Requires database provisioning, HikariCP pool tuning, migrations (Flyway/Liquibase), and secrets management.',
  },
  {
    dimension: 'Latency at 85,000 Rows',
    inMemory: 'Single-pass scan over pre-lowercased heap records with zero network or ORM hydration overhead.',
    sqlJpa: 'Indexed B-tree queries are fast, though substring ILIKE searches require GIN/trigram indexes plus network round-trips.',
  },
  {
    dimension: 'Memory Footprint',
    inMemory: 'Entire dataset and pre-lowercased index occupy JVM heap (predictable for 85k records).',
    sqlJpa: 'Offloads rows to disk and OS page cache, scaling cleanly to tens of millions of listings.',
  },
  {
    dimension: 'Durability & Concurrency',
    inMemory: 'Ephemeral and deterministic per process; ideal for benchmarks, CLI tooling, and reproducible tests.',
    sqlJpa: 'ACID transactions, crash recovery, concurrent writes, and shared state across horizontal replicas.',
  },
  {
    dimension: 'Query Expressiveness',
    inMemory: 'Simple and type-safe for fixed filter and aggregation contracts.',
    sqlJpa: 'Declarative joins, window functions, full-text ranking, and materialized views without code deployments.',
  },
  {
    dimension: 'Evolution Path',
    inMemory: 'Keep JobBoardService as the core domain/test contract for Level 29 JDK tooling.',
    sqlJpa: 'Introduce a JobRepository port backed by jOOQ, Spring Data JDBC, or read-only JPA DTO projections when persistence is required.',
  },
];

const TOOLING_NOTES = [
  {
    area: 'IntelliJ IDEA Compatibility',
    detail:
      'Open pom.xml directly via File -> Open -> Open as Project. Set Project SDK to Eclipse Temurin 21 and Language Level to 21. Run JobBoardApp from the gutter icon with repository root as working directory so config/application.properties resolves cleanly.',
  },
  {
    area: 'Maven Plugin Architecture',
    detail:
      'maven-compiler-plugin 3.13.0 targets release 21 with -Xlint:all and -parameters. junit-bom 5.10.3 aligns JUnit Jupiter under maven-surefire-plugin 3.3.1. exec-maven-plugin runs JobBoardApp interactively, while maven-shade-plugin builds the self-contained runnable JAR.',
  },
  {
    area: 'Git Tracking & GitHub Actions',
    detail:
      '.gitignore excludes target/, class/jar outputs, IntelliJ .idea/ metadata, and local .env* files. .github/workflows/ci.yml triggers on every push using actions/setup-java@v4 with cache: maven, runs mvn -B -ntp test, builds the shaded JAR, and executes an 85,000-record CLI smoke test.',
  },
];

export function TradeOffsView() {
  return (
    <div className="space-y-8">
      <div className="max-w-3xl space-y-1.5">
        <p className="text-xs font-medium text-slate-500">
          Architecture notes · Timing budgets · IntelliJ, Maven & Git design
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Trade-Offs & Tooling Design Notes
        </h1>
        <p className="text-sm text-slate-600">
          Comparison between the in-memory Java 21 architecture used in this project and persistent SQL/JPA storage,
          along with JVM benchmark recording guidance.
        </p>
      </div>

      {/* Honest JVM timing note */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">85,000-Record JVM Timing Budgets</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Measured with <span className="font-mono">System.nanoTime()</span> inside{' '}
            <span className="font-mono">JobBoardService</span> and asserted by{' '}
            <span className="font-mono">JobBoardServiceTest</span>. Because JDK 21 and Maven are not installed in this
            web container, no local JVM timings are fabricated below.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Operation</th>
                <th className="py-2.5 px-4 text-right">Dataset Size</th>
                <th className="py-2.5 px-4 text-right">Configured Budget</th>
                <th className="py-2.5 px-4">Local JVM Measurement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3 px-4 font-mono text-xs text-slate-900">JobBoardService.seed()</td>
                <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-slate-700">85,000</td>
                <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-slate-900">&lt;= 2,000 ms</td>
                <td className="py-3 px-4 text-xs text-slate-500">Run <span className="font-mono">./run.sh</span> on JDK 21 to measure</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-xs text-slate-900">JobBoardService.search()</td>
                <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-slate-700">85,000</td>
                <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-slate-900">&lt;= 250 ms</td>
                <td className="py-3 px-4 text-xs text-slate-500">Run <span className="font-mono">./run.sh</span> on JDK 21 to measure</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Trade-Offs Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            In-Memory Java Processing vs. Persistent SQL / JPA Storage
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Architectural comparison guiding when to stay in-memory versus introducing a relational database.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-2.5 px-4 w-52">Dimension</th>
                <th className="py-2.5 px-4">In-Memory Java (Current)</th>
                <th className="py-2.5 px-4">Persistent SQL / JPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {TRADE_OFFS.map((row) => (
                <tr key={row.dimension}>
                  <td className="py-3 px-4 font-medium text-slate-900 align-top">{row.dimension}</td>
                  <td className="py-3 px-4 text-slate-700 align-top">{row.inMemory}</td>
                  <td className="py-3 px-4 text-slate-700 align-top">{row.sqlJpa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tooling notes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {TOOLING_NOTES.map((note) => (
          <section key={note.area} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">{note.area}</h3>
            <p className="text-sm leading-relaxed text-slate-600">{note.detail}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
