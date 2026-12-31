package com.jobboard;

import com.jobboard.config.AppConfig;
import com.jobboard.exception.InvalidInputException;
import com.jobboard.model.DepartmentAggregate;
import com.jobboard.model.JobListing;
import com.jobboard.model.JobQuery;
import com.jobboard.model.QueryResult;
import com.jobboard.model.SeedResult;
import com.jobboard.service.JobBoardService;

import java.nio.file.Path;
import java.util.Locale;

/**
 * CLI entry point for the Level 29 JDK Tooling Setup Job Board Platform.
 * Loads externalized configuration, deterministically seeds 85,000 records,
 * runs a sanitized query with aggregation, and prints measured timings.
 */
public final class JobBoardApp {

    private JobBoardApp() {
    }

    public static void main(String[] args) {
        try {
            CliOptions options = parseArgs(args);
            AppConfig config = options.configPath != null
                    ? AppConfig.loadFrom(options.configPath)
                    : AppConfig.loadDefault();

            JobBoardService service = new JobBoardService(config);
            SeedResult seedResult = service.seed();

            int limit = options.limit != null ? options.limit : config.sampleLimit();
            JobQuery query = new JobQuery(
                    options.query,
                    options.location,
                    options.department,
                    options.remoteOnly,
                    options.minSalaryUsd,
                    options.maxSalaryUsd,
                    limit
            );

            QueryResult result = service.search(query);
            printReport(config, seedResult, result);

            if (!seedResult.withinBudget() || !result.withinBudget()) {
                System.err.println("WARNING: Measured timing exceeded configured budget threshold.");
                System.exit(2);
            }
        } catch (InvalidInputException ex) {
            System.err.printf(Locale.ROOT, "ERROR [%s] (%s): %s%n",
                    ex.getErrorCode(), ex.getField(), ex.getMessage());
            System.exit(1);
        }
    }

    private static void printReport(AppConfig config, SeedResult seed, QueryResult result) {
        System.out.println("Job Board Platform — JDK 21 CLI Report");
        System.out.println("------------------------------------------------------------");
        System.out.printf(Locale.ROOT,
                "Config        : dataset=%d, maxQueryLength=%d, randomSeed=%d%n",
                config.datasetSize(), config.maxQueryLength(), config.randomSeed());
        System.out.printf(Locale.ROOT,
                "Seed Timing   : %.2f ms (budget: %d ms) [%s]%n",
                seed.seedMs(), seed.seedBudgetMs(), seed.withinBudget() ? "PASS" : "OVER_BUDGET");
        System.out.printf(Locale.ROOT,
                "Query Timing  : %.2f ms (budget: %d ms) [%s]%n",
                result.queryMs(), result.queryBudgetMs(), result.withinBudget() ? "PASS" : "OVER_BUDGET");
        System.out.printf(Locale.ROOT,
                "Sanitized     : keyword='%s', location='%s', department='%s', remoteOnly=%s, minSalary=%d%n",
                result.sanitizedQuery().keyword(),
                result.sanitizedQuery().location(),
                result.sanitizedQuery().department(),
                result.sanitizedQuery().remoteOnly(),
                result.sanitizedQuery().minSalaryUsd());
        System.out.printf(Locale.ROOT,
                "Summary       : %d matches (%d remote) | avg $%,.0f | min $%,d | max $%,d%n",
                result.totalMatches(),
                result.remoteMatches(),
                result.averageSalaryUsd(),
                result.minSalaryUsd(),
                result.maxSalaryUsd());

        System.out.println();
        System.out.println("Department Breakdown:");
        for (DepartmentAggregate agg : result.departmentBreakdown()) {
            System.out.printf(Locale.ROOT,
                    "  %-12s  count=%-6d  avg=$%,.0f  range=$%,d-$%,d%n",
                    agg.department(), agg.count(), agg.averageSalaryUsd(), agg.minSalaryUsd(), agg.maxSalaryUsd());
        }

        System.out.println();
        System.out.println("Top Matching Listings:");
        if (result.topListings().isEmpty()) {
            System.out.println("  (no records matched the sanitized query)");
        } else {
            for (JobListing job : result.topListings()) {
                System.out.printf(Locale.ROOT,
                        "  #%-6d %-34s | %-18s | %-16s | %-9s | $%,d%n",
                        job.id(),
                        job.title(),
                        job.company(),
                        job.location(),
                        job.remote() ? "Remote" : "On-site",
                        job.salaryUsd());
            }
        }
    }

    private static CliOptions parseArgs(String[] args) {
        CliOptions options = new CliOptions();
        for (int i = 0; i < args.length; i++) {
            String flag = args[i];
            switch (flag) {
                case "--query" -> options.query = requireValue(args, ++i, "--query");
                case "--location" -> options.location = requireValue(args, ++i, "--location");
                case "--department" -> options.department = requireValue(args, ++i, "--department");
                case "--remote" -> options.remoteOnly = true;
                case "--min-salary" -> options.minSalaryUsd = parseIntegerFlag(requireValue(args, ++i, "--min-salary"), "minSalaryUsd");
                case "--max-salary" -> options.maxSalaryUsd = parseIntegerFlag(requireValue(args, ++i, "--max-salary"), "maxSalaryUsd");
                case "--limit" -> options.limit = parseIntegerFlag(requireValue(args, ++i, "--limit"), "limit");
                case "--config" -> options.configPath = Path.of(requireValue(args, ++i, "--config"));
                case "--help", "-h" -> {
                    printUsage();
                    System.exit(0);
                }
                default -> throw new InvalidInputException(
                        "cli",
                        "UNKNOWN_FLAG",
                        "Unsupported CLI option provided. Use --help to view valid flags.");
            }
        }
        return options;
    }

    private static String requireValue(String[] args, int index, String flag) {
        if (index >= args.length) {
            throw new InvalidInputException(
                    flag,
                    "MISSING_FLAG_VALUE",
                    "Flag '" + flag + "' requires a value.");
        }
        return args[index];
    }

    private static int parseIntegerFlag(String value, String field) {
        try {
            return Integer.parseInt(value.trim());
        } catch (NumberFormatException ex) {
            throw new InvalidInputException(
                    field,
                    "INVALID_INTEGER",
                    "Field '" + field + "' must be a valid integer.");
        }
    }

    private static void printUsage() {
        System.out.println("""
                Usage: java -jar target/job-board-platform-1.0.0.jar [options]
                  --query <text>       Keyword filter (sanitized & clamped to maxQueryLength)
                  --location <text>    Location substring filter
                  --department <text>  Exact department filter (Backend, Platform, Data, ...)
                  --remote             Filter to remote roles only
                  --min-salary <int>   Minimum salary in USD (>= 0)
                  --max-salary <int>   Optional maximum salary in USD (>= min-salary)
                  --limit <int>        Number of top matching listings to print (1..100)
                  --config <path>      Optional override path to application.properties
                """);
    }

    private static final class CliOptions {
        String query = "Java";
        String location = "";
        String department = "";
        boolean remoteOnly = false;
        Integer minSalaryUsd = 90_000;
        Integer maxSalaryUsd = null;
        Integer limit = null;
        Path configPath = null;
    }
}
