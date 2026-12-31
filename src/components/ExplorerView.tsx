import { useMemo, useState } from 'react';
import { Check, Copy, Play, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import {
  DEFAULT_CONFIG,
  DEPARTMENTS,
  InvalidInputError,
  JobBoardEngine,
  buildCliCommand,
  sanitizeText,
  type QueryResult,
  type SeedResult,
} from '../engine/jobBoardEngine';

interface ExplorerViewProps {
  engine: JobBoardEngine;
  seedResult: SeedResult | null;
  queryResult: QueryResult | null;
  onReseed: () => void;
  onQueryResult: (result: QueryResult | null) => void;
}

const CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const INTEGER = new Intl.NumberFormat('en-US');

export function ExplorerView({
  engine,
  seedResult,
  queryResult,
  onReseed,
  onQueryResult,
}: ExplorerViewProps) {
  const [keyword, setKeyword] = useState('Senior Java');
  const [location, setLocation] = useState('');
  const [department, setDepartment] = useState('');
  const [remoteOnly, setRemoteOnly] = useState(true);
  const [minSalaryRaw, setMinSalaryRaw] = useState('100000');
  const [maxSalaryRaw, setMaxSalaryRaw] = useState('');
  const [limitRaw, setLimitRaw] = useState('5');
  const [validationError, setValidationError] = useState<{
    errorCode: string;
    field: string;
    message: string;
  } | null>(null);
  const [copiedCli, setCopiedCli] = useState(false);

  const sanitizedPreview = useMemo(
    () => sanitizeText(keyword, DEFAULT_CONFIG.maxQueryLength),
    [keyword]
  );

  const keywordModifiedByHygiene = keyword !== sanitizedPreview && keyword.length > 0;

  const cliCommand = useMemo(
    () =>
      buildCliCommand({
        keyword: sanitizedPreview,
        location,
        department,
        remoteOnly,
        minSalaryRaw,
        maxSalaryRaw,
        limit: Number.parseInt(limitRaw, 10) || DEFAULT_CONFIG.sampleLimit,
      }),
    [sanitizedPreview, location, department, remoteOnly, minSalaryRaw, maxSalaryRaw, limitRaw]
  );

  function executeSearch(override?: {
    keyword?: string;
    location?: string;
    department?: string;
    remoteOnly?: boolean;
    minSalaryRaw?: string;
    maxSalaryRaw?: string;
    limitRaw?: string;
  }) {
    const kw = override?.keyword ?? keyword;
    const loc = override?.location ?? location;
    const dept = override?.department ?? department;
    const remote = override?.remoteOnly ?? remoteOnly;
    const minStr = (override?.minSalaryRaw ?? minSalaryRaw).trim();
    const maxStr = (override?.maxSalaryRaw ?? maxSalaryRaw).trim();
    const limStr = (override?.limitRaw ?? limitRaw).trim();

    const parsedMin = minStr === '' ? null : Number(minStr);
    const parsedMax = maxStr === '' ? null : Number(maxStr);
    const parsedLimit = Number(limStr);

    try {
      const result = engine.search({
        keyword: kw,
        location: loc,
        department: dept,
        remoteOnly: remote,
        minSalaryUsd: parsedMin,
        maxSalaryUsd: parsedMax,
        limit: parsedLimit,
      });
      setValidationError(null);
      onQueryResult(result);
    } catch (err) {
      if (err instanceof InvalidInputError) {
        setValidationError({
          errorCode: err.errorCode,
          field: err.field,
          message: err.message,
        });
      } else {
        setValidationError({
          errorCode: 'UNEXPECTED_ERROR',
          field: 'query',
          message: 'Unable to execute query with the provided inputs.',
        });
      }
    }
  }

  function handleInjectDirtyInput() {
    const dirty = '  \u0000Senior\u0007\t\n  Java\r\nBackend\u001F  ';
    setKeyword(dirty);
    setDepartment('Backend');
    setRemoteOnly(true);
    setMinSalaryRaw('100000');
    setMaxSalaryRaw('300000');
    setLimitRaw('5');
    executeSearch({
      keyword: dirty,
      department: 'Backend',
      remoteOnly: true,
      minSalaryRaw: '100000',
      maxSalaryRaw: '300000',
      limitRaw: '5',
    });
  }

  function handleTestNegativeSalary() {
    setMinSalaryRaw('-1');
    executeSearch({ minSalaryRaw: '-1' });
  }

  function handleResetFilters() {
    setKeyword('');
    setLocation('');
    setDepartment('');
    setRemoteOnly(false);
    setMinSalaryRaw('0');
    setMaxSalaryRaw('');
    setLimitRaw('5');
    executeSearch({
      keyword: '',
      location: '',
      department: '',
      remoteOnly: false,
      minSalaryRaw: '0',
      maxSalaryRaw: '',
      limitRaw: '5',
    });
  }

  async function handleCopyCli() {
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCopiedCli(true);
      window.setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      setCopiedCli(false);
    }
  }

  const maxDeptCount = useMemo(() => {
    if (!queryResult || queryResult.departmentBreakdown.length === 0) return 1;
    return Math.max(...queryResult.departmentBreakdown.map((d) => d.count));
  }, [queryResult]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-slate-500">
            Java 21 · Maven · JUnit 5 · Seed {DEFAULT_CONFIG.randomSeed}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            85,000-Record Job Board Explorer
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Interactive browser mirror of <span className="font-mono text-slate-800">JobBoardService</span> and{' '}
            <span className="font-mono text-slate-800">InputHygiene</span>. Timings below are measured live in your
            browser JS engine against the same timing budgets configured in{' '}
            <span className="font-mono text-slate-800">config/application.properties</span>; run{' '}
            <span className="font-mono text-slate-800">./run.sh</span> locally for JDK 21 JVM measurements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleInjectDirtyInput}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Test Control Chars
          </button>
          <button
            type="button"
            onClick={handleTestNegativeSalary}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Test Negative Salary
          </button>
          <button
            type="button"
            onClick={() => {
              onReseed();
              executeSearch();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Reseed 85,000
          </button>
        </div>
      </div>

      {/* Single-elevation hairline metric strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 bg-white border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">Seeded Dataset</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {seedResult ? INTEGER.format(seedResult.recordCount) : '—'}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            Deterministic seed {DEFAULT_CONFIG.randomSeed}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Seed Time (JS Mirror)</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {seedResult ? `${seedResult.seedMs.toFixed(1)} ms` : '—'}
          </div>
          <div
            className={`mt-0.5 text-xs font-medium ${
              seedResult?.withinBudget ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            Budget {DEFAULT_CONFIG.seedBudgetMs} ms · {seedResult?.withinBudget ? 'Within budget' : 'Over budget'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Query Time (JS Mirror)</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {queryResult ? `${queryResult.queryMs.toFixed(1)} ms` : '—'}
          </div>
          <div
            className={`mt-0.5 text-xs font-medium ${
              queryResult?.withinBudget ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            Budget {DEFAULT_CONFIG.queryBudgetMs} ms · {queryResult?.withinBudget ? 'Within budget' : 'Over budget'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Matched Listings</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {queryResult ? INTEGER.format(queryResult.totalMatches) : '—'}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {queryResult ? `${INTEGER.format(queryResult.remoteMatches)} remote` : 'Run a query'}
          </div>
        </div>

        <div className="p-4 col-span-2 md:col-span-1">
          <div className="text-xs text-slate-500">Average Salary</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {queryResult && queryResult.totalMatches > 0
              ? CURRENCY.format(queryResult.averageSalaryUsd)
              : '—'}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {queryResult && queryResult.totalMatches > 0
              ? `${CURRENCY.format(queryResult.minSalaryUsd)} – ${CURRENCY.format(queryResult.maxSalaryUsd)}`
              : 'No matching rows'}
          </div>
        </div>
      </div>

      {/* Query filter form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          executeSearch();
        }}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="lg:col-span-2">
            <label htmlFor="keyword" className="block text-xs font-medium text-slate-700 mb-1.5">
              Keyword (clamped to {DEFAULT_CONFIG.maxQueryLength} chars)
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="keyword"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="e.g. Senior Java, Platform, Security"
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="location" className="block text-xs font-medium text-slate-700 mb-1.5">
              Location
            </label>
            <input
              id="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Seattle, London..."
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-700"
            />
          </div>

          <div>
            <label htmlFor="department" className="block text-xs font-medium text-slate-700 mb-1.5">
              Department
            </label>
            <select
              id="department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-700"
            >
              <option value="">All departments</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="min-salary" className="block text-xs font-medium text-slate-700 mb-1.5">
              Min Salary (USD)
            </label>
            <input
              id="min-salary"
              type="number"
              value={minSalaryRaw}
              onChange={(e) => setMinSalaryRaw(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-700"
            />
          </div>

          <div>
            <label htmlFor="max-salary" className="block text-xs font-medium text-slate-700 mb-1.5">
              Max Salary (USD)
            </label>
            <input
              id="max-salary"
              type="number"
              value={maxSalaryRaw}
              onChange={(e) => setMaxSalaryRaw(e.target.value)}
              placeholder="Optional"
              className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-700"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-5">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remoteOnly}
                onChange={(e) => setRemoteOnly(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Remote roles only
            </label>

            <div className="inline-flex items-center gap-2 text-sm text-slate-700">
              <label htmlFor="limit-input" className="text-xs font-medium text-slate-600">
                Top N limit
              </label>
              <input
                id="limit-input"
                type="number"
                value={limitRaw}
                onChange={(e) => setLimitRaw(e.target.value)}
                className="w-20 h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-700"
              />
            </div>

            {keywordModifiedByHygiene && (
              <span className="text-xs text-amber-800">
                Sanitized keyword: <span className="font-mono font-medium">"{sanitizedPreview}"</span> ({sanitizedPreview.length} chars)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Run Query
            </button>
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-900"
          >
            <TriangleAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-medium font-mono text-xs">
                InvalidInputException · {validationError.errorCode} · field={validationError.field}
              </div>
              <div className="mt-0.5 text-red-800">{validationError.message}</div>
            </div>
          </div>
        )}
      </form>

      {/* Matching CLI command bar */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 bg-slate-900 text-slate-100 rounded-xl">
        <div className="min-w-0">
          <div className="text-[11px] text-slate-400 mb-0.5">Equivalent local JDK 21 CLI command</div>
          <code className="block text-xs font-mono text-slate-100 truncate">{cliCommand}</code>
        </div>
        <button
          type="button"
          onClick={handleCopyCli}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedCli ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
          {copiedCli ? 'Copied' : 'Copy Command'}
        </button>
      </div>

      {/* Results split: Department Breakdown + Top Listings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Department Aggregation</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Single-pass count and salary summary across matching listings.
            </p>
          </div>
          {!queryResult || queryResult.departmentBreakdown.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No matching records for the current filter criteria.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {queryResult.departmentBreakdown.map((dept) => {
                const widthPct = Math.max(4, (dept.count / maxDeptCount) * 100);
                return (
                  <div key={dept.department} className="px-5 py-3 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-4 text-sm">
                      <span className="font-medium text-slate-900">{dept.department}</span>
                      <span className="font-mono text-xs tabular-nums text-slate-600">
                        {INTEGER.format(dept.count)} roles · avg {CURRENCY.format(dept.averageSalaryUsd)}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-blue-700"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-500">
                      Range {CURRENCY.format(dept.minSalaryUsd)} – {CURRENCY.format(dept.maxSalaryUsd)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Top Matching Listings</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ranked by salary descending, recency ascending, and record ID.
              </p>
            </div>
            {queryResult && (
              <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                Showing {queryResult.topListings.length} of {INTEGER.format(queryResult.totalMatches)}
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <tr>
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Company & Location</th>
                  <th className="py-2.5 px-4">Mode</th>
                  <th className="py-2.5 px-4 text-right">Salary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!queryResult || queryResult.topListings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center text-slate-500">
                      No listings matched the sanitized query. Adjust filters or click Reset.
                    </td>
                  </tr>
                ) : (
                  queryResult.topListings.map((job) => (
                    <tr key={job.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-500">
                        {job.id}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{job.title}</div>
                        <div className="text-xs text-slate-500">
                          {job.department} · {job.employmentType} · {job.postedDaysAgo}d ago
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="text-slate-900">{job.company}</div>
                        <div className="text-xs text-slate-500">{job.location}</div>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {job.remote ? 'Remote' : 'On-site'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {CURRENCY.format(job.salaryUsd)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
