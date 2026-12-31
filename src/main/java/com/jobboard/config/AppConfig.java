package com.jobboard.config;

import com.jobboard.exception.InvalidInputException;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

/**
 * Immutable configuration record bound from config/application.properties.
 * Enforces explicit numeric bounds on startup so invalid external config fails fast.
 */
public record AppConfig(
        int datasetSize,
        int maxQueryLength,
        long seedBudgetMs,
        long queryBudgetMs,
        long randomSeed,
        int sampleLimit
) {
    public static final Path DEFAULT_CONFIG_PATH = Path.of("config", "application.properties");
    public static final String CONFIG_PATH_PROPERTY = "jobboard.config.path";

    private static final int MAX_ALLOWED_DATASET_SIZE = 2_000_000;
    private static final int MAX_ALLOWED_QUERY_LENGTH = 512;
    private static final long MAX_ALLOWED_BUDGET_MS = 60_000L;
    private static final int MAX_ALLOWED_SAMPLE_LIMIT = 100;

    public AppConfig {
        if (datasetSize < 1 || datasetSize > MAX_ALLOWED_DATASET_SIZE) {
            throw new InvalidInputException(
                    "jobboard.dataset.size",
                    "CONFIG_OUT_OF_BOUNDS",
                    "Dataset size must be between 1 and " + MAX_ALLOWED_DATASET_SIZE + ".");
        }
        if (maxQueryLength < 1 || maxQueryLength > MAX_ALLOWED_QUERY_LENGTH) {
            throw new InvalidInputException(
                    "jobboard.query.maxLength",
                    "CONFIG_OUT_OF_BOUNDS",
                    "Max query length must be between 1 and " + MAX_ALLOWED_QUERY_LENGTH + ".");
        }
        if (seedBudgetMs < 1 || seedBudgetMs > MAX_ALLOWED_BUDGET_MS) {
            throw new InvalidInputException(
                    "jobboard.timing.seedBudgetMs",
                    "CONFIG_OUT_OF_BOUNDS",
                    "Seed budget must be between 1 and " + MAX_ALLOWED_BUDGET_MS + " ms.");
        }
        if (queryBudgetMs < 1 || queryBudgetMs > MAX_ALLOWED_BUDGET_MS) {
            throw new InvalidInputException(
                    "jobboard.timing.queryBudgetMs",
                    "CONFIG_OUT_OF_BOUNDS",
                    "Query budget must be between 1 and " + MAX_ALLOWED_BUDGET_MS + " ms.");
        }
        if (sampleLimit < 1 || sampleLimit > MAX_ALLOWED_SAMPLE_LIMIT) {
            throw new InvalidInputException(
                    "jobboard.sample.limit",
                    "CONFIG_OUT_OF_BOUNDS",
                    "Sample limit must be between 1 and " + MAX_ALLOWED_SAMPLE_LIMIT + ".");
        }
    }

    public static AppConfig loadDefault() {
        String overridePath = System.getProperty(CONFIG_PATH_PROPERTY);
        Path targetPath = (overridePath != null && !overridePath.isBlank())
                ? Path.of(overridePath.trim())
                : DEFAULT_CONFIG_PATH;
        return loadFrom(targetPath);
    }

    public static AppConfig loadFrom(Path path) {
        if (path == null || !Files.isRegularFile(path)) {
            throw new InvalidInputException(
                    "config.path",
                    "CONFIG_FILE_MISSING",
                    "Configuration file not found or not a regular file.");
        }

        Properties properties = new Properties();
        try (InputStream in = Files.newInputStream(path)) {
            properties.load(in);
        } catch (IOException ex) {
            throw new InvalidInputException(
                    "config.path",
                    "CONFIG_READ_ERROR",
                    "Unable to read configuration properties file.");
        }

        return new AppConfig(
                readInt(properties, "jobboard.dataset.size"),
                readInt(properties, "jobboard.query.maxLength"),
                readLong(properties, "jobboard.timing.seedBudgetMs"),
                readLong(properties, "jobboard.timing.queryBudgetMs"),
                readLong(properties, "jobboard.seed.randomSeed"),
                readInt(properties, "jobboard.sample.limit")
        );
    }

    private static int readInt(Properties properties, String key) {
        String raw = readRequired(properties, key);
        try {
            return Integer.parseInt(raw);
        } catch (NumberFormatException ex) {
            throw new InvalidInputException(
                    key,
                    "CONFIG_INVALID_INTEGER",
                    "Property '" + key + "' must be a valid integer.");
        }
    }

    private static long readLong(Properties properties, String key) {
        String raw = readRequired(properties, key);
        try {
            return Long.parseLong(raw);
        } catch (NumberFormatException ex) {
            throw new InvalidInputException(
                    key,
                    "CONFIG_INVALID_LONG",
                    "Property '" + key + "' must be a valid integer.");
        }
    }

    private static String readRequired(Properties properties, String key) {
        String value = properties.getProperty(key);
        if (value == null || value.trim().isEmpty()) {
            throw new InvalidInputException(
                    key,
                    "CONFIG_MISSING_PROPERTY",
                    "Required property '" + key + "' is missing or blank.");
        }
        return value.trim();
    }
}
