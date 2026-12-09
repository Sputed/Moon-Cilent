import React, { useState, useEffect, useMemo } from 'react';
import {
  Code2,
  Play,
  RefreshCw,
  Search,
  ExternalLink,
  Copy,
  Check,
  Activity,
  Loader2,
  Terminal,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Globe2,
} from 'lucide-react';
import {
  RobloxWebApiCatalogResponse,
  RobloxWebApiProbeResult,
  RobloxWebApiSite,
} from '../types/launcher';
import {
  fetchRobloxWebApisCatalog,
  fetchRobloxWebApisHealth,
  probeRobloxWebApi,
} from '../utils/robloxApi';

interface RobloxWebApisViewProps {
  onNotify?: (msg: string) => void;
}

interface ProbePreset {
  label: string;
  host: string;
  path: string;
}

const PROBE_PRESETS: ProbePreset[] = [
  { label: 'Users v1', host: 'users.roblox.com', path: '/v1/users/1' },
  { label: 'Game Servers', host: 'games.roblox.com', path: '/v1/games/189707/servers/Public?limit=10' },
  { label: 'Windows Player Version', host: 'clientsettingscdn.roblox.com', path: '/v2/client-version/WindowsPlayer' },
  { label: 'Game Pass Info', host: 'apis.roblox.com', path: '/game-passes/v1/game-passes/9209231/product-info' },
  { label: 'Games Autocomplete', host: 'apis.roblox.com', path: '/games-autocomplete/v1/get-suggestion/blox' },
  { label: 'Profile Games JSON', host: 'www.roblox.com', path: '/users/profile/playergames-json?userId=261' },
  { label: 'Avatar Rules', host: 'avatar.roblox.com', path: '/v1/avatar-rules' },
  { label: 'Setup Version', host: 'setup.rbxcdn.com', path: '/version' },
  { label: 'Badges v1', host: 'badges.roblox.com', path: '/v1/badges/2124455188' },
  { label: 'Catalog v1', host: 'catalog.roblox.com', path: '/v1/categories' },
];

type HealthEntry = {
  host: string;
  status: 'operational' | 'degraded';
  statusCode: number;
  latencyMs: number;
};

