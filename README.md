# Job Board Platform — Level 29 JDK Tooling Setup

A production-ready **Java 21**, **Maven** (IntelliJ IDEA compatible), and **JUnit 5** project implementing a deterministic **85,000-record** Job Board Platform with externalized configuration, input hygiene, explicit domain error handling, `System.nanoTime()` timing-budget profiling, and GitHub Actions CI.

---

## Quick Start (One Command)

```bash
./run.sh
```

`run.sh` verifies JDK 21+ and Maven are installed, runs all JUnit 5 tests (`mvn -B -ntp test`), builds the shaded executable JAR (`mvn -B -ntp package -DskipTests`), and launches `com.jobboard.JobBoardApp`. You can pass CLI flags directly:

```bash
./run.sh --query "Senior Java" --department Backend --remote --min-salary 120000 --limit 5
```

Alternative Maven execution:

```bash
mvn -B exec:java -Dexec.args="--query Java --remote --min-salary 100000"
```

---

## Project Structure

```text
.
├── .github/workflows/ci.yml              # GitHub Actions CI (Temurin 21 + Maven cache)
├── .gitignore                            # Maven, Java, IntelliJ IDEA, and Node ignores
├── config/
│   └── application.properties            # Externalized size, length, seed, and budgets
├── pom.xml                               # Java 21, JUnit 5, Surefire, Exec, and Shade config
├── run.sh                                # One-command test, build, and run script
├── README.md
└── src/
    ├── main/java/com/jobboard/
    │   ├── JobBoardApp.java              # CLI entry point and report printer
    │   ├── config/AppConfig.java         # Immutable validated config loader
    │   ├── exception/InvalidInputException.java
    │   ├── model/
    │   │   ├── DepartmentAggregate.java
    │   │   ├── JobListing.java
    │   │   ├── JobQuery.java
    │   │   ├── QueryResult.java
    │   │   └── SeedResult.java
    │   └── service/
    │       ├── InputHygiene.java         # Control-char strip, trim, clamp, salary checks
    │       └── JobBoardService.java      # Deterministic 85k seeding, filter, aggregate
    └── test/java/com/jobboard/
        └── JobBoardServiceTest.java      # Unit, edge-case, and 85k timing-budget tests
```

---

## Externalized Configuration (`config/application.properties`)

Bound into the immutable `AppConfig` record at startup with fail-fast range checks:

| Property | Default | Validation Bound | Purpose |
| --- | --- | --- | --- |
| `jobboard.dataset.size` | `85000` | `1 .. 2,000,000` | Deterministic record count generated on `seed()` |
| `jobboard.query.maxLength` | `100` | `1 .. 512` | Max character clamp for text filters |
| `jobboard.timing.seedBudgetMs` | `2000` | `1 .. 60,000` | Pass/fail ceiling for `seedMs` |
| `jobboard.timing.queryBudgetMs` | `250` | `1 .. 60,000` | Pass/fail ceiling for `queryMs` |
| `jobboard.seed.randomSeed` | `29021` | `long` | Fixed PRNG seed for reproducible output |
| `jobboard.sample.limit` | `5` | `1 .. 100` | Default top-N listings printed by CLI |

Override the file location without editing source code:

```bash
java -Djobboard.config.path=/path/to/custom.properties -jar target/job-board-platform-1.0.0.jar
# or
java -jar target/job-board-platform-1.0.0.jar --config /path/to/custom.properties
```

---

## 85,000-Record Timing Budgets & Measurement Guide

Both `seed()` and `search()` measure elapsed monotonic wall time via `System.nanoTime()` and expose `seedMs`, `queryMs`, and `withinBudget` flags. The JUnit 5 test `JobBoardServiceTest#seedsAndQueries85000RecordsWithinTimingBudgets` enforces these ceilings on every CI push.

> **Environment Note:** The authoring container used to generate this repository does not have a JDK (`java`/`javac`) or Maven (`mvn`) installed, so no JVM numbers are fabricated here. Run `./run.sh` locally on JDK 21 (or inspect the GitHub Actions run logs after pushing) and record your measured results below.

| Phase | Dataset Size | Budget Threshold | Measured Local JVM (ms) | Status |
| --- | ---: | ---: | --- | --- |
| `JobBoardService.seed()` | 85,000 records | `<= 2000.00 ms` | _Run `./run.sh` on JDK 21 to populate_ | Pending local run |
| `JobBoardService.search()` | 85,000 records | `<= 250.00 ms` | _Run `./run.sh` on JDK 21 to populate_ | Pending local run |

### Why Performance Stays Predictable

- **Pre-lowercased search index:** `IndexedListing` computes lowercased `searchable`, `location`, and `department` strings once during `seed()`, avoiding 85,000× `toLowerCase()` allocations per query.
- **Single-pass filter & aggregate:** Matching, remote count, salary min/max/sum, department buckets, and bounded top-`N` selection (`PriorityQueue` of size `limit + 1`) happen in one linear scan (`O(N log limit)` worst case, zero full-dataset sorting).
- **Pre-sized `ArrayList`:** `new ArrayList<>(config.datasetSize())` eliminates repeated array resizing/copying during seeding.

---

