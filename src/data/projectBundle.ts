import pomXml from '../../pom.xml?raw';
import appProperties from '../../config/application.properties?raw';
import gitignore from '../../.gitignore?raw';
import ciWorkflow from '../../.github/workflows/ci.yml?raw';
import runScript from '../../run.sh?raw';
import readmeMd from '../../README.md?raw';

import jobBoardAppJava from '../main/java/com/jobboard/JobBoardApp.java?raw';
import appConfigJava from '../main/java/com/jobboard/config/AppConfig.java?raw';
import invalidInputExceptionJava from '../main/java/com/jobboard/exception/InvalidInputException.java?raw';
import jobListingJava from '../main/java/com/jobboard/model/JobListing.java?raw';
import jobQueryJava from '../main/java/com/jobboard/model/JobQuery.java?raw';
import departmentAggregateJava from '../main/java/com/jobboard/model/DepartmentAggregate.java?raw';
import seedResultJava from '../main/java/com/jobboard/model/SeedResult.java?raw';
import queryResultJava from '../main/java/com/jobboard/model/QueryResult.java?raw';
import inputHygieneJava from '../main/java/com/jobboard/service/InputHygiene.java?raw';
import jobBoardServiceJava from '../main/java/com/jobboard/service/JobBoardService.java?raw';
import jobBoardServiceTestJava from '../test/java/com/jobboard/JobBoardServiceTest.java?raw';

export type ProjectFileCategory = 'Build & Tooling' | 'Config & Docs' | 'Main Source' | 'Tests';

export interface ProjectFileEntry {
  path: string;
  label: string;
  category: ProjectFileCategory;
  language: 'xml' | 'properties' | 'yaml' | 'bash' | 'markdown' | 'java' | 'text';
  summary: string;
  content: string;
}

export const PROJECT_FILES: ProjectFileEntry[] = [
  {
    path: 'pom.xml',
    label: 'pom.xml',
    category: 'Build & Tooling',
    language: 'xml',
    summary: 'Java 21 compiler release, JUnit 5 BOM, Surefire, Exec, and Shade plugins.',
    content: pomXml,
  },
  {
    path: 'run.sh',
    label: 'run.sh',
    category: 'Build & Tooling',
    language: 'bash',
    summary: 'One-command JDK 21 check, JUnit 5 test run, shaded JAR build, and CLI launch.',
    content: runScript,
  },
  {
    path: '.github/workflows/ci.yml',
    label: 'ci.yml',
    category: 'Build & Tooling',
    language: 'yaml',
    summary: 'GitHub Actions CI on every push with Temurin 21 and Maven caching.',
    content: ciWorkflow,
  },
  {
    path: '.gitignore',
    label: '.gitignore',
    category: 'Build & Tooling',
    language: 'text',
    summary: 'Excludes target/, class/jar artifacts, IntelliJ metadata, and secrets.',
    content: gitignore,
  },
  {
    path: 'config/application.properties',
    label: 'application.properties',
    category: 'Config & Docs',
    language: 'properties',
    summary: 'Externalized dataset size (85,000), max query length (100), seed, and timing budgets.',
    content: appProperties,
  },
  {
    path: 'README.md',
    label: 'README.md',
    category: 'Config & Docs',
    language: 'markdown',
    summary: 'Setup guide, timing budget table, IntelliJ/Maven/Git notes, security check, and trade-offs.',
    content: readmeMd,
  },
  {
    path: 'src/main/java/com/jobboard/JobBoardApp.java',
    label: 'JobBoardApp.java',
    category: 'Main Source',
    language: 'java',
    summary: 'CLI entry point with flag parsing, report formatting, and exit codes.',
    content: jobBoardAppJava,
  },
  {
    path: 'src/main/java/com/jobboard/config/AppConfig.java',
    label: 'AppConfig.java',
    category: 'Main Source',
    language: 'java',
    summary: 'Immutable record loading and bounds-checking config/application.properties.',
    content: appConfigJava,
  },
  {
    path: 'src/main/java/com/jobboard/exception/InvalidInputException.java',
    label: 'InvalidInputException.java',
    category: 'Main Source',
    language: 'java',
    summary: 'Explicit domain exception carrying safe errorCode and field metadata.',
    content: invalidInputExceptionJava,
  },
  {
    path: 'src/main/java/com/jobboard/service/InputHygiene.java',
    label: 'InputHygiene.java',
    category: 'Main Source',
    language: 'java',
    summary: 'Control-character stripping, trimming, length clamping, and salary range validation.',
    content: inputHygieneJava,
  },
  {
    path: 'src/main/java/com/jobboard/service/JobBoardService.java',
    label: 'JobBoardService.java',
    category: 'Main Source',
    language: 'java',
    summary: 'Deterministic 85,000-record seeding, single-pass filter/aggregation, nanoTime profiling.',
    content: jobBoardServiceJava,
  },
  {
    path: 'src/main/java/com/jobboard/model/JobListing.java',
    label: 'JobListing.java',
    category: 'Main Source',
    language: 'java',
    summary: 'Java 21 immutable record representing a single job posting.',
    content: jobListingJava,
  },
  {
    path: 'src/main/java/com/jobboard/model/JobQuery.java',
    label: 'JobQuery.java',
    category: 'Main Source',
    language: 'java',
    summary: 'Query criteria record passed through hygiene before scanning.',
    content: jobQueryJava,
  },
  {
    path: 'src/main/java/com/jobboard/model/DepartmentAggregate.java',
    label: 'DepartmentAggregate.java',
    category: 'Main Source',
    language: 'java',
    summary: 'Per-department count and salary min/avg/max summary record.',
    content: departmentAggregateJava,
  },
  {
    path: 'src/main/java/com/jobboard/model/SeedResult.java',
    label: 'SeedResult.java',
    category: 'Main Source',
    language: 'java',
    summary: 'Seeding measurement record (recordCount, randomSeed, seedMs, budget status).',
    content: seedResultJava,
  },
  {
    path: 'src/main/java/com/jobboard/model/QueryResult.java',
    label: 'QueryResult.java',
    category: 'Main Source',
    language: 'java',
    summary: 'Query response record with defensive immutable list copies and queryMs timing.',
    content: queryResultJava,
  },
  {
    path: 'src/test/java/com/jobboard/JobBoardServiceTest.java',
    label: 'JobBoardServiceTest.java',
    category: 'Tests',
    language: 'java',
    summary: 'JUnit 5 unit, edge-case, determinism, and 85,000-record timing-budget tests.',
    content: jobBoardServiceTestJava,
  },
];
