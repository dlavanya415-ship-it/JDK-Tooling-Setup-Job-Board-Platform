/**
 * TypeScript mirror of com.jobboard.service.JobBoardService and InputHygiene
 * so the workbench executes the exact 85,000-record deterministic dataset rules,
 * input hygiene checks, and timing-budget evaluations live in the browser.
 * Note: Measured timings here reflect the browser JS engine, not a JVM run.
 */

export interface AppConfigValues {
  datasetSize: number;
  maxQueryLength: number;
  seedBudgetMs: number;
  queryBudgetMs: number;
  randomSeed: number;
  sampleLimit: number;
}

export const DEFAULT_CONFIG: AppConfigValues = {
  datasetSize: 85_000,
  maxQueryLength: 100,
  seedBudgetMs: 2_000,
  queryBudgetMs: 250,
  randomSeed: 29_021,
  sampleLimit: 5,
};

export interface JobListing {
  id: number;
  title: string;
  company: string;
  location: string;
  department: string;
  employmentType: string;
  remote: boolean;
  salaryUsd: number;
  postedDaysAgo: number;
}

export interface JobQuery {
  keyword: string;
  location: string;
  department: string;
  remoteOnly: boolean;
  minSalaryUsd: number | null;
  maxSalaryUsd: number | null;
  limit: number;
}

export interface DepartmentAggregate {
  department: string;
  count: number;
  averageSalaryUsd: number;
  minSalaryUsd: number;
  maxSalaryUsd: number;
}

export interface SeedResult {
  recordCount: number;
  randomSeed: number;
  seedMs: number;
  seedBudgetMs: number;
  withinBudget: boolean;
}

export interface QueryResult {
  sanitizedQuery: {
    keyword: string;
    location: string;
    department: string;
    remoteOnly: boolean;
    minSalaryUsd: number;
    maxSalaryUsd: number | null;
    limit: number;
  };
  totalMatches: number;
  remoteMatches: number;
  averageSalaryUsd: number;
  minSalaryUsd: number;
  maxSalaryUsd: number;
  departmentBreakdown: DepartmentAggregate[];
  topListings: JobListing[];
  queryMs: number;
  queryBudgetMs: number;
  withinBudget: boolean;
}

export class InvalidInputError extends Error {
  readonly field: string;
  readonly errorCode: string;

  constructor(field: string, errorCode: string, message: string) {
    super(message);
    this.name = 'InvalidInputException';
    this.field = field;
    this.errorCode = errorCode;
  }
}

export const DEPARTMENTS = [
  'Backend',
  'Platform',
  'Data',
  'Security',
  'Design',
  'Frontend',
  'QA',
  'Leadership',
] as const;

const SENIORITIES = [
  'Junior',
  'Associate',
  'Mid-Level',
  'Senior',
  'Staff',
  'Principal',
  'Lead',
] as const;

const ROLES = [
  'Java Backend Engineer',
  'Platform Engineer',
  'Data Engineer',
  'Site Reliability Engineer',
  'Security Engineer',
  'Product Designer',
  'Frontend Engineer',
  'Solutions Architect',
  'Engineering Manager',
  'QA Automation Engineer',
  'Systems Analyst',
  'Analytics Engineer',
] as const;

const COMPANIES = [
  'Northwind Cloud',
  'Kestrel Systems',
  'Harbor Logistics',
  'Redwood FinTech',
  'Boreal Health',
  'Alder Robotics',
  'Summit Retail',
  'Cobalt Security',
  'Meridian Energy',
  'Cinder Media',
  'Verve Commerce',
  'Quarry Data',
] as const;

const LOCATIONS = [
  'Seattle, WA',
  'Austin, TX',
  'New York, NY',
  'Chicago, IL',
  'San Francisco, CA',
  'Boston, MA',
  'Denver, CO',
  'Atlanta, GA',
  'Toronto, ON',
  'London, UK',
  'Berlin, DE',
  'Dublin, IE',
] as const;

const EMPLOYMENT_TYPES = [
  'Full-time',
  'Full-time',
  'Full-time',
  'Contract',
  'Part-time',
] as const;