## IntelliJ IDEA, Maven & Git Design Notes

### IntelliJ IDEA Setup
1. Open IntelliJ IDEA and select **File -> Open... -> `pom.xml`** (choose **Open as Project**).
2. Under **File -> Project Structure -> Project**, confirm **SDK** is set to **Eclipse Temurin 21** (or any JDK 21) and **Language level** is `21`.
3. Under **Settings -> Build, Execution, Deployment -> Build Tools -> Maven**, enable **Reload project automatically** when `pom.xml` changes.
4. Run `com.jobboard.JobBoardApp` directly from the gutter play icon (working directory set to the repository root so `config/application.properties` resolves cleanly), or right-click `JobBoardServiceTest` to run JUnit 5 tests.

### Maven Build Design
- **`maven-compiler-plugin` 3.13.0:** Uses `<release>21</release>` (strictly targeting JDK 21 APIs and bytecode) with `-Xlint:all` and `-parameters`.
- **`junit-bom` 5.10.3 + `maven-surefire-plugin` 3.3.1:** Manages aligned JUnit Jupiter versions and executes `**/*Test.java` on every `mvn test`.
- **`exec-maven-plugin` 3.3.0:** Enables fast iterative CLI runs without packaging (`mvn exec:java`).
- **`maven-shade-plugin` 3.6.0:** Packages a self-contained runnable JAR (`target/job-board-platform-1.0.0.jar`) with `Main-Class: com.jobboard.JobBoardApp` in `MANIFEST.MF`.

### Git Workflow & CI
- `.gitignore` excludes Maven build output (`target/`, `*.class`, `*.jar`), IntelliJ project state (`.idea/`, `*.iml`, `out/`), JVM crash logs (`hs_err_pid*`), and local `.env*` secrets.
- `.github/workflows/ci.yml` runs on every `push` (all branches) and `pull_request` to `main`/`master` with `permissions: contents: read`, caches `~/.m2/repository` via `actions/setup-java@v4` (`cache: maven`), runs `mvn -B -ntp test`, builds the shaded JAR, and executes a smoke test against 85,000 records.

---

## Security Check

| Control | Implementation | Result |
| --- | --- | --- |
| **Input Bounds & Hygiene** | `InputHygiene.sanitizeText()` strips ISO/ASCII control characters (`U+0000..U+001F`, `U+007F..U+009F`), collapses/trims whitespace, and clamps text strictly to `maxQueryLength` (`100` by default, capped at `512`). | Protected against log injection, terminal escape injection, and unbounded string scans. |
| **Numeric Validation** | `minSalaryUsd` and optional `maxSalaryUsd` are checked for null, negativity, upper bound (`5,000,000 USD`), and inverted range (`max < min`). `limit` is bounded to `1..100`. `AppConfig` enforces dataset and timing bounds. | Fails fast via `InvalidInputException` with structured error codes. |
| **Safe Error Handling** | `InvalidInputException` carries structured `field` and `errorCode` values with static, safe messages. Raw untrusted user payloads are never echoed in error output or stack traces. | Prevents reflected injection and sensitive-detail leakage. |
| **Secrets Management** | Zero hardcoded credentials, tokens, API keys, or connection strings anywhere in source code, `pom.xml`, `config/application.properties`, or CI workflow. | Clean repository suitable for public/team Git hosting. |
| **CI Least Privilege** | `.github/workflows/ci.yml` sets `permissions: contents: read` and runs with non-interactive batch flags (`-B -ntp`). | Minimizes CI token exposure. |

---

## Trade-Offs Report: In-Memory Java Processing vs. Persistent SQL/JPA Storage

| Dimension | In-Memory Java (`JobBoardService`) | Persistent SQL / JPA (PostgreSQL + Hibernate) |
| --- | --- | --- |
| **Startup & Setup** | Zero external dependencies; starts instantly from `pom.xml` and `application.properties`. | Requires database provisioning, connection pooling (HikariCP), migrations (Flyway/Liquibase), and credentials. |
| **Latency (85k rows)** | Single-pass heap scan in low-double-digit ms with zero network serialization or ORM overhead. | Indexed SQL queries are fast (`< 10 ms`), but full-text `ILIKE '%...%'` without GIN/trigram indexes degrades; round-trip + JPA hydration adds overhead. |
| **Memory Footprint** | Entire 85k dataset and pre-lowercased index live in JVM heap (predictable, roughly tens of MB). | Offloads storage to disk/OS page cache; handles tens of millions of rows without inflating JVM heap. |
| **Durability & Multi-Node** | Ephemeral and deterministic per process; ideal for benchmarks, CLI tooling, and static catalogs. | ACID transactions, crash recovery, concurrent writes, and shared state across horizontal replicas. |
| **Query Expressiveness** | Custom Java logic is straightforward for fixed filters and aggregations; ad-hoc joins require code changes. | Rich declarative SQL (joins, window functions, full-text search, materialized views, partial indexes). |
| **Recommended Evolution** | Keep `JobBoardService` as the core domain/query contract for Level 29 tooling and unit tests. | Introduce a `JobRepository` port implemented with Spring Data JDBC / jOOQ (or JPA with read-only DTO projections) once persistence, live postings, or >500k records are required. |
