import { useState } from 'react';
import { Check, Play, X } from 'lucide-react';
import { DEFAULT_CONFIG, buildHygieneTestCases } from '../engine/jobBoardEngine';

interface ExecutedCase {
  id: string;
  name: string;
  description: string;
  expected: string;
  actual: string;
  passed: boolean;
}

const SECURITY_CONTROLS = [
  {
    control: 'Control-character stripping',
    implementation:
      'InputHygiene.sanitizeText() removes ISO/ASCII control characters (U+0000..U+001F, U+007F..U+009F), collapses whitespace to single spaces, and trims ends.',
    riskMitigated: 'Log injection, terminal escape sequences, and invisible token mismatches.',
  },
  {
    control: 'Strict length clamping',
    implementation:
      'Text filters are clamped to jobboard.query.maxLength (default 100, AppConfig hard ceiling 512) during character iteration.',
    riskMitigated: 'Unbounded memory allocation and CPU amplification from oversized input.',
  },
  {
    control: 'Numeric & range validation',
    implementation:
      'Rejects null, negative, >5,000,000 USD, or inverted salary ranges (max < min) and limits outside 1..100.',
    riskMitigated: 'Integer overflow, invalid business state, and silent filter bypasses.',
  },
  {
    control: 'Safe structured error handling',
    implementation:
      'InvalidInputException reports static messages with field and errorCode metadata; raw untrusted input is never echoed.',
    riskMitigated: 'Reflected injection and leakage of internal stack or path details.',
  },
  {
    control: 'Zero hardcoded secrets',
    implementation:
      'No API keys, passwords, tokens, or connection strings appear in Java sources, pom.xml, application.properties, or CI.',
    riskMitigated: 'Credential exposure in public or shared Git repositories.',
  },
  {
    control: 'CI least privilege',
    implementation:
      '.github/workflows/ci.yml declares permissions: contents: read and invokes Maven in batch mode (-B -ntp).',
    riskMitigated: 'Excessive GitHub Actions token scope.',
  },
];

const CONFIG_ROWS = [
  { key: 'jobboard.dataset.size', value: String(DEFAULT_CONFIG.datasetSize), bound: '1 .. 2,000,000', role: 'Deterministic record count' },
  { key: 'jobboard.query.maxLength', value: String(DEFAULT_CONFIG.maxQueryLength), bound: '1 .. 512', role: 'Max length for sanitized text filters' },
  { key: 'jobboard.timing.seedBudgetMs', value: `${DEFAULT_CONFIG.seedBudgetMs} ms`, bound: '1 .. 60,000 ms', role: 'Upper ceiling for seedMs' },
  { key: 'jobboard.timing.queryBudgetMs', value: `${DEFAULT_CONFIG.queryBudgetMs} ms`, bound: '1 .. 60,000 ms', role: 'Upper ceiling for queryMs' },
  { key: 'jobboard.seed.randomSeed', value: String(DEFAULT_CONFIG.randomSeed), bound: 'long integer', role: 'Reproducible PRNG seed' },
  { key: 'jobboard.sample.limit', value: String(DEFAULT_CONFIG.sampleLimit), bound: '1 .. 100', role: 'Default top-N CLI sample count' },
];

export function SecurityView() {
  const [results, setResults] = useState<ExecutedCase[]>(() =>
    buildHygieneTestCases(DEFAULT_CONFIG.maxQueryLength).map((tc) => {
      const outcome = tc.run();
      return {
        id: tc.id,
        name: tc.name,
        description: tc.description,
        expected: tc.expected,
        actual: outcome.actual,
        passed: outcome.passed,
      };
    })
  );

  function rerunSuite() {
    setResults(
      buildHygieneTestCases(DEFAULT_CONFIG.maxQueryLength).map((tc) => {
        const outcome = tc.run();
        return {
          id: tc.id,
          name: tc.name,
          description: tc.description,
          expected: tc.expected,
          actual: outcome.actual,
          passed: outcome.passed,
        };
      })
    );
  }

  const passCount = results.filter((r) => r.passed).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            Security check · Input bounds · Safe errors · Zero hardcoded secrets
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            Security & Input Hygiene Verification
          </h1>
          <p className="text-sm text-slate-600">
            Browser-side execution of the exact validation rules tested by{' '}
            <span className="font-mono text-slate-800">JobBoardServiceTest</span>, paired with the full security
            checklist and externalized configuration bounds.
          </p>
        </div>

        <button
          type="button"
          onClick={rerunSuite}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          Re-run Hygiene Checks
        </button>
      </div>

      {/* Hygiene Edge-Case Test Runner */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-baseline justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Edge-Case Validation Suite</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live JS mirror of InputHygiene and InvalidInputException assertions.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-emerald-700 font-medium whitespace-nowrap">
            {passCount} / {results.length} passed
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Test Case</th>
                <th className="py-2.5 px-4">Expected</th>
                <th className="py-2.5 px-4">Actual</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {results.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{item.name}</div>
                    <div className="text-xs text-slate-500">{item.description}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">{item.expected}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-900">{item.actual}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        item.passed ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {item.passed ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {item.passed ? 'Pass' : 'Fail'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Security Check Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Security Check Report</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Controls enforced across CLI input parsing, configuration loading, and CI automation.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-2.5 px-4 w-56">Control</th>
                <th className="py-2.5 px-4">Implementation</th>
                <th className="py-2.5 px-4 w-72">Risk Mitigated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SECURITY_CONTROLS.map((row) => (
                <tr key={row.control}>
                  <td className="py-3 px-4 font-medium text-slate-900 align-top">{row.control}</td>
                  <td className="py-3 px-4 text-slate-700 align-top">{row.implementation}</td>
                  <td className="py-3 px-4 text-slate-600 align-top">{row.riskMitigated}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Externalized Config Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Externalized Config Bounds</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Loaded from <span className="font-mono">config/application.properties</span> into immutable record{' '}
            <span className="font-mono">AppConfig</span>.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Property Key</th>
                <th className="py-2.5 px-4 text-right">Default</th>
                <th className="py-2.5 px-4">Accepted Range</th>
                <th className="py-2.5 px-4">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {CONFIG_ROWS.map((row) => (
                <tr key={row.key}>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-900">{row.key}</td>
                  <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-right text-slate-900">
                    {row.value}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600">{row.bound}</td>
                  <td className="py-2.5 px-4 text-slate-700">{row.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
