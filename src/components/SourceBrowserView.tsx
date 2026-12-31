import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { PROJECT_FILES, type ProjectFileCategory } from '../data/projectBundle';

const CATEGORY_ORDER: ProjectFileCategory[] = [
  'Build & Tooling',
  'Config & Docs',
  'Main Source',
  'Tests',
];

export function SourceBrowserView() {
  const [selectedPath, setSelectedPath] = useState<string>('pom.xml');
  const [copied, setCopied] = useState(false);

  const activeFile = useMemo(
    () => PROJECT_FILES.find((file) => file.path === selectedPath) ?? PROJECT_FILES[0],
    [selectedPath]
  );

  const lines = useMemo(() => activeFile.content.replace(/\r\n/g, '\n').split('\n'), [activeFile]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleDownloadFile() {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.label;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="max-w-3xl space-y-1.5">
        <p className="text-xs font-medium text-slate-500">
          {PROJECT_FILES.length} real workspace files · Maven standard directory layout
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Project Source & Tooling Files
        </h1>
        <p className="text-sm text-slate-600">
          Inspect, copy, or download individual files, or use <span className="font-medium text-slate-900">Download Project</span>{' '}
          in the top bar to export the complete IntelliJ-ready Maven archive.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
          {CATEGORY_ORDER.map((category) => {
            const files = PROJECT_FILES.filter((file) => file.category === category);
            return (
              <div key={category} className="p-3">
                <div className="px-2 pb-1.5 text-xs font-semibold text-slate-500">
                  {category}
                </div>
                <ul className="space-y-0.5">
                  {files.map((file) => {
                    const isSelected = file.path === activeFile.path;
                    return (
                      <li key={file.path}>
                        <button
                          type="button"
                          onClick={() => setSelectedPath(file.path)}
                          className={`w-full text-left px-2.5 py-2 rounded-md text-xs font-mono transition-colors truncate cursor-pointer ${
                            isSelected
                              ? 'bg-blue-50 text-blue-800 font-medium'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                          title={file.path}
                        >
                          {file.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </aside>

        <div className="lg:col-span-8 xl:col-span-9 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="font-mono text-sm font-medium text-slate-900 truncate">
                {activeFile.path}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {activeFile.summary} · {lines.length} lines
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownloadFile}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Save File
              </button>
            </div>
          </div>

          <div className="bg-slate-950 text-slate-100 overflow-x-auto max-h-[640px] overflow-y-auto">
            <table className="w-full text-xs font-mono leading-relaxed">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/70">
                    <td className="select-none text-right align-top pl-4 pr-3 py-0.5 text-slate-500 tabular-nums w-12">
                      {idx + 1}
                    </td>
                    <td className="pr-5 py-0.5 whitespace-pre text-slate-100">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
