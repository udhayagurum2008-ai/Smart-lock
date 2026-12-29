import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import {
  ANDROID_PROJECT_FILES,
  type AndroidFileCategory,
  type AndroidSourceFile,
} from '../androidProject';

interface AndroidSourceExplorerProps {
  onDownloadZip: () => void;
}

const CATEGORIES: Array<'All' | AndroidFileCategory> = [
  'All',
  'Build & Manifest',
  'Security & Data',
  'Locking Service',
  'UI & Compose',
];

export function AndroidSourceExplorer({ onDownloadZip }: AndroidSourceExplorerProps) {
  const [selectedPath, setSelectedPath] = useState<string>(
    'app/src/main/java/com/safelock/app/service/AppLockService.kt'
  );
  const [category, setCategory] = useState<'All' | AndroidFileCategory>('All');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ANDROID_PROJECT_FILES.filter((file) => {
      if (category !== 'All' && file.category !== category) return false;
      if (q && !file.path.toLowerCase().includes(q) && !file.summary.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [category, query]);

  const activeFile: AndroidSourceFile =
    ANDROID_PROJECT_FILES.find((f) => f.path === selectedPath) ?? ANDROID_PROJECT_FILES[0];

  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Native Android Kotlin Source
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {ANDROID_PROJECT_FILES.length} complete files · Kotlin 2.0 · Jetpack Compose Material 3 · minSdk 26 · targetSdk 35 · Offline only
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <Download size={16} />
          <span>Download Gradle Project (.zip)</span>
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              category === cat
                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* File Tree + Code Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900">
        {/* Sidebar */}
        <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col max-h-[340px] lg:max-h-[680px]">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Filter Android source files"
                placeholder="Filter files..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredFiles.map((file) => {
              const parts = file.path.split('/');
              const baseName = parts[parts.length - 1] ?? file.path;
              const displayName =
                baseName === 'build.gradle.kts' && parts.length > 1
                  ? `${parts[parts.length - 2]}/${baseName}`
                  : baseName;
              const isSelected = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <FileCode2
                    size={15}
                    className={`shrink-0 mt-0.5 ${
                      isSelected ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{displayName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {file.category}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Code Pane */}
        <div className="flex flex-col min-w-0 max-h-[680px]">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
            <div className="min-w-0">
              <p className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeFile.path}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeFile.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
            >
              {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              <span>{copied ? 'Copied' : 'Copy file'}</span>
            </button>
          </div>

          <div className="overflow-auto flex-1 bg-slate-950 text-slate-100 p-4 font-mono text-xs leading-relaxed">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx}>
                    <td className="select-none pr-4 text-right text-slate-500 align-top tabular-nums w-10">
                      {idx + 1}
                    </td>
                    <td className="whitespace-pre text-slate-100">{line || ' '}</td>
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
