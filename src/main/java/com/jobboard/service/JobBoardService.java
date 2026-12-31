package com.jobboard.service;

import com.jobboard.config.AppConfig;
import com.jobboard.exception.InvalidInputException;
import com.jobboard.model.DepartmentAggregate;
import com.jobboard.model.JobListing;
import com.jobboard.model.JobQuery;
import com.jobboard.model.QueryResult;
import com.jobboard.model.SeedResult;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Random;

/**
 * High-throughput in-memory Job Board service backed by deterministic Java 21 seeding,
 * strict input hygiene, single-pass filtering/aggregation, and System.nanoTime() profiling.
 */
public class JobBoardService {

    private static final String[] SENIORITIES = {
            "Junior", "Associate", "Mid-Level", "Senior", "Staff", "Principal", "Lead"
    };
    private static final String[] ROLES = {
            "Java Backend Engineer", "Platform Engineer", "Data Engineer",
            "Site Reliability Engineer", "Security Engineer", "Product Designer",
            "Frontend Engineer", "Solutions Architect", "Engineering Manager",
            "QA Automation Engineer", "Systems Analyst", "Analytics Engineer"
    };
    private static final String[] COMPANIES = {
            "Northwind Cloud", "Kestrel Systems", "Harbor Logistics", "Redwood FinTech",
            "Boreal Health", "Alder Robotics", "Summit Retail", "Cobalt Security",
            "Meridian Energy", "Cinder Media", "Verve Commerce", "Quarry Data"
    };
    private static final String[] LOCATIONS = {
            "Seattle, WA", "Austin, TX", "New York, NY", "Chicago, IL",
            "San Francisco, CA", "Boston, MA", "Denver, CO", "Atlanta, GA",
            "Toronto, ON", "London, UK", "Berlin, DE", "Dublin, IE"
    };
    private static final String[] DEPARTMENTS = {
            "Backend", "Platform", "Data", "Security", "Design", "Frontend", "QA", "Leadership"
    };
    private static final String[] EMPLOYMENT_TYPES = {
            "Full-time", "Full-time", "Full-time", "Contract", "Part-time"
    };

    private final AppConfig config;
    private final List<IndexedListing> index;
    private SeedResult lastSeedResult;

    public JobBoardService(AppConfig config) {
        if (config == null) {
            throw new InvalidInputException(
                    "config",
                    "CONFIG_NULL",
                    "Application configuration must not be null.");
        }
        this.config = config;
        this.index = new ArrayList<>(config.datasetSize());
    }

    /**
     * Populates the in-memory dataset deterministically using config.randomSeed().
     * Calling seed() again replaces the dataset reproducibly.
     */
    public SeedResult seed() {
        long startNanos = System.nanoTime();

        index.clear();
        Random rng = new Random(config.randomSeed());
        int total = config.datasetSize();

        for (int i = 1; i <= total; i++) {
            int deptIdx = rng.nextInt(DEPARTMENTS.length);
            String department = DEPARTMENTS[deptIdx];
            String seniority = SENIORITIES[rng.nextInt(SENIORITIES.length)];
            String role = ROLES[rng.nextInt(ROLES.length)];
            String title = seniority + " " + role;
            String company = COMPANIES[rng.nextInt(COMPANIES.length)];
            String location = LOCATIONS[rng.nextInt(LOCATIONS.length)];
            String employmentType = EMPLOYMENT_TYPES[rng.nextInt(EMPLOYMENT_TYPES.length)];
            boolean remote = rng.nextInt(100) < 42;
            int baseSalary = departmentBaseSalary(deptIdx);
            int seniorityBonus = seniorityIndexBonus(seniority);
            int variance = rng.nextInt(45_001) - 10_000;
            int salaryUsd = Math.max(45_000, ((baseSalary + seniorityBonus + variance) / 500) * 500);
            int postedDaysAgo = rng.nextInt(60);

            JobListing listing = new JobListing(
                    i,
                    title,
                    company,
                    location,
                    department,
                    employmentType,
                    remote,
                    salaryUsd,
                    postedDaysAgo
            );
            String searchable = (title + " " + company + " " + location + " " + department)
                    .toLowerCase(Locale.ROOT);
            index.add(new IndexedListing(
                    listing,
                    searchable,
                    location.toLowerCase(Locale.ROOT),
                    department.toLowerCase(Locale.ROOT)
            ));
        }

        double seedMs = nanosToMillis(System.nanoTime() - startNanos);
        boolean withinBudget = seedMs <= config.seedBudgetMs();
        lastSeedResult = new SeedResult(index.size(), config.randomSeed(), seedMs, config.seedBudgetMs(), withinBudget);
        return lastSeedResult;
    }

