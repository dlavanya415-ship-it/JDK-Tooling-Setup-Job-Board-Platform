import { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Download } from 'lucide-react';
import {
  DEFAULT_CONFIG,
  JobBoardEngine,
  type QueryResult,
  type SeedResult,
} from './engine/jobBoardEngine';
import { PROJECT_FILES } from './data/projectBundle';
import { ExplorerView } from './components/ExplorerView';
import { SourceBrowserView } from './components/SourceBrowserView';
import { SecurityView } from './components/SecurityView';
import { TradeOffsView } from './components/TradeOffsView';

type TabId = 'explorer' | 'sources' | 'security' | 'tradeoffs';

const NAV_ITEMS: { id: TabId; label: string }[] = [
  { id: 'explorer', label: 'Explorer' },
  { id: 'sources', label: 'Source Files' },
  { id: 'security', label: 'Security' },
  { id: 'tradeoffs', label: 'Trade-Offs' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('explorer');
  const [downloading, setDownloading] = useState(false);

  const engine = useMemo(() => new JobBoardEngine(DEFAULT_CONFIG), []);
  const [seedResult, setSeedResult] = useState<SeedResult | null>(null);
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);

  useEffect(() => {
    const initialSeed = engine.seed();
    setSeedResult(initialSeed);
    const initialQuery = engine.search({
      keyword: 'Senior Java',
      location: '',
      department: '',
      remoteOnly: true,
      minSalaryUsd: 100_000,
      maxSalaryUsd: null,
      limit: DEFAULT_CONFIG.sampleLimit,
    });
    setQueryResult(initialQuery);
  }, [engine]);

  function handleReseed() {
    const next = engine.seed();
    setSeedResult(next);
  }

  async function handleDownloadArchive() {
    setDownloading(true);
    try {
      const zip = new JSZip();
      for (const file of PROJECT_FILES) {
        if (file.path === 'run.sh') {
          zip.file(file.path, file.content, { unixPermissions: '755' });
        } else {
          zip.file(file.path, file.content);
        }
      }
      const blob = await zip.generateAsync({ type: 'blob', platform: 'UNIX' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'job-board-platform-jdk21.zip';
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('explorer')}
            className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Job Board Tooling
          </button>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-blue-700 border-blue-700'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadArchive}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {downloading ? 'Packaging...' : 'Download Project'}
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile"
          className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-2 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-8">
        {activeTab === 'explorer' && (
          <ExplorerView
            engine={engine}
            seedResult={seedResult}
            queryResult={queryResult}
            onReseed={handleReseed}
            onQueryResult={setQueryResult}
          />
        )}
        {activeTab === 'sources' && <SourceBrowserView />}
        {activeTab === 'security' && <SecurityView />}
        {activeTab === 'tradeoffs' && <TradeOffsView />}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500">
          <span>Job Board Platform · Level 29 JDK 21, Maven & JUnit 5</span>
          <span>{PROJECT_FILES.length} Maven & tooling files ready for IntelliJ IDEA and GitHub Actions</span>
        </div>
      </footer>
    </div>
  );
}
