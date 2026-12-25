import { useState } from 'react';
import { Download } from 'lucide-react';
import { downloadProjectZip, PROJECT_FILES } from './data/projectFiles';
import { PortalView } from './components/PortalView';
import { SourceExplorerView } from './components/SourceExplorerView';
import { ArchitectureView } from './components/ArchitectureView';
import { VerificationView } from './components/VerificationView';

type TabKey = 'portal' | 'source' | 'architecture' | 'verification';

const NAV_ITEMS: { key: TabKey; label: string }[] = [
  { key: 'portal', label: 'Portal' },
  { key: 'source', label: 'Source Code' },
  { key: 'architecture', label: 'Architecture' },
  { key: 'verification', label: 'Verification' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('portal');
  const [selectedSourcePath, setSelectedSourcePath] = useState<string>(
    'src/main/java/com/portal/attendance/service/AttendanceBatchService.java'
  );
  const [downloading, setDownloading] = useState(false);

  const handleOpenSourceFile = (path: string) => {
    setSelectedSourcePath(path);
    setActiveTab('source');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadZip = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadProjectZip();
    } finally {
      window.setTimeout(() => setDownloading(false), 300);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Student Attendance JPA
          </a>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.key);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadZip}
            className="hidden sm:inline-flex h-9 items-center gap-2 rounded-md bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading ? 'Packaging...' : 'Download ZIP'}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'portal' && <PortalView onOpenSourceFile={handleOpenSourceFile} />}
        {activeTab === 'source' && (
          <SourceExplorerView
            selectedPath={selectedSourcePath}
            onSelectPath={setSelectedSourcePath}
            onDownloadZip={handleDownloadZip}
          />
        )}
        {activeTab === 'architecture' && (
          <ArchitectureView onOpenSourceFile={handleOpenSourceFile} />
        )}
        {activeTab === 'verification' && (
          <VerificationView onOpenSourceFile={handleOpenSourceFile} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between max-w-[1360px] px-4 sm:px-6 lg:px-8 py-5 text-xs text-slate-500">
          <div>
            Student Attendance Portal · Java 21 · Spring Boot 3.4 · {PROJECT_FILES.length} Maven
            project files
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleOpenSourceFile('README.md')}
              className="hover:text-slate-900 underline underline-offset-2 cursor-pointer"
            >
              README.md
            </button>
            <button
              type="button"
              onClick={() => handleOpenSourceFile('run.sh')}
              className="hover:text-slate-900 underline underline-offset-2 cursor-pointer"
            >
              run.sh
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              className="hover:text-slate-900 underline underline-offset-2 cursor-pointer"
            >
              Download Project ZIP
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