    /**
     * Executes input hygiene, filters matching postings in a single pass, aggregates salary
     * and department statistics, and selects the highest-paying top N listings.
     */
    public QueryResult search(JobQuery rawQuery) {
        if (index.isEmpty()) {
            throw new InvalidInputException(
                    "dataset",
                    "DATASET_NOT_SEEDED",
                    "Dataset is empty. Call seed() before executing searches.");
        }

        long startNanos = System.nanoTime();
        JobQuery query = InputHygiene.sanitizeQuery(rawQuery, config.maxQueryLength());

        String keywordLower = query.keyword().toLowerCase(Locale.ROOT);
        String locationLower = query.location().toLowerCase(Locale.ROOT);
        String departmentLower = query.department().toLowerCase(Locale.ROOT);
        boolean hasKeyword = !keywordLower.isEmpty();
        boolean hasLocation = !locationLower.isEmpty();
        boolean hasDepartment = !departmentLower.isEmpty();
        int minSalary = query.minSalaryUsd();
        Integer maxSalary = query.maxSalaryUsd();
        boolean remoteOnly = query.remoteOnly();
        int limit = query.limit();

        int totalMatches = 0;
        int remoteMatches = 0;
        long salarySum = 0L;
        int minMatchedSalary = Integer.MAX_VALUE;
        int maxMatchedSalary = 0;

        Map<String, DeptStats> deptAccumulators = new HashMap<>(16);
        Comparator<JobListing> topComparator = Comparator
                .comparingInt(JobListing::salaryUsd)
                .thenComparing(Comparator.comparingInt(JobListing::postedDaysAgo).reversed())
                .thenComparing(Comparator.comparingInt(JobListing::id).reversed());
        PriorityQueue<JobListing> topHeap = new PriorityQueue<>(limit + 1, topComparator);

        for (int i = 0; i < index.size(); i++) {
            IndexedListing entry = index.get(i);
            JobListing job = entry.listing();

            if (remoteOnly && !job.remote()) {
                continue;
            }
            int salary = job.salaryUsd();
            if (salary < minSalary) {
                continue;
            }
            if (maxSalary != null && salary > maxSalary) {
                continue;
            }
            if (hasDepartment && !entry.departmentLower().equals(departmentLower)) {
                continue;
            }
            if (hasLocation && !entry.locationLower().contains(locationLower)) {
                continue;
            }
            if (hasKeyword && !entry.searchableLower().contains(keywordLower)) {
                continue;
            }

            totalMatches++;
            if (job.remote()) {
                remoteMatches++;
            }
            salarySum += salary;
            if (salary < minMatchedSalary) {
                minMatchedSalary = salary;
            }
            if (salary > maxMatchedSalary) {
                maxMatchedSalary = salary;
            }

            DeptStats stats = deptAccumulators.computeIfAbsent(job.department(), ignored -> new DeptStats());
            stats.record(salary);

            if (topHeap.size() < limit) {
                topHeap.offer(job);
            } else if (topComparator.compare(job, topHeap.peek()) > 0) {
                topHeap.poll();
                topHeap.offer(job);
            }
        }

        List<DepartmentAggregate> breakdown = new ArrayList<>(deptAccumulators.size());
        for (Map.Entry<String, DeptStats> entry : deptAccumulators.entrySet()) {
            DeptStats stats = entry.getValue();
            breakdown.add(new DepartmentAggregate(
                    entry.getKey(),
                    stats.count,
                    stats.count == 0 ? 0.0 : (double) stats.salarySum / stats.count,
                    stats.minSalary,
                    stats.maxSalary
            ));
        }
        breakdown.sort(Comparator.comparingInt(DepartmentAggregate::count).reversed()
                .thenComparing(DepartmentAggregate::department));

        List<JobListing> topListings = new ArrayList<>(topHeap);
        topListings.sort(topComparator.reversed());

        double avgSalary = totalMatches == 0 ? 0.0 : (double) salarySum / totalMatches;
        int finalMin = totalMatches == 0 ? 0 : minMatchedSalary;
        int finalMax = totalMatches == 0 ? 0 : maxMatchedSalary;
        double queryMs = nanosToMillis(System.nanoTime() - startNanos);
        boolean withinBudget = queryMs <= config.queryBudgetMs();

        return new QueryResult(
                query,
                totalMatches,
                remoteMatches,
                avgSalary,
                finalMin,
                finalMax,
                breakdown,
                topListings,
                queryMs,
                config.queryBudgetMs(),
                withinBudget
        );
    }

    public int getDatasetSize() {
        return index.size();
    }

    public AppConfig getConfig() {
        return config;
    }

    public SeedResult getLastSeedResult() {
        return lastSeedResult;
    }

    public JobListing getListingAt(int zeroBasedIndex) {
        if (zeroBasedIndex < 0 || zeroBasedIndex >= index.size()) {
            throw new InvalidInputException(
                    "index",
                    "INDEX_OUT_OF_BOUNDS",
                    "Requested index is outside the seeded dataset range.");
        }
        return index.get(zeroBasedIndex).listing();
    }

    private static int departmentBaseSalary(int deptIdx) {
        return switch (deptIdx) {
            case 0 -> 118_000; // Backend
            case 1 -> 124_000; // Platform
            case 2 -> 120_000; // Data
            case 3 -> 126_000; // Security
            case 4 -> 102_000; // Design
            case 5 -> 112_000; // Frontend
            case 6 -> 94_000;  // QA
            default -> 148_000; // Leadership
        };
    }

    private static int seniorityIndexBonus(String seniority) {
        return switch (seniority) {
            case "Junior" -> -18_000;
            case "Associate" -> -8_000;
            case "Mid-Level" -> 6_000;
            case "Senior" -> 26_000;
            case "Staff" -> 48_000;
            case "Principal" -> 68_000;
            default -> 52_000; // Lead
        };
    }

    private static double nanosToMillis(long nanos) {
        return nanos / 1_000_000.0;
    }

    private record IndexedListing(
            JobListing listing,
            String searchableLower,
            String locationLower,
            String departmentLower
    ) {
    }

    private static final class DeptStats {
        int count;
        long salarySum;
        int minSalary = Integer.MAX_VALUE;
        int maxSalary;

        void record(int salary) {
            count++;
            salarySum += salary;
            if (salary < minSalary) {
                minSalary = salary;
            }
            if (salary > maxSalary) {
                maxSalary = salary;
            }
        }
    }
}
