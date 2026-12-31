package com.jobboard.service;

import com.jobboard.exception.InvalidInputException;
import com.jobboard.model.JobQuery;

/**
 * Pure input hygiene and validation utility enforced before any search or aggregation runs.
 * Strips ISO/ASCII control characters, trims and collapses whitespace, clamps strings to
 * the configured maxLength, and rejects null, negative, or inverted salary ranges.
 */
public final class InputHygiene {

    private static final int MAX_SALARY_USD = 5_000_000;
    private static final int MAX_LIMIT = 100;

    private InputHygiene() {
    }

    /**
     * Strips control characters (U+0000..U+001F, U+007F..U+009F), collapses runs of whitespace
     * to a single space, trims leading/trailing spaces, and clamps the result to maxLength.
     */
    public static String sanitizeText(String raw, int maxLength) {
        if (maxLength < 1) {
            throw new InvalidInputException(
                    "maxQueryLength",
                    "INVALID_MAX_LENGTH",
                    "Maximum text length must be at least 1.");
        }
        if (raw == null || raw.isEmpty()) {
            return "";
        }

        StringBuilder cleaned = new StringBuilder(Math.min(raw.length(), maxLength * 2));
        boolean pendingSpace = false;

        for (int i = 0; i < raw.length(); i++) {
            char ch = raw.charAt(i);
            // Treat ASCII/ISO control characters and whitespace safely: strip non-whitespace controls,
            // collapse tabs/newlines/spaces into single ASCII spaces.
            if (Character.isWhitespace(ch)) {
                if (cleaned.length() > 0) {
                    pendingSpace = true;
                }
                continue;
            }
            if (Character.isISOControl(ch)) {
                continue;
            }
            if (pendingSpace) {
                if (cleaned.length() >= maxLength) {
                    break;
                }
                cleaned.append(' ');
                pendingSpace = false;
            }
            if (cleaned.length() >= maxLength) {
                break;
            }
            cleaned.append(ch);
        }

        return cleaned.toString().trim();
    }

    /**
     * Validates that a required salary value is non-null, non-negative, and within sane bounds.
     */
    public static int validateRequiredSalary(Integer salaryUsd, String fieldName) {
        if (salaryUsd == null) {
            throw new InvalidInputException(
                    fieldName,
                    "SALARY_NULL",
                    "Field '" + fieldName + "' must not be null.");
        }
        if (salaryUsd < 0) {
            throw new InvalidInputException(
                    fieldName,
                    "SALARY_NEGATIVE",
                    "Field '" + fieldName + "' must be zero or greater.");
        }
        if (salaryUsd > MAX_SALARY_USD) {
            throw new InvalidInputException(
                    fieldName,
                    "SALARY_OUT_OF_RANGE",
                    "Field '" + fieldName + "' exceeds maximum supported bound of " + MAX_SALARY_USD + " USD.");
        }
        return salaryUsd;
    }

    /**
     * Validates an optional upper-bound salary value when provided.
     */
    public static Integer validateOptionalSalary(Integer salaryUsd, String fieldName) {
        if (salaryUsd == null) {
            return null;
        }
        return validateRequiredSalary(salaryUsd, fieldName);
    }

    /**
     * Sanitizes and validates an entire JobQuery object against the configured maxQueryLength.
     */
    public static JobQuery sanitizeQuery(JobQuery query, int maxQueryLength) {
        if (query == null) {
            throw new InvalidInputException(
                    "query",
                    "QUERY_NULL",
                    "Query payload must not be null.");
        }

        String keyword = sanitizeText(query.keyword(), maxQueryLength);
        String location = sanitizeText(query.location(), maxQueryLength);
        String department = sanitizeText(query.department(), maxQueryLength);
        int minSalary = validateRequiredSalary(query.minSalaryUsd(), "minSalaryUsd");
        Integer maxSalary = validateOptionalSalary(query.maxSalaryUsd(), "maxSalaryUsd");

        if (maxSalary != null && maxSalary < minSalary) {
            throw new InvalidInputException(
                    "maxSalaryUsd",
                    "SALARY_RANGE_INVERTED",
                    "Field 'maxSalaryUsd' must be greater than or equal to 'minSalaryUsd'.");
        }

        int limit = query.limit();
        if (limit < 1 || limit > MAX_LIMIT) {
            throw new InvalidInputException(
                    "limit",
                    "LIMIT_OUT_OF_BOUNDS",
                    "Result limit must be between 1 and " + MAX_LIMIT + ".");
        }

        return new JobQuery(keyword, location, department, query.remoteOnly(), minSalary, maxSalary, limit);
    }
}