const MAX_SALARY_USD = 5_000_000;
const MAX_LIMIT = 100;

function isIsoControl(code: number): boolean {
  return (code >= 0x00 && code <= 0x1f) || (code >= 0x7f && code <= 0x9f);
}

function isWhitespace(ch: string): boolean {
  return /\s/.test(ch);
}

export function sanitizeText(raw: string | null | undefined, maxLength: number): string {
  if (maxLength < 1) {
    throw new InvalidInputError(
      'maxQueryLength',
      'INVALID_MAX_LENGTH',
      'Maximum text length must be at least 1.'
    );
  }
  if (!raw) {
    return '';
  }

  let cleaned = '';
  let pendingSpace = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const code = raw.charCodeAt(i);
    if (isWhitespace(ch)) {
      if (cleaned.length > 0) {
        pendingSpace = true;
      }
      continue;
    }
    if (isIsoControl(code)) {
      continue;
    }
    if (pendingSpace) {
      if (cleaned.length >= maxLength) {
        break;
      }
      cleaned += ' ';
      pendingSpace = false;
    }
    if (cleaned.length >= maxLength) {
      break;
    }
    cleaned += ch;
  }

  return cleaned.trim();
}

export function validateRequiredSalary(salaryUsd: number | null | undefined, fieldName: string): number {
  if (salaryUsd === null || salaryUsd === undefined || Number.isNaN(salaryUsd)) {
    throw new InvalidInputError(fieldName, 'SALARY_NULL', `Field '${fieldName}' must not be null.`);
  }
  if (!Number.isInteger(salaryUsd)) {
    throw new InvalidInputError(
      fieldName,
      'INVALID_INTEGER',
      `Field '${fieldName}' must be a valid integer.`
    );
  }
  if (salaryUsd < 0) {
    throw new InvalidInputError(
      fieldName,
      'SALARY_NEGATIVE',
      `Field '${fieldName}' must be zero or greater.`
    );
  }
  if (salaryUsd > MAX_SALARY_USD) {
    throw new InvalidInputError(
      fieldName,
      'SALARY_OUT_OF_RANGE',
      `Field '${fieldName}' exceeds maximum supported bound of ${MAX_SALARY_USD.toLocaleString()} USD.`
    );
  }
  return salaryUsd;
}

export function sanitizeQuery(query: JobQuery, maxQueryLength: number): QueryResult['sanitizedQuery'] {
  const keyword = sanitizeText(query.keyword, maxQueryLength);
  const location = sanitizeText(query.location, maxQueryLength);
  const department = sanitizeText(query.department, maxQueryLength);
  const minSalaryUsd = validateRequiredSalary(query.minSalaryUsd, 'minSalaryUsd');
  const maxSalaryUsd =
    query.maxSalaryUsd === null || query.maxSalaryUsd === undefined
      ? null
      : validateRequiredSalary(query.maxSalaryUsd, 'maxSalaryUsd');

  if (maxSalaryUsd !== null && maxSalaryUsd < minSalaryUsd) {
    throw new InvalidInputError(
      'maxSalaryUsd',
      'SALARY_RANGE_INVERTED',
      "Field 'maxSalaryUsd' must be greater than or equal to 'minSalaryUsd'."
    );
  }

  if (!Number.isInteger(query.limit) || query.limit < 1 || query.limit > MAX_LIMIT) {
    throw new InvalidInputError(
      'limit',
      'LIMIT_OUT_OF_BOUNDS',
      `Result limit must be between 1 and ${MAX_LIMIT}.`
    );
  }

  return {
    keyword,
    location,
    department,
    remoteOnly: Boolean(query.remoteOnly),
    minSalaryUsd,
    maxSalaryUsd,
    limit: query.limit,
  };
}

function departmentBaseSalary(deptIdx: number): number {
  switch (deptIdx) {
    case 0:
      return 118_000;
    case 1:
      return 124_000;
    case 2:
      return 120_000;
    case 3:
      return 126_000;
    case 4:
      return 102_000;
    case 5:
      return 112_000;
    case 6:
      return 94_000;
    default:
      return 148_000;
  }
}

