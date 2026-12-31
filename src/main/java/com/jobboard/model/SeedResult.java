package com.jobboard.model;

/**
 * Result summary for deterministic dataset seeding, including System.nanoTime() measurement.
 */
public record SeedResult(
        int recordCount,
        long randomSeed,
        double seedMs,
        long seedBudgetMs,
        boolean withinBudget
) {
}
