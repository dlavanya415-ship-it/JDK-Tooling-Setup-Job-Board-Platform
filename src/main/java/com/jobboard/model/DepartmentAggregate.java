package com.jobboard.model;

/**
 * Aggregated count and salary metrics grouped by engineering/business department.
 */
public record DepartmentAggregate(
        String department,
        int count,
        double averageSalaryUsd,
        int minSalaryUsd,
        int maxSalaryUsd
) {
}