export const RobloxWebApisView: React.FC<RobloxWebApisViewProps> = ({ onNotify }) => {
  const [catalog, setCatalog] = useState<RobloxWebApiCatalogResponse | null>(null);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [isSyncingGitHub, setIsSyncingGitHub] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [filterText, setFilterText] = useState('');

  // Live GET explorer state
  const [selectedHost, setSelectedHost] = useState('users.roblox.com');
  const [requestPath, setRequestPath] = useState('/v1/users/1');
  const [isProbing, setIsProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<RobloxWebApiProbeResult | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  // Batch health status per host
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [healthTestedAt, setHealthTestedAt] = useState<number | null>(null);
  const [healthByHost, setHealthByHost] = useState<Record<string, HealthEntry>>({});

  const loadCatalog = async (refresh: boolean = false) => {
    if (refresh) {
      setIsSyncingGitHub(true);
    } else {
      setIsLoadingCatalog(true);
    }
    setCatalogError(null);
    try {
      const data = await fetchRobloxWebApisCatalog(refresh);
      setCatalog(data);
      if (refresh) {
        onNotify?.(
          data.syncedFromGitHub
            ? `Synced ${data.totalSites} Roblox API domains from matthewdean/roblox-web-apis.`
            : `Loaded ${data.totalSites} Roblox API domains.`
        );
      }
    } catch (err: any) {
      setCatalogError(err.message || 'Could not load Roblox Web APIs catalog.');
    } finally {
      setIsLoadingCatalog(false);
      setIsSyncingGitHub(false);
    }
  };

  useEffect(() => {
    loadCatalog(false);
    runProbe('users.roblox.com', '/v1/users/1');
  }, []);

  const runProbe = async (host: string, path: string) => {
    const cleanHost = host.trim();
    const cleanPath = path.trim().startsWith('/') ? path.trim() : `/${path.trim()}`;
    setSelectedHost(cleanHost);
    setRequestPath(cleanPath);
    setIsProbing(true);
    setProbeError(null);
    try {
      const res = await probeRobloxWebApi(cleanHost, cleanPath);
      setProbeResult(res);
    } catch (err: any) {
      setProbeError(err.message || 'Live GET probe failed.');
    } finally {
      setIsProbing(false);
    }
  };

  const handleRunHealthCheck = async () => {
    setIsCheckingHealth(true);
    try {
      const health = await fetchRobloxWebApisHealth();
      const map: Record<string, HealthEntry> = {};
      for (const item of health.results || []) {
        map[item.host] = item;
      }
      setHealthByHost(map);
      setHealthTestedAt(health.testedAt);
      const okCount = (health.results || []).filter((r) => r.status === 'operational').length;
      onNotify?.(`Probed ${health.results.length} public Roblox APIs (${okCount} operational).`);
    } catch (err: any) {
      onNotify?.(err.message || 'Health probe failed.');
    } finally {
      setIsCheckingHealth(false);
    }
  };

  const handleCopyResponse = async () => {
    if (!probeResult) return;
    const text =
      typeof probeResult.data === 'string'
        ? probeResult.data
        : JSON.stringify(probeResult.data ?? probeResult, null, 2);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedJson(true);
        setTimeout(() => setCopiedJson(false), 2000);
        onNotify?.('Copied API response to clipboard.');
      }
    } catch {
      onNotify?.('Clipboard permission blocked in browser preview.');
    }
  };

  const filteredSites = useMemo(() => {
    const sites = catalog?.sites || [];
    const q = filterText.trim().toLowerCase();
    return sites.filter((site) => {
      if (selectedCategory !== 'All' && site.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        site.host.toLowerCase().includes(q) ||
        site.category.toLowerCase().includes(q) ||
        site.description.toLowerCase().includes(q) ||
        (site.samplePath && site.samplePath.toLowerCase().includes(q))
      );
    });
  }, [catalog, selectedCategory, filterText]);

  const healthEntries = Object.values(healthByHost);
  const operationalCount = healthEntries.filter((h) => h.status === 'operational').length;

  const formattedPayload = useMemo(() => {
    if (!probeResult) return '';
    if (typeof probeResult.data === 'string') return probeResult.data;
    try {
      return JSON.stringify(probeResult.data ?? { error: probeResult.error }, null, 2);
    } catch {
      return String(probeResult.data ?? '');
    }
  }, [probeResult]);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] flex items-center justify-center">
              <Code2 className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              Roblox Web APIs Directory
            </h1>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
            <span className="font-mono tabular-nums font-semibold text-neutral-800 dark:text-neutral-200">
              {catalog ? `${catalog.totalSites} API domains` : 'Loading catalog...'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {catalog ? `${catalog.testableCount} public GET probes` : 'Allowlisted proxy'}
            </span>
            {catalog?.syncedFromGitHub && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  GitHub synced
                </span>
              </>
            )}
            {healthEntries.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                  {operationalCount}/{healthEntries.length} operational
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunHealthCheck}
            disabled={isCheckingHealth}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] disabled:opacity-60 text-white transition-colors shadow-2xs"
          >
            {isCheckingHealth ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Activity className="w-3.5 h-3.5" />
            )}
            <span>{isCheckingHealth ? 'Probing APIs...' : 'Check Live Health'}</span>
          </button>

          <button
            type="button"
            onClick={() => loadCatalog(true)}
            disabled={isSyncingGitHub}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-white dark:bg-[#282a2d] hover:bg-neutral-100 dark:hover:bg-[#303134] text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingGitHub ? 'animate-spin' : ''}`} />
            <span>Sync GitHub Catalog</span>
          </button>

          <a
            href={catalog?.sourceRepo || 'https://github.com/matthewdean/roblox-web-apis'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-white dark:bg-[#282a2d] hover:bg-neutral-100 dark:hover:bg-[#303134] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 transition-colors"
          >
            <span>Source Repo</span>
            <ExternalLink className="w-3 h-3 text-neutral-400" />
          </a>

          <a
            href={catalog?.openCloudDocsUrl || 'https://create.roblox.com/docs/cloud'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-white dark:bg-[#282a2d] hover:bg-neutral-100 dark:hover:bg-[#303134] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-[var(--moon-accent)]" />
            <span>Cloud Docs</span>
          </a>
        </div>
      </div>

      {/* Live GET API Explorer */}
      <section className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#282a2d] overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-neutral-50/70 dark:bg-[#242629]">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)]" />
            <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              Live GET API Explorer
            </h2>
            <span className="text-xs text-neutral-400 dark:text-neutral-500">
              Allowlisted proxy for official Roblox REST &amp; Open Cloud endpoints
            </span>
          </div>

          {probeResult && (
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
              <span
                className={`font-semibold ${
                  probeResult.ok
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                HTTP {probeResult.status || 'ERR'} {probeResult.statusText || ''}
              </span>
              <span className="text-neutral-400" aria-hidden="true">
                ·
              </span>
              <span className="text-neutral-600 dark:text-neutral-300">
                {probeResult.latencyMs} ms
              </span>
            </div>
          )}
        </div>

        <div className="p-4 space-y-3">
          {/* Request Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runProbe(selectedHost, requestPath);
            }}
            className="flex flex-col md:flex-row gap-2"
          >
            <select
              value={selectedHost}
              onChange={(e) => {
                const nextHost = e.target.value;
                setSelectedHost(nextHost);
                const matched = catalog?.sites.find((s) => s.host === nextHost);
                if (matched?.samplePath) {
                  setRequestPath(matched.samplePath);
                }
              }}
              aria-label="Roblox API Host"
              className="md:w-72 h-10 px-3 text-xs font-mono bg-neutral-100 dark:bg-[#303134] text-neutral-900 dark:text-neutral-100 rounded-xl border border-neutral-200 dark:border-neutral-700 focus:outline-none focus:border-[var(--moon-accent)]"
            >
              {(catalog?.sites || [{ host: 'users.roblox.com' } as RobloxWebApiSite]).map((site) => (
                <option key={site.host} value={site.host}>
                  https://{site.host}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={requestPath}
              onChange={(e) => setRequestPath(e.target.value)}
              placeholder="/v1/users/1"
              aria-label="Endpoint path"
              className="flex-1 h-10 px-3.5 text-xs font-mono bg-neutral-100 dark:bg-[#303134] text-neutral-900 dark:text-neutral-100 rounded-xl border border-neutral-200 dark:border-neutral-700 focus:outline-none focus:border-[var(--moon-accent)]"
            />

            <button
              type="submit"
              disabled={isProbing}
              className="h-10 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-[var(--moon-accent)] hover:bg-[var(--moon-accent-hover)] disabled:opacity-60 text-white rounded-xl transition-colors shrink-0"
            >
              {isProbing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>Run Request</span>
            </button>
          </form>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 mr-1">
              Presets:
            </span>
            {PROBE_PRESETS.map((preset) => {
              const isCurrent = selectedHost === preset.host && requestPath === preset.path;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => runProbe(preset.host, preset.path)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors ${
                    isCurrent
                      ? 'bg-[var(--moon-accent-tint)] dark:bg-[var(--moon-accent-soft)] text-[var(--moon-accent)] dark:text-[var(--moon-accent-light)] border-[var(--moon-accent)]/40 font-semibold'
                      : 'bg-neutral-50 dark:bg-[#303134] text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-[#3c4043]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Response Viewer */}
          {probeError && (
            <div className="p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{probeError}</span>
            </div>
          )}

          {probeResult && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#1e1f22] overflow-hidden">
              <div className="px-3 py-2 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 text-[11px]">
                <div className="font-mono text-neutral-500 dark:text-neutral-400 truncate">
                  GET {probeResult.url}
                  {probeResult.contentType ? ` · ${probeResult.contentType}` : ''}
                </div>
                <button
                  type="button"
                  onClick={handleCopyResponse}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 rounded-lg transition-colors shrink-0"
                >
                  {copiedJson ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3.5 text-xs font-mono text-neutral-800 dark:text-neutral-200 overflow-x-auto max-h-72 leading-relaxed">
                {formattedPayload || '(Empty response body)'}
              </pre>
            </div>
          )}
        </div>
      </section>

      {/* Catalog Search & Category Filter */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter domains by host, description, or category..."
              className="w-full h-10 pl-10 pr-4 text-xs bg-white dark:bg-[#282a2d] text-neutral-900 dark:text-neutral-100 rounded-xl border border-neutral-200 dark:border-neutral-700 focus:outline-none focus:border-[var(--moon-accent)]"
            />
          </div>

          <div className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
            Showing {filteredSites.length} of {catalog?.totalSites ?? 0} sites
            {healthTestedAt
              ? ` · Health checked ${new Date(healthTestedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : ''}
          </div>
        </div>

        {/* Category Filter Segmented Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...(catalog?.categories || [])].map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                  active
                    ? 'bg-[var(--moon-accent)] text-white border-transparent font-semibold'
                    : 'bg-white dark:bg-[#282a2d] text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-[#303134]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Loading / Error / Sites Grid */}
        {isLoadingCatalog ? (
          <div className="p-10 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#282a2d] flex items-center justify-center gap-2.5 text-xs text-neutral-500">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--moon-accent)]" />
            <span>Loading Roblox Web APIs catalog...</span>
          </div>
        ) : catalogError ? (
          <div className="p-6 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{catalogError}</span>
            </div>
            <button
              type="button"
              onClick={() => loadCatalog(false)}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold"
            >
              Retry
            </button>
          </div>
        ) : filteredSites.length === 0 ? (
          <div className="p-10 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#282a2d] text-center space-y-2">
            <Globe2 className="w-6 h-6 text-neutral-400 mx-auto" />
            <div className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              No API domains match "{filterText}"
            </div>
            <button
              type="button"
              onClick={() => {
                setFilterText('');
                setSelectedCategory('All');
              }}
              className="px-3 py-1.5 text-xs font-medium text-[var(--moon-accent)] hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredSites.map((site) => {
              const health = healthByHost[site.host];
              const isSelected = selectedHost === site.host;
              return (
                <div
                  key={site.host}
                  className={`p-4 rounded-2xl border transition-colors bg-white dark:bg-[#282a2d] flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-[var(--moon-accent)] dark:border-[var(--moon-accent-light)]'
                      : 'border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate">
                          {site.host}
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-x-1.5 mt-0.5">
                          <span>{site.category}</span>
                          {health && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`inline-flex items-center gap-1 font-mono tabular-nums font-semibold ${
                                  health.status === 'operational'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {health.status === 'operational' ? (
                                  <CheckCircle2 className="w-3 h-3" />
                                ) : (
                                  <AlertCircle className="w-3 h-3" />
                                )}
                                {health.status === 'operational'
                                  ? `Operational (${health.latencyMs} ms)`
                                  : `HTTP ${health.statusCode || 'ERR'} (${health.latencyMs} ms)`}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                      {site.description}
                    </p>

                    {site.samplePath && (
                      <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 truncate">
                        GET {site.samplePath}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                    <button
                      type="button"
                      onClick={() => runProbe(site.host, site.samplePath || '/')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-[#303134] hover:bg-[var(--moon-accent)] hover:text-white text-neutral-800 dark:text-neutral-200 transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Test Live</span>
                    </button>

                    <div className="flex items-center gap-2">
                      {site.docsUrl && (
                        <a
                          href={site.docsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:text-[var(--moon-accent)] dark:hover:text-[var(--moon-accent-light)] transition-colors"
                        >
                          <span>Cloud Docs</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
