package com.jobboard;

import com.jobboard.config.AppConfig;
import com.jobboard.exception.InvalidInputException;
import com.jobboard.model.DepartmentAggregate;
import com.jobboard.model.JobQuery;
import com.jobboard.model.QueryResult;
import com.jobboard.model.SeedResult;
import com.jobboard.service.InputHygiene;
import com.jobboard.service.JobBoardService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JobBoardServiceTest {

    @Test
    void loadsDefaultExternalizedProperties() {
        AppConfig config = AppConfig.loadDefault();
        assertEquals(85_000, config.datasetSize());
        assertEquals(100, config.maxQueryLength());
        assertEquals(2_000L, config.seedBudgetMs());
        assertEquals(250L, config.queryBudgetMs());
        assertEquals(29_021L, config.randomSeed());
    }

    @Test
    void failsFastOnInvalidConfigBounds(@TempDir Path tempDir) throws IOException {
        Path badConfig = tempDir.resolve("bad.properties");
        Files.writeString(badConfig, """
                jobboard.dataset.size=0
                jobboard.query.maxLength=100
                jobboard.timing.seedBudgetMs=2000
                jobboard.timing.queryBudgetMs=250
                jobboard.seed.randomSeed=29021
                jobboard.sample.limit=5
                """);
        InvalidInputException ex = assertThrows(InvalidInputException.class, () -> AppConfig.loadFrom(badConfig));
        assertEquals("CONFIG_OUT_OF_BOUNDS", ex.getErrorCode());
    }

    @Test
    void stripsControlCharactersTrimsAndClampsQuery() {
        String dirty = "  \u0000Java\u0007\t\n  Backend\r\nEngineer\u001F  ";
        assertEquals("Java Backend Engineer", InputHygiene.sanitizeText(dirty, 100));

        String oversized = "A".repeat(145);
        String clamped = InputHygiene.sanitizeText(oversized, 100);
        assertEquals(100, clamped.length());
    }

    @Test
    void rejectsNullNegativeAndInvertedSalaries() {
        AppConfig config = new AppConfig(500, 100, 2000, 250, 29021L, 5);
        JobBoardService service = new JobBoardService(config);
        service.seed();

        InvalidInputException nullEx = assertThrows(
                InvalidInputException.class,
                () -> service.search(new JobQuery("Java", "", "", false, null, null, 5)));
        assertEquals("SALARY_NULL", nullEx.getErrorCode());

        InvalidInputException negEx = assertThrows(
                InvalidInputException.class,
                () -> service.search(new JobQuery("Java", "", "", false, -1, null, 5)));
        assertEquals("SALARY_NEGATIVE", negEx.getErrorCode());

        InvalidInputException invEx = assertThrows(
                InvalidInputException.class,
                () -> service.search(new JobQuery("Java", "", "", false, 150_000, 100_000, 5)));
        assertEquals("SALARY_RANGE_INVERTED", invEx.getErrorCode());
    }

    @Test
    void rejectsSearchBeforeSeeding() {
        AppConfig config = new AppConfig(100, 100, 2000, 250, 29021L, 5);
        JobBoardService service = new JobBoardService(config);
        InvalidInputException ex = assertThrows(
                InvalidInputException.class,
                () -> service.search(JobQuery.ofDefaults(5)));
        assertEquals("DATASET_NOT_SEEDED", ex.getErrorCode());
    }

    @Test
    void seedsDeterministicallyAcrossInstances() {
        AppConfig config = new AppConfig(2_000, 100, 2000, 250, 29021L, 5);
        JobBoardService first = new JobBoardService(config);
        JobBoardService second = new JobBoardService(config);
        first.seed();
        second.seed();

        assertEquals(first.getListingAt(0), second.getListingAt(0));
        assertEquals(first.getListingAt(999), second.getListingAt(999));
        assertEquals(first.getListingAt(1_999), second.getListingAt(1_999));
    }

    @Test
    void handlesEmptyMatchResultGracefully() {
        AppConfig config = new AppConfig(1_000, 100, 2000, 250, 29021L, 5);
        JobBoardService service = new JobBoardService(config);
        service.seed();

        QueryResult result = service.search(new JobQuery("zzznomatchtoken", "", "", false, 0, null, 5));
        assertEquals(0, result.totalMatches());
        assertEquals(0, result.remoteMatches());
        assertEquals(0.0, result.averageSalaryUsd());
        assertEquals(0, result.minSalaryUsd());
        assertEquals(0, result.maxSalaryUsd());
        assertTrue(result.departmentBreakdown().isEmpty());
        assertTrue(result.topListings().isEmpty());
    }

    @Test
    void seedsAndQueries85000RecordsWithinTimingBudgets() {
        AppConfig config = AppConfig.loadDefault();
        JobBoardService service = new JobBoardService(config);

        SeedResult seedResult = service.seed();
        assertEquals(85_000, seedResult.recordCount());
        assertTrue(seedResult.seedMs() >= 0.0);
        assertTrue(
                seedResult.withinBudget(),
                () -> "Seed exceeded budget: " + seedResult.seedMs() + " ms > " + config.seedBudgetMs() + " ms");

        QueryResult result = service.search(new JobQuery("\u0000  Senior Java  \n", "", "Backend", true, 100_000, 300_000, 5));
        assertEquals("Senior Java", result.sanitizedQuery().keyword());
        assertTrue(result.totalMatches() > 0);
        assertEquals(result.totalMatches(), result.remoteMatches());
        assertTrue(result.minSalaryUsd() >= 100_000);
        assertTrue(result.maxSalaryUsd() <= 300_000);
        assertFalse(result.topListings().isEmpty());
        assertTrue(result.topListings().size() <= 5);
        assertEquals(1, result.departmentBreakdown().size());
        DepartmentAggregate backendAgg = result.departmentBreakdown().get(0);
        assertEquals("Backend", backendAgg.department());
        assertEquals(result.totalMatches(), backendAgg.count());
        assertTrue(
                result.withinBudget(),
                () -> "Query exceeded budget: " + result.queryMs() + " ms > " + config.queryBudgetMs() + " ms");
    }
}
