package com.jobboard.model;

/**
 * Immutable domain record representing a single job posting in the in-memory index.
 */
public record JobListing(
        int id,
        String title,
        String company,
        String location,
        String department,
        String employmentType,
        boolean remote,
        int salaryUsd,
        int postedDaysAgo
) {
}