function seniorityBonus(seniority: string): number {
  switch (seniority) {
    case 'Junior':
      return -18_000;
    case 'Associate':
      return -8_000;
    case 'Mid-Level':
      return 6_000;
    case 'Senior':
      return 26_000;
    case 'Staff':
      return 48_000;
    case 'Principal':
      return 68_000;
    default:
      return 52_000;
  }
}

// Fast deterministic PRNG (Mulberry32) mirroring fixed-seed reproducibility in JS.
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface IndexedEntry {
  listing: JobListing;
  searchableLower: string;
  locationLower: string;
  departmentLower: string;
}

function compareTopListings(a: JobListing, b: JobListing): number {
  if (a.salaryUsd !== b.salaryUsd) {
    return b.salaryUsd - a.salaryUsd;
  }
  if (a.postedDaysAgo !== b.postedDaysAgo) {
    return a.postedDaysAgo - b.postedDaysAgo;
  }
  return a.id - b.id;
}

export class JobBoardEngine {
  private readonly config: AppConfigValues;
  private index: IndexedEntry[] = [];
  private lastSeedResult: SeedResult | null = null;

  constructor(config: AppConfigValues = DEFAULT_CONFIG) {
    this.config = config;
  }

  seed(): SeedResult {
    const start = performance.now();
    const rng = createSeededRng(this.config.randomSeed);
    const total = this.config.datasetSize;
    const nextIndex: IndexedEntry[] = new Array(total);

    for (let i = 0; i < total; i++) {
      const deptIdx = Math.floor(rng() * DEPARTMENTS.length);
      const department = DEPARTMENTS[deptIdx];
      const seniority = SENIORITIES[Math.floor(rng() * SENIORITIES.length)];
      const role = ROLES[Math.floor(rng() * ROLES.length)];
      const title = `${seniority} ${role}`;
      const company = COMPANIES[Math.floor(rng() * COMPANIES.length)];
      const location = LOCATIONS[Math.floor(rng() * LOCATIONS.length)];
      const employmentType = EMPLOYMENT_TYPES[Math.floor(rng() * EMPLOYMENT_TYPES.length)];
      const remote = rng() < 0.42;
      const variance = Math.floor(rng() * 45_001) - 10_000;
      const salaryUsd = Math.max(
        45_000,
        Math.floor((departmentBaseSalary(deptIdx) + seniorityBonus(seniority) + variance) / 500) * 500
      );
      const postedDaysAgo = Math.floor(rng() * 60);

      const listing: JobListing = {
        id: i + 1,
        title,
        company,
        location,
        department,
        employmentType,
        remote,
        salaryUsd,
        postedDaysAgo,
      };

      nextIndex[i] = {
        listing,
        searchableLower: `${title} ${company} ${location} ${department}`.toLowerCase(),
        locationLower: location.toLowerCase(),
        departmentLower: department.toLowerCase(),
      };
    }

    this.index = nextIndex;
    const seedMs = performance.now() - start;
    this.lastSeedResult = {
      recordCount: total,
      randomSeed: this.config.randomSeed,
      seedMs,
      seedBudgetMs: this.config.seedBudgetMs,
      withinBudget: seedMs <= this.config.seedBudgetMs,
    };
    return this.lastSeedResult;
  }

  getLastSeedResult(): SeedResult | null {
    return this.lastSeedResult;
  }

