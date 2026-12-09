import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Home,
  Plus,
  X,
  Star,
  Globe2,
  Lock,
  ExternalLink,
  Search,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Bookmark,
  Layers,
} from 'lucide-react';
import { FuturaClock } from './FuturaClock';

interface BuiltInBrowserViewProps {
  onNotify?: (msg: string) => void;
}

interface BrowserBookmark {
  title: string;
  url: string;
}

type RenderMode = 'proxy' | 'direct';

interface BrowserTab {
  id: string;
  title: string;
  url: string; // 'moon://newtab' or https://...
  history: string[];
  historyIndex: number;
  isLoading: boolean;
  renderMode: RenderMode;
  htmlDoc: string | null;
  textContent: string | null;
  statusCode: number | null;
  latencyMs: number | null;
  error: string | null;
}

const BOOKMARKS_STORAGE_KEY = 'moon_browser_bookmarks_v1';
const NEW_TAB_URL = 'moon://newtab';

const DEFAULT_BOOKMARKS: BrowserBookmark[] = [
  { title: 'Roblox Home', url: 'https://www.roblox.com/home' },
  { title: 'Roblox Charts', url: 'https://www.roblox.com/charts' },
  { title: 'Creator Docs', url: 'https://create.roblox.com/docs' },
  { title: "Kaze's Car Test", url: 'https://www.roblox.com/games/120146302941738/Kazes-Car-Test' },
  { title: 'Roblox Web APIs', url: 'https://github.com/matthewdean/roblox-web-apis' },
  { title: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Roblox' },
  { title: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/' },
  { title: 'DuckDuckGo Lite', url: 'https://lite.duckduckgo.com/lite/' },
];

function createEmptyTab(id?: string): BrowserTab {
  return {
    id: id || `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'New Tab',
    url: NEW_TAB_URL,
    history: [NEW_TAB_URL],
    historyIndex: 0,
    isLoading: false,
    renderMode: 'proxy',
    htmlDoc: null,
    textContent: null,
    statusCode: null,
    latencyMs: null,
    error: null,
  };
}

function normalizeAddressInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === NEW_TAB_URL) return NEW_TAB_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed) && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  return `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(trimmed)}`;
}

function deriveHostLabel(url: string): string {
  if (url === NEW_TAB_URL) return 'New Tab';
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export const BuiltInBrowserView: React.FC<BuiltInBrowserViewProps> = ({ onNotify }) => {
  const [tabs, setTabs] = useState<BrowserTab[]>(() => [createEmptyTab('tab-initial')]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-initial');
  const [addressInput, setAddressInput] = useState<string>('');
  const [bookmarks, setBookmarks] = useState<BrowserBookmark[]>(() => {
    try {
      const saved = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return DEFAULT_BOOKMARKS;
  });

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  useEffect(() => {
    setAddressInput(activeTab.url === NEW_TAB_URL ? '' : activeTab.url);
  }, [activeTab.id, activeTab.url]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
    } catch {
      // Ignore storage error
    }
  }, [bookmarks]);

  const updateTab = useCallback((tabId: string, updater: (prev: BrowserTab) => BrowserTab) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? updater(t) : t)));
  }, []);

  const loadUrlInTab = useCallback(
    async (
      tabId: string,
      targetUrl: string,
      opts: { pushHistory?: boolean; overrideMode?: RenderMode } = {}
    ) => {
      const { pushHistory = true, overrideMode } = opts;

      if (targetUrl === NEW_TAB_URL) {
        updateTab(tabId, (prev) => {
          const nextHistory = pushHistory
            ? [...prev.history.slice(0, prev.historyIndex + 1), NEW_TAB_URL]
            : prev.history;
          return {
            ...prev,
            url: NEW_TAB_URL,
            title: 'New Tab',
            history: nextHistory,
            historyIndex: pushHistory ? nextHistory.length - 1 : prev.historyIndex,
            isLoading: false,
            htmlDoc: null,
            textContent: null,
            statusCode: null,
            latencyMs: null,
            error: null,
          };
        });
        return;
      }

      let activeMode: RenderMode = overrideMode || 'proxy';
      updateTab(tabId, (prev) => {
        activeMode = overrideMode || prev.renderMode;
        const nextHistory = pushHistory
          ? [...prev.history.slice(0, prev.historyIndex + 1), targetUrl]
          : prev.history;
        return {
          ...prev,
          url: targetUrl,
          title: deriveHostLabel(targetUrl),
          renderMode: activeMode,
          history: nextHistory,
          historyIndex: pushHistory ? nextHistory.length - 1 : prev.historyIndex,
          isLoading: activeMode === 'proxy',
          error: null,
          htmlDoc: activeMode === 'direct' ? null : prev.htmlDoc,
          textContent: null,
        };
      });

      if (activeMode === 'direct') {
        return;
      }

      try {
        const res = await fetch(`/api/browser/fetch?url=${encodeURIComponent(targetUrl)}`);
        const data = await res.json();
        if (!res.ok || data.error) {
          updateTab(tabId, (prev) => ({
            ...prev,
            isLoading: false,
            statusCode: data?.status || res.status,
            latencyMs: data?.latencyMs ?? null,
            htmlDoc: null,
            textContent: null,
            error: data?.error || `Failed to load page (HTTP ${res.status})`,
          }));
          return;
        }

        updateTab(tabId, (prev) => ({
          ...prev,
          url: data.finalUrl || targetUrl,
          title: data.title || deriveHostLabel(data.finalUrl || targetUrl),
          isLoading: false,
          statusCode: data.status,
          latencyMs: data.latencyMs,
          htmlDoc: data.isHtml ? data.html || '' : null,
          textContent: data.isHtml ? null : data.text || '',
          error: null,
        }));
      } catch (err: any) {
        updateTab(tabId, (prev) => ({
          ...prev,
          isLoading: false,
          error: err.message || 'Network request failed while loading page.',
        }));
      }
    },
    [updateTab]
  );

  // Handle link navigation clicked inside the sandboxed browser iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== 'MOON_BROWSER_NAVIGATE') return;
      const nextUrl = String(event.data?.url || '').trim();
      if (!/^https?:\/\//i.test(nextUrl)) return;
      loadUrlInTab(activeTab.id, nextUrl, { pushHistory: true });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [activeTab.id, loadUrlInTab]);

  const handleNavigateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolved = normalizeAddressInput(addressInput);
    loadUrlInTab(activeTab.id, resolved, { pushHistory: true });
  };

  const handleBack = () => {
    if (activeTab.historyIndex <= 0) return;
    const nextIdx = activeTab.historyIndex - 1;
    const prevUrl = activeTab.history[nextIdx];
    updateTab(activeTab.id, (prev) => ({ ...prev, historyIndex: nextIdx }));
    loadUrlInTab(activeTab.id, prevUrl, { pushHistory: false });
  };

  const handleForward = () => {
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const nextUrl = activeTab.history[nextIdx];
    updateTab(activeTab.id, (prev) => ({ ...prev, historyIndex: nextIdx }));
    loadUrlInTab(activeTab.id, nextUrl, { pushHistory: false });
  };

  const handleReload = () => {
    loadUrlInTab(activeTab.id, activeTab.url, { pushHistory: false });
  };

  const handleNewTab = () => {
    const next = createEmptyTab();
    setTabs((prev) => [...prev, next]);
    setActiveTabId(next.id);
  };

  const handleCloseTab = (tabId: string) => {
    if (tabs.length === 1) {
      const fresh = createEmptyTab('tab-initial');
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      return;
    }
    const idx = tabs.findIndex((t) => t.id === tabId);
    const remaining = tabs.filter((t) => t.id !== tabId);
    setTabs(remaining);
    if (activeTabId === tabId) {
      const fallback = remaining[Math.max(0, idx - 1)] || remaining[0];
      setActiveTabId(fallback.id);
    }
  };

  const isBookmarked =
    activeTab.url !== NEW_TAB_URL &&
    bookmarks.some((b) => b.url.toLowerCase() === activeTab.url.toLowerCase());

  const handleToggleBookmark = () => {
    if (activeTab.url === NEW_TAB_URL) return;
    if (isBookmarked) {
      setBookmarks((prev) =>
        prev.filter((b) => b.url.toLowerCase() !== activeTab.url.toLowerCase())
      );
      onNotify?.('Removed page from browser bookmarks.');
    } else {
      setBookmarks((prev) => [
        { title: activeTab.title || deriveHostLabel(activeTab.url), url: activeTab.url },
        ...prev,
      ]);
      onNotify?.(`Bookmarked "${activeTab.title || deriveHostLabel(activeTab.url)}".`);
    }
  };

  const handleToggleRenderMode = (nextMode: RenderMode) => {
    if (activeTab.renderMode === nextMode) return;
    loadUrlInTab(activeTab.id, activeTab.url, { pushHistory: false, overrideMode: nextMode });
  };

  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;

  return (
    <div className="space-y-4">
      {/* Main Browser Window Frame */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#282a2d] overflow-hidden flex flex-col min-h-[76vh]">
        {/* Browser Tab Strip */}
        <div className="flex items-center gap-1 px-2 pt-2 bg-neutral-100 dark:bg-[#1e1f22] border-b border-neutral-200 dark:border-neutral-800 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                onClick={() => setActiveTabId(tab.id)}
                className={`group flex items-center justify-between gap-2 min-w-[140px] max-w-[220px] px-3 py-2 rounded-t-xl text-xs cursor-pointer transition-colors border-t border-x ${
                  isActive
                    ? 'bg-white dark:bg-[#282a2d] text-neutral-900 dark:text-neutral-100 border-neutral-200 dark:border-neutral-700 font-semibold'
                    : 'bg-transparent text-neutral-600 dark:text-neutral-400 border-transparent hover:bg-neutral-200/70 dark:hover:bg-[#282a2d]/60'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {tab.isLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--moon-accent)] shrink-0" />
                  ) : (
                    <Globe2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                  )}
                  <span className="truncate">{tab.title || 'New Tab'}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCloseTab(tab.id);
                  }}
                  aria-label={`Close ${tab.title}`}
                  className="p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleNewTab}
            title="New Tab"
            aria-label="Open new browser tab"
            className="p-2 mb-0.5 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-[#303134] rounded-lg transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation & Omnibox Toolbar */}
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#282a2d]">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleBack}
              disabled={!canGoBack}
              aria-label="Back"
              title="Back"
              className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#303134] disabled:opacity-35 disabled:pointer-events-none transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleForward}
              disabled={!canGoForward}
              aria-label="Forward"
              title="Forward"
              className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#303134] disabled:opacity-35 disabled:pointer-events-none transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleReload}
              aria-label="Reload"
              title="Reload"
              className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#303134] transition-colors"
            >
              <RotateCw className={`w-4 h-4 ${activeTab.isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => loadUrlInTab(activeTab.id, NEW_TAB_URL, { pushHistory: true })}
              aria-label="Home"
              title="Start Page & Futura Clock"
              className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#303134] transition-colors"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          {/* Address / Search Bar */}
          <form onSubmit={handleNavigateSubmit} className="flex-1 min-w-[200px] relative flex items-center">
            <div className="absolute left-3 text-neutral-400 pointer-events-none">
              {activeTab.url.startsWith('https://') ? (
                <Lock className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
            </div>
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Enter URL (e.g. roblox.com) or search the web..."
              aria-label="Browser address bar"
              className="w-full h-9 pl-9 pr-10 text-xs font-mono bg-neutral-100 dark:bg-[#303134] text-neutral-900 dark:text-neutral-100 rounded-xl border border-neutral-200 dark:border-neutral-700 focus:outline-none focus:border-[var(--moon-accent)]"
            />
            {activeTab.url !== NEW_TAB_URL && (
              <button
                type="button"
                onClick={handleToggleBookmark}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
                title={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
                className="absolute right-2.5 p-1 text-neutral-400 hover:text-amber-500 transition-colors"
              >
                <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'text-amber-500 fill-current' : ''}`} />
              </button>
            )}
          </form>

          {/* Render Mode & External Launch Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-neutral-100 dark:bg-[#303134] border border-neutral-200 dark:border-neutral-700">
              <button
                type="button"
                onClick={() => handleToggleRenderMode('proxy')}
                title="Sandbox Proxy loads sites that normally block iframe embedding"
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                  activeTab.renderMode === 'proxy'
                    ? 'bg-white dark:bg-[#202124] text-neutral-900 dark:text-neutral-100 font-semibold shadow-2xs'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                Safe Proxy
              </button>
              <button
                type="button"
                onClick={() => handleToggleRenderMode('direct')}
                title="Direct Frame embeds interactive apps directly when the target site permits it"
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                  activeTab.renderMode === 'direct'
                    ? 'bg-white dark:bg-[#202124] text-neutral-900 dark:text-neutral-100 font-semibold shadow-2xs'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                Direct Frame
              </button>
            </div>

            {activeTab.url !== NEW_TAB_URL && (
              <a
                href={activeTab.url}
                target="_blank"
                rel="noopener noreferrer"
                title="Open current URL in system browser tab"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#303134] transition-colors whitespace-nowrap"
              >
                <span>Open</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>

        {/* Bookmarks Strip */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-50/80 dark:bg-[#242629] border-b border-neutral-200 dark:border-neutral-800 overflow-x-auto">
          <Bookmark className="w-3.5 h-3.5 text-neutral-400 shrink-0 mr-1" />
          {bookmarks.map((bm) => (
            <button
              key={bm.url}
              type="button"
              onClick={() => loadUrlInTab(activeTab.id, bm.url, { pushHistory: true })}
              className={`px-2.5 py-1 text-[11px] rounded-lg whitespace-nowrap transition-colors ${
                activeTab.url === bm.url
                  ? 'bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] font-semibold'
                  : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#303134]'
              }`}
            >
              {bm.title}
            </button>
          ))}
        </div>

        {/* Browser Content Viewport */}
        <div className="flex-1 flex flex-col bg-[#f8f9fa] dark:bg-[#202124] min-h-[540px]">
          {activeTab.url === NEW_TAB_URL ? (
            /* Start Page featuring Hero Futura Clock + Search + Quick Sites */
            <div className="flex-1 p-6 sm:p-10 max-w-4xl w-full mx-auto flex flex-col justify-center space-y-6">
              <FuturaClock variant="hero" />

              <form onSubmit={handleNavigateSubmit} className="relative flex items-center">
                <Search className="w-4 h-4 text-neutral-400 absolute left-4 pointer-events-none" />
                <input
                  type="text"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  placeholder="Browse any website or search with DuckDuckGo..."
                  className="w-full h-12 pl-11 pr-28 text-sm bg-white dark:bg-[#282a2d] text-neutral-900 dark:text-neutral-100 rounded-2xl border border-neutral-200 dark:border-neutral-700 focus:outline-none focus:border-[var(--moon-accent)]"
                />
                <button
                  type="submit"
                  className="absolute right-2 px-4 py-2 text-xs font-semibold bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white rounded-xl transition-colors"
                >
                  Navigate
                </button>
              </form>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {bookmarks.slice(0, 8).map((bm) => (
                  <button
                    key={bm.url}
                    type="button"
                    onClick={() => loadUrlInTab(activeTab.id, bm.url, { pushHistory: true })}
                    className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#282a2d] hover:border-[var(--moon-accent)] text-left transition-colors group"
                  >
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate group-hover:text-[var(--moon-accent)] dark:group-hover:text-[var(--moon-accent-light)]">
                      {bm.title}
                    </div>
                    <div className="text-[11px] font-mono text-neutral-400 truncate mt-0.5">
                      {deriveHostLabel(bm.url)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : activeTab.isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 p-10 text-xs text-neutral-500">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--moon-accent)]" />
              <span className="font-mono">{activeTab.url}</span>
            </div>
          ) : activeTab.error ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="max-w-md w-full p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#282a2d] space-y-3 text-center">
                <AlertCircle className="w-7 h-7 text-amber-500 mx-auto" />
                <div className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  Could not render this page inside proxy mode
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  {activeTab.error}
                </p>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleToggleRenderMode('direct')}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-[#303134] text-neutral-800 dark:text-neutral-200"
                  >
                    Try Direct Frame
                  </button>
                  <a
                    href={activeTab.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] text-white"
                  >
                    <span>Open Externally</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          ) : activeTab.renderMode === 'direct' ? (
            <iframe
              key={`direct-${activeTab.id}-${activeTab.url}`}
              src={activeTab.url}
              title={activeTab.title}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              className="w-full flex-1 min-h-[560px] bg-white border-0"
            />
          ) : activeTab.textContent !== null ? (
            <pre className="p-5 text-xs font-mono text-neutral-800 dark:text-neutral-200 overflow-auto flex-1 max-h-[640px] leading-relaxed">
              {activeTab.textContent}
            </pre>
          ) : (
            <iframe
              key={`proxy-${activeTab.id}-${activeTab.url}`}
              srcDoc={activeTab.htmlDoc || ''}
              title={activeTab.title}
              sandbox="allow-scripts allow-forms allow-popups"
              className="w-full flex-1 min-h-[560px] bg-white border-0"
            />
          )}
        </div>

        {/* Status Bar */}
        <div className="px-3.5 py-2 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#242629] flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate font-mono">
              {activeTab.url === NEW_TAB_URL ? 'Moon Start Page' : activeTab.url}
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
            <span className="inline-flex items-center gap-1">
              <Layers className="w-3 h-3" />
              {activeTab.renderMode === 'proxy' ? 'Isolated Proxy' : 'Direct Frame'}
            </span>
            {activeTab.statusCode && (
              <>
                <span aria-hidden="true">·</span>
                <span>HTTP {activeTab.statusCode}</span>
              </>
            )}
            {activeTab.latencyMs !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>{activeTab.latencyMs} ms</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
