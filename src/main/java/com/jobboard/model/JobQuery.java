package com.jobboard.model;

/**
 * Incoming search and filter criteria before/after input hygiene.
 */
public record JobQuery(
        String keyword,
        String location,
        String department,
        boolean remoteOnly,
        Integer minSalaryUsd,
        Integer maxSalaryUsd,
        int limit
) {
    public static JobQuery ofDefaults(int defaultLimit) {
        return new JobQuery("", "", "", false, 0, null, defaultLimit);
    }
}