  search(rawQuery: JobQuery): QueryResult {
    if (this.index.length === 0) {
      throw new InvalidInputError(
        'dataset',
        'DATASET_NOT_SEEDED',
        'Dataset is empty. Seed records before executing searches.'
      );
    }

    const start = performance.now();
    const sanitized = sanitizeQuery(rawQuery, this.config.maxQueryLength);
    const keywordLower = sanitized.keyword.toLowerCase();
    const locationLower = sanitized.location.toLowerCase();
    const departmentLower = sanitized.department.toLowerCase();
    const hasKeyword = keywordLower.length > 0;
    const hasLocation = locationLower.length > 0;
    const hasDepartment = departmentLower.length > 0;

    let totalMatches = 0;
    let remoteMatches = 0;
    let salarySum = 0;
    let minSalary = Number.MAX_SAFE_INTEGER;
    let maxSalary = 0;

    const deptMap = new Map<
      string,
      { count: number; sum: number; min: number; max: number }
    >();
    const topListings: JobListing[] = [];
    const limit = sanitized.limit;

    for (let i = 0; i < this.index.length; i++) {
      const entry = this.index[i];
      const job = entry.listing;

      if (sanitized.remoteOnly && !job.remote) continue;
      if (job.salaryUsd < sanitized.minSalaryUsd) continue;
      if (sanitized.maxSalaryUsd !== null && job.salaryUsd > sanitized.maxSalaryUsd) continue;
      if (hasDepartment && entry.departmentLower !== departmentLower) continue;
      if (hasLocation && !entry.locationLower.includes(locationLower)) continue;
      if (hasKeyword && !entry.searchableLower.includes(keywordLower)) continue;

      totalMatches++;
      if (job.remote) remoteMatches++;
      salarySum += job.salaryUsd;
      if (job.salaryUsd < minSalary) minSalary = job.salaryUsd;
      if (job.salaryUsd > maxSalary) maxSalary = job.salaryUsd;

      let agg = deptMap.get(job.department);
      if (!agg) {
        agg = { count: 0, sum: 0, min: job.salaryUsd, max: job.salaryUsd };
        deptMap.set(job.department, agg);
      } else {
        if (job.salaryUsd < agg.min) agg.min = job.salaryUsd;
        if (job.salaryUsd > agg.max) agg.max = job.salaryUsd;
      }
      agg.count++;
      agg.sum += job.salaryUsd;

      if (topListings.length < limit) {
        topListings.push(job);
        if (topListings.length === limit) {
          topListings.sort(compareTopListings);
        }
      } else if (compareTopListings(job, topListings[limit - 1]) < 0) {
        topListings[limit - 1] = job;
        topListings.sort(compareTopListings);
      }
    }

    if (topListings.length < limit && topListings.length > 1) {
      topListings.sort(compareTopListings);
    }

    const departmentBreakdown: DepartmentAggregate[] = Array.from(deptMap.entries())
      .map(([department, stats]) => ({
        department,
        count: stats.count,
        averageSalaryUsd: stats.sum / stats.count,
        minSalaryUsd: stats.min,
        maxSalaryUsd: stats.max,
      }))
      .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department));

    const queryMs = performance.now() - start;

    return {
      sanitizedQuery: sanitized,
      totalMatches,
      remoteMatches,
      averageSalaryUsd: totalMatches === 0 ? 0 : salarySum / totalMatches,
      minSalaryUsd: totalMatches === 0 ? 0 : minSalary,
      maxSalaryUsd: totalMatches === 0 ? 0 : maxSalary,
      departmentBreakdown,
      topListings,
      queryMs,
      queryBudgetMs: this.config.queryBudgetMs,
      withinBudget: queryMs <= this.config.queryBudgetMs,
    };
  }
}

export interface HygieneTestCase {
  id: string;
  name: string;
  description: string;
  expected: string;
  run: () => { passed: boolean; actual: string };
}

