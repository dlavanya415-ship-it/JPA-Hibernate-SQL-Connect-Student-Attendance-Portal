import { useMemo, useState, type ReactNode } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import {
  downloadSingleFile,
  PROJECT_FILES,
  type CodeLanguage,
  type ProjectCategory,
  type ProjectFile,
} from '../data/projectFiles';

interface SourceExplorerViewProps {
  selectedPath: string;
  onSelectPath: (path: string) => void;
  onDownloadZip: () => void;
}

const CATEGORIES: ProjectCategory[] = [
  'Build & CI',
  'Configuration',
  'Domain & Data',
  'Service & Web',
  'DTOs',
  'Tests & Docs',
];

const JAVA_KEYWORDS = new Set([
  'package', 'import', 'public', 'private', 'protected', 'class', 'interface', 'enum',
  'record', 'extends', 'implements', 'return', 'new', 'if', 'else', 'for', 'while',
  'switch', 'case', 'default', 'try', 'catch', 'throw', 'throws', 'final', 'static',
  'void', 'boolean', 'int', 'long', 'double', 'float', 'null', 'true', 'false', 'this',
  'super', 'var',
]);

function highlightLine(line: string, language: CodeLanguage): ReactNode {
  const trimmed = line.trimStart();

  if (language === 'java') {
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('*/')) {
      return <span className="text-slate-500">{line}</span>;
    }
    const tokens = line.split(/("(?:\\.|[^"\\])*"|@[A-Za-z_]\w*|\b[A-Za-z_]\w*\b)/g);
    return tokens.map((tok, i) => {
      if (!tok) return null;
      if (tok.startsWith('"')) {
        return <span key={i} className="text-emerald-300">{tok}</span>;
      }
      if (tok.startsWith('@')) {
        return <span key={i} className="text-amber-300">{tok}</span>;
      }
      if (JAVA_KEYWORDS.has(tok)) {
        return <span key={i} className="text-sky-300">{tok}</span>;
      }
      return <span key={i}>{tok}</span>;
    });
  }

  if (language === 'yaml') {
    if (trimmed.startsWith('#')) {
      return <span className="text-slate-500">{line}</span>;
    }
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && !trimmed.startsWith('-')) {
      return (
        <>
          <span className="text-sky-300">{line.slice(0, colonIdx + 1)}</span>
          <span className="text-emerald-200">{line.slice(colonIdx + 1)}</span>
        </>
      );
    }
    return line;
  }

  if (language === 'bash' && trimmed.startsWith('#')) {
    return <span className="text-slate-500">{line}</span>;
  }

  if (language === 'markdown' && trimmed.startsWith('#')) {
    return <span className="text-sky-300 font-semibold">{line}</span>;
  }

  if (language === 'xml') {
    const tokens = line.split(/(<\/?[A-Za-z0-9:._-]+|\/?>)/g);
    return tokens.map((tok, i) => {
      if (/^<\/?[A-Za-z0-9:._-]+$/.test(tok) || tok === '>' || tok === '/>') {
        return <span key={i} className="text-sky-300">{tok}</span>;
      }
      return <span key={i}>{tok}</span>;
    });
  }

  return line;
}

export function SourceExplorerView({
  selectedPath,
  onSelectPath,
  onDownloadZip,
}: SourceExplorerViewProps) {
  const [filterText, setFilterText] = useState('');
  const [copied, setCopied] = useState(false);

  const activeFile: ProjectFile = useMemo(() => {
    return PROJECT_FILES.find((f) => f.path === selectedPath) ?? PROJECT_FILES[0];
  }, [selectedPath]);

  const filteredFiles = useMemo(() => {
    const needle = filterText.trim().toLowerCase();
    if (!needle) return PROJECT_FILES;
    return PROJECT_FILES.filter(
      (f) =>
        f.name.toLowerCase().includes(needle) ||
        f.path.toLowerCase().includes(needle) ||
        f.summary.toLowerCase().includes(needle)
    );
  }, [filterText]);

  const lines = useMemo(() => activeFile.content.replace(/\n$/, '').split('\n'), [activeFile]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be restricted in sandbox
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Maven Project · {PROJECT_FILES.length} files · Java 21
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Source Code Explorer
          </h1>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="h-3.5 w-3.5" />
          Download Full Maven ZIP
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar file tree */}
        <aside className="lg:col-span-4 xl:col-span-3 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="p-3 border-b border-slate-200">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter project files..."
                aria-label="Filter project files"
                className="h-8 w-full rounded-md border border-slate-300 bg-white pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          <div className="max-h-[680px] overflow-y-auto divide-y divide-slate-100">
            {CATEGORIES.map((category) => {
              const items = filteredFiles.filter((f) => f.category === category);
              if (items.length === 0) return null;
              return (
                <div key={category} className="py-2">
                  <div className="px-3 py-1 text-xs font-semibold text-slate-500">
                    {category}
                  </div>
                  <div className="space-y-0.5 px-1.5">
                    {items.map((file) => {
                      const isActive = file.path === activeFile.path;
                      return (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => onSelectPath(file.path)}
                          className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-blue-50 text-blue-800 font-semibold'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <FileCode2
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive ? 'text-blue-700' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate font-mono">{file.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {filteredFiles.length === 0 && (
              <div className="p-4 text-xs text-slate-500">No files match your filter.</div>
            )}
          </div>
        </aside>

        {/* Code Viewer */}
        <div className="lg:col-span-8 xl:col-span-9 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 px-4 py-3">
            <div className="min-w-0 space-y-0.5">
              <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                {activeFile.path}
              </div>
              <div className="text-xs text-slate-500">{activeFile.summary}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => downloadSingleFile(activeFile)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Save File
              </button>
            </div>
          </div>

          <div className="bg-slate-950 text-slate-100 overflow-x-auto max-h-[680px] overflow-y-auto">
            <table className="w-full border-collapse font-mono text-xs leading-5">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/80">
                    <td className="select-none px-4 py-0.5 text-right text-slate-600 w-12 align-top tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="pr-6 py-0.5 whitespace-pre text-slate-100">
                      {line.length > 0 ? highlightLine(line, activeFile.language) : ' '}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
            <span className="tabular-nums">{lines.length} lines</span>
            <span>{activeFile.language.toUpperCase()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
