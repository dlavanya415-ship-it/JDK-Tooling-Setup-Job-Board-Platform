package com.jobboard.model;

import java.util.List;

/**
 * Result payload returned by JobBoardService query and aggregation operations.
 */
public record QueryResult(
        JobQuery sanitizedQuery,
        int totalMatches,
        int remoteMatches,
        double averageSalaryUsd,
        int minSalaryUsd,
        int maxSalaryUsd,
        List<DepartmentAggregate> departmentBreakdown,
        List<JobListing> topListings,
        double queryMs,
        long queryBudgetMs,
        boolean withinBudget
) {
    public QueryResult {
        departmentBreakdown = List.copyOf(departmentBreakdown);
        topListings = List.copyOf(topListings);
    }
}