export function buildHygieneTestCases(maxQueryLength: number): HygieneTestCase[] {
  return [
    {
      id: 'control-chars',
      name: 'Control characters stripped & whitespace collapsed',
      description: 'Input contains NUL, BEL, tab, CR/LF, and unit separator bytes.',
      expected: 'Java Backend Engineer',
      run: () => {
        const dirty = '  \u0000Java\u0007\t\n  Backend\r\nEngineer\u001F  ';
        const actual = sanitizeText(dirty, maxQueryLength);
        return { passed: actual === 'Java Backend Engineer', actual };
      },
    },
    {
      id: 'length-clamp',
      name: 'Oversized query clamped to maxQueryLength',
      description: `Passes 145 'A' characters against maxQueryLength=${maxQueryLength}.`,
      expected: `length === ${maxQueryLength}`,
      run: () => {
        const actualLen = sanitizeText('A'.repeat(145), maxQueryLength).length;
        return {
          passed: actualLen === maxQueryLength,
          actual: `length === ${actualLen}`,
        };
      },
    },
    {
      id: 'null-salary',
      name: 'Null minSalaryUsd rejected',
      description: 'Ensures missing salary fails fast with SALARY_NULL.',
      expected: 'SALARY_NULL',
      run: () => {
        try {
          sanitizeQuery(
            { keyword: 'Java', location: '', department: '', remoteOnly: false, minSalaryUsd: null, maxSalaryUsd: null, limit: 5 },
            maxQueryLength
          );
          return { passed: false, actual: 'No exception thrown' };
        } catch (err) {
          const code = err instanceof InvalidInputError ? err.errorCode : String(err);
          return { passed: code === 'SALARY_NULL', actual: code };
        }
      },
    },
    {
      id: 'negative-salary',
      name: 'Negative minSalaryUsd rejected',
      description: 'Ensures -1 fails fast with SALARY_NEGATIVE.',
      expected: 'SALARY_NEGATIVE',
      run: () => {
        try {
          sanitizeQuery(
            { keyword: 'Java', location: '', department: '', remoteOnly: false, minSalaryUsd: -1, maxSalaryUsd: null, limit: 5 },
            maxQueryLength
          );
          return { passed: false, actual: 'No exception thrown' };
        } catch (err) {
          const code = err instanceof InvalidInputError ? err.errorCode : String(err);
          return { passed: code === 'SALARY_NEGATIVE', actual: code };
        }
      },
    },
    {
      id: 'inverted-range',
      name: 'Inverted salary range rejected',
      description: 'minSalaryUsd=150000 and maxSalaryUsd=100000 must throw SALARY_RANGE_INVERTED.',
      expected: 'SALARY_RANGE_INVERTED',
      run: () => {
        try {
          sanitizeQuery(
            { keyword: 'Java', location: '', department: '', remoteOnly: false, minSalaryUsd: 150_000, maxSalaryUsd: 100_000, limit: 5 },
            maxQueryLength
          );
          return { passed: false, actual: 'No exception thrown' };
        } catch (err) {
          const code = err instanceof InvalidInputError ? err.errorCode : String(err);
          return { passed: code === 'SALARY_RANGE_INVERTED', actual: code };
        }
      },
    },
    {
      id: 'limit-bounds',
      name: 'Out-of-bounds result limit rejected',
      description: 'limit=250 exceeds max bound of 100 and must throw LIMIT_OUT_OF_BOUNDS.',
      expected: 'LIMIT_OUT_OF_BOUNDS',
      run: () => {
        try {
          sanitizeQuery(
            { keyword: 'Java', location: '', department: '', remoteOnly: false, minSalaryUsd: 0, maxSalaryUsd: null, limit: 250 },
            maxQueryLength
          );
          return { passed: false, actual: 'No exception thrown' };
        } catch (err) {
          const code = err instanceof InvalidInputError ? err.errorCode : String(err);
          return { passed: code === 'LIMIT_OUT_OF_BOUNDS', actual: code };
        }
      },
    },
  ];
}

export function buildCliCommand(query: {
  keyword: string;
  location: string;
  department: string;
  remoteOnly: boolean;
  minSalaryRaw: string;
  maxSalaryRaw: string;
  limit: number;
}): string {
  const parts = ['./run.sh'];
  if (query.keyword.trim()) {
    parts.push(`--query "${query.keyword.trim().replace(/"/g, '\\"')}"`);
  }
  if (query.location.trim()) {
    parts.push(`--location "${query.location.trim().replace(/"/g, '\\"')}"`);
  }
  if (query.department) {
    parts.push(`--department "${query.department}"`);
  }
  if (query.remoteOnly) {
    parts.push('--remote');
  }
  if (query.minSalaryRaw.trim()) {
    parts.push(`--min-salary ${query.minSalaryRaw.trim()}`);
  }
  if (query.maxSalaryRaw.trim()) {
    parts.push(`--max-salary ${query.maxSalaryRaw.trim()}`);
  }
  if (query.limit !== DEFAULT_CONFIG.sampleLimit) {
    parts.push(`--limit ${query.limit}`);
  }
  return parts.join(' ');
}
